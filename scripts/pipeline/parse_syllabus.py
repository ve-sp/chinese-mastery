"""
Parse the official HSK 3.0 syllabus (中外语言交流合作中心, published 2025-11, effective 2026-07)
into structured JSON. The PDF is the single source of truth for official HSK data.

Outputs (data/official/):
  hsk_vocabulary.json   every official word with level, pinyin, POS, sense index
  hsk_characters.json   recognition characters per level + writing characters per level
  hsk_grammar_raw.json  raw official grammar tables per level (line-preserving)
  hsk_topics.json       official topic outline per level
  hsk_tasks.json        official communicative-task outline per level

Usage: python -I scripts/pipeline/parse_syllabus.py data/raw/syllabus.pdf data/official
"""
import json
import re
import sys
from pathlib import Path

from pypdf import PdfReader

WATERMARK = "汉考国际"
LEVELS = ["1", "2", "3", "4", "5", "6", "7-9"]
LEVEL_NAMES = {"一级": "1", "二级": "2", "三级": "3", "四级": "4", "五级": "5", "六级": "6", "七—九级": "7-9"}

# printed page -> pdf page offset (printed page 1 == pdf page 4)
OFFSET = 3


def load_pages(pdf_path):
    reader = PdfReader(pdf_path)
    pages = []
    for p in reader.pages:
        text = p.extract_text() or ""
        lines = [ln.rstrip() for ln in text.split("\n") if ln.strip() and ln.strip() != WATERMARK]
        pages.append(lines)
    return pages


def pages_range(pages, printed_start, printed_end_exclusive):
    out = []
    for printed in range(printed_start, printed_end_exclusive):
        idx = printed + OFFSET - 1
        lines = pages[idx]
        # drop trailing printed page number
        if lines and lines[-1].strip() == str(printed):
            lines = lines[:-1]
        out.extend(lines)
    return out


CJK = re.compile(r"[㐀-鿿（（]")
VOCAB_RE = re.compile(r"^(\d+)\s+(7-9|\d)((?:（(?:7-9|\d)）)*)\s+(\S+)\s*(.*)$")


def parse_vocab(lines):
    words, failures = [], []
    for ln in lines:
        ln = ln.strip()
        if ln.startswith("序号"):
            continue
        m = VOCAB_RE.match(ln)
        if not m:
            # continuation of previous POS line (wrapped)
            if words and CJK.match(ln):
                words[-1]["pos_raw"] = (words[-1]["pos_raw"] + ln).strip()
                continue
            failures.append(ln)
            continue
        seq, level, extra, word, rest = m.groups()
        cjk = CJK.search(rest)
        if cjk:
            pinyin, pos = rest[: cjk.start()].strip(), rest[cjk.start():].strip()
        else:
            pinyin, pos = rest.strip(), ""
        sense = None
        sm = re.match(r"^(.*?)(\d+)$", word)
        if sm and sm.group(1):
            word, sense = sm.group(1), int(sm.group(2))
        words.append({
            "seq": int(seq),
            "level": level,
            "extraLevels": re.findall(r"（(7-9|\d)）", extra or ""),
            "hanzi": word,
            "sense": sense,
            "pinyin": pinyin,
            "pos_raw": pos,
        })
    if failures:
        raise ValueError("Unparsed vocab lines:\n" + "\n".join(failures))
    # validate contiguity
    for i, w in enumerate(words):
        if w["seq"] != i + 1:
            raise ValueError(f"Non-contiguous numbering at {w}")
    for w in words:
        w["pos"] = [p for p in re.split(r"[、，,]", w.pop("pos_raw")) if p]
    return words


def parse_char_list(lines):
    chars = []
    for ln in lines:
        for m in re.finditer(r"(\d+)\s*[.．]\s*(\S)", ln):
            chars.append((int(m.group(1)), m.group(2)))
    for i, (n, _) in enumerate(chars):
        if n != i + 1:
            raise ValueError(f"Character numbering break at {n} ({chars[i]})")
    return [c for _, c in chars]


def split_by_level_headers(lines, suffix):
    """Split lines into per-level blocks using headers like 'HSK（四级）语法'."""
    blocks, current = {}, None
    hdr = re.compile(r"^HSK（(.+?)）(?:~（.+?）)?" + suffix + r"\s*$")
    for ln in lines:
        m = hdr.match(ln.strip())
        if m and m.group(1) in LEVEL_NAMES:
            current = LEVEL_NAMES[m.group(1)]
            if "~" in ln:  # combined block, e.g. HSK（一级）~（二级）书写字
                current = "1-2"
            blocks[current] = []
            continue
        if current:
            blocks[current].append(ln)
    return blocks


def main(pdf_path, out_dir):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    pages = load_pages(pdf_path)

    meta = {
        "source": "HSK考试大纲 Syllabus for the Chinese Proficiency Test (HSK 3.0)",
        "publisher": "中外语言交流合作中心 (Center for Language Education and Cooperation)",
        "published": "2025-11",
        "effective": "2026-07",
        "url": "https://www.chinesetest.cn/syllabus",
        "pdf": "https://hsk-studio.com/api/storage/file?key=public%2Fresources%2Fhsk-3%2Fhsk-3-syllabus.pdf",
        "license": "Official examination syllabus; used for personal study/reference. Not redistributed as a PDF.",
    }

    # ---- Vocabulary (printed pages 77-351) ----
    vocab = parse_vocab(pages_range(pages, 77, 352))
    counts = {lv: sum(1 for w in vocab if w["level"] == lv) for lv in LEVELS}
    cumulative, run = {}, 0
    for lv in LEVELS:
        run += counts[lv]
        cumulative[lv] = run
    json.dump({"meta": meta, "countsByLevel": counts, "cumulative": cumulative, "words": vocab},
              open(out / "hsk_vocabulary.json", "w"), ensure_ascii=False, indent=0)
    print("vocabulary", counts, cumulative)

    # ---- Characters ----
    recog_ranges = {"1": (353, 355), "2": (355, 356), "3": (356, 358), "4": (358, 361),
                    "5": (361, 364), "6": (364, 367), "7-9": (367, 374)}
    recognition = {}
    for lv, (a, b) in recog_ranges.items():
        lines = [ln for ln in pages_range(pages, a, b) if not ln.startswith("HSK（")]
        recognition[lv] = parse_char_list(lines)
    writing_lines = pages_range(pages, 374, 382)
    writing = {}
    blocks = split_by_level_headers(writing_lines, r"书写字")
    if blocks:
        for lv, lines in blocks.items():
            writing[lv] = parse_char_list(lines)
    else:
        writing["raw"] = writing_lines
    json.dump({"meta": meta, "recognition": recognition, "writing": writing},
              open(out / "hsk_characters.json", "w"), ensure_ascii=False, indent=0)
    print("recognition", {k: len(v) for k, v in recognition.items()})
    print("writing", {k: len(v) for k, v in writing.items()})

    # ---- Grammar (printed 382-...) ----
    grammar_lines = pages_range(pages, 383, len(pages) - OFFSET + 1)
    gblocks = split_by_level_headers(grammar_lines, r"语法")
    json.dump({"meta": meta, "levels": gblocks}, open(out / "hsk_grammar_raw.json", "w"), ensure_ascii=False, indent=1)
    print("grammar lines", {k: len(v) for k, v in gblocks.items()})

    # ---- Topics (printed 55-76) ----
    tblocks = split_by_level_headers(pages_range(pages, 56, 76), r"话题")
    json.dump({"meta": meta, "levels": tblocks}, open(out / "hsk_topics.json", "w"), ensure_ascii=False, indent=1)

    # ---- Tasks (printed 1-55) ----
    kblocks = split_by_level_headers(pages_range(pages, 2, 55), r"任务")
    json.dump({"meta": meta, "levels": kblocks}, open(out / "hsk_tasks.json", "w"), ensure_ascii=False, indent=1)
    print("topics", {k: len(v) for k, v in tblocks.items()}, "tasks", {k: len(v) for k, v in kblocks.items()})


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
