"""
Build the dictionary, character and frequency datasets.

Inputs:
  data/raw/cedict.txt              CC-CEDICT (CC BY-SA 4.0, MDBG)
  data/raw/mmah_dictionary.txt     Make Me a Hanzi dictionary.txt (LGPL / Arphic PL)
  wordfreq (Python package)        word frequencies, data CC BY-SA 4.0
  data/official/hsk_vocabulary.json

Outputs (data/build/):
  dictionary.json   compact simplified-only entries (no traditional field is kept)
  characters.json   per-character decomposition, radical, etymology hint
  frequency.json    rank + zipf score per word
  hsk_enriched.json official HSK words linked to CC-CEDICT English definitions + frequency

Traditional characters from CC-CEDICT are discarded at parse time.
"""
import json
import math
import re
import sys
from pathlib import Path

import wordfreq

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
RAW, OFFICIAL, BUILD = ROOT / "data/raw", ROOT / "data/official", ROOT / "data/build"
BUILD.mkdir(parents=True, exist_ok=True)

TONE_MARKS = {
    "a": "āáǎàa", "e": "ēéěèe", "i": "īíǐìi", "o": "ōóǒòo", "u": "ūúǔùu", "ü": "ǖǘǚǜü",
}


def numbered_syllable_to_marked(syl):
    m = re.match(r"^([a-zü:]+)([1-5])$", syl, re.I)
    if not m:
        return syl.replace("u:", "ü").replace("U:", "Ü")
    body, tone = m.group(1).replace("u:", "ü").replace("U:", "Ü"), int(m.group(2))
    if tone == 5:
        return body
    lower = body.lower()
    # placement rules: a/e take the mark; in 'ou' the o; otherwise the last vowel
    idx = -1
    if "a" in lower:
        idx = lower.index("a")
    elif "e" in lower:
        idx = lower.index("e")
    elif "ou" in lower:
        idx = lower.index("o")
    else:
        for i in range(len(lower) - 1, -1, -1):
            if lower[i] in "iouü":
                idx = i
                break
    if idx < 0:
        return body
    ch = lower[idx]
    marked = TONE_MARKS[ch][tone - 1]
    if body[idx].isupper():
        marked = marked.upper()
    return body[:idx] + marked + body[idx + 1:]


def numbered_to_marked(py):
    return " ".join(numbered_syllable_to_marked(s) for s in py.split(" "))


def strip_tones(s):
    table = {}
    for base, marks in TONE_MARKS.items():
        for mk in marks[:4]:
            table[mk] = base
    out = "".join(table.get(c, c) for c in s.lower())
    return out.replace("ü", "v")


def norm_pinyin(s):
    """Normalize pinyin (marked, any spacing/hyphens) for matching: keep tone marks."""
    return re.sub(r"[\s'’\-·]", "", s.lower()).replace("u:", "ü")


CEDICT_RE = re.compile(r"^(\S+) (\S+) \[([^\]]+)\] /(.*)/$")


def parse_cedict():
    entries = {}
    for line in open(RAW / "cedict.txt", encoding="utf-8"):
        if line.startswith("#"):
            continue
        m = CEDICT_RE.match(line.strip())
        if not m:
            continue
        _trad, simp, py, defs = m.groups()
        defs = [d for d in defs.split("/") if d]
        marked = numbered_to_marked(py)
        key = (simp, py.lower())
        if key in entries:
            entries[key]["en"].extend(d for d in defs if d not in entries[key]["en"])
        else:
            entries[key] = {"s": simp, "pn": py, "p": marked, "en": defs}
    return list(entries.values())


def main():
    cedict = parse_cedict()
    print("cedict simplified entries:", len(cedict))

    freq = wordfreq.get_frequency_dict("zh")
    # frequency rank over all words that appear in either wordfreq or CEDICT
    ranked = sorted(freq.items(), key=lambda kv: -kv[1])
    rank = {w: i + 1 for i, (w, _) in enumerate(ranked)}

    def zipf(w):
        f = freq.get(w)
        return round(math.log10(f * 1e9), 2) if f else 0.0

    vocab = json.load(open(OFFICIAL / "hsk_vocabulary.json"))["words"]
    hsk_by_hanzi = {}
    for w in vocab:
        hsk_by_hanzi.setdefault(w["hanzi"], []).append(w)

    # Dictionary entries (compact array form)
    by_simp = {}
    for e in cedict:
        by_simp.setdefault(e["s"], []).append(e)

    def hsk_level_for(simp, marked):
        cands = hsk_by_hanzi.get(simp, [])
        np = norm_pinyin(marked)
        for c in cands:
            if norm_pinyin(c["pinyin"]) == np:
                return c["level"]
        return None

    dictionary = []
    for e in cedict:
        lvl = hsk_level_for(e["s"], e["p"])
        dictionary.append([e["s"], e["p"], e["pn"], "; ".join(e["en"]), rank.get(e["s"], 0), zipf(e["s"]), lvl or ""])
    dictionary.sort(key=lambda r: (r[4] == 0, r[4] or 10**9))
    json.dump({"fields": ["simplified", "pinyin", "pinyinNum", "en", "freqRank", "zipf", "hsk"], "entries": dictionary},
              open(BUILD / "dictionary.json", "w"), ensure_ascii=False, separators=(",", ":"))

    # HSK enriched
    unmatched = []
    enriched = []
    for w in vocab:
        cands = by_simp.get(w["hanzi"], [])
        np = norm_pinyin(w["pinyin"])
        match = [c for c in cands if norm_pinyin(c["p"]) == np]
        if not match:
            # tolerate neutral-tone / tone-sandhi notation differences (e.g. 不客气 bú kèqi vs bù kè qi)
            match = [c for c in cands if strip_tones(norm_pinyin(c["p"])) == strip_tones(np)]
        if not match:
            unmatched.append(w["hanzi"])
        en = []
        pn = ""
        for c in match:
            en.extend(c["en"])
            pn = pn or c["pn"]
        enriched.append({
            **w,
            "en": en,
            "pinyinNum": pn,
            "freqRank": rank.get(w["hanzi"], 0),
            "zipf": zipf(w["hanzi"]),
        })
    json.dump({"words": enriched, "unmatched": unmatched}, open(BUILD / "hsk_enriched.json", "w"), ensure_ascii=False)
    print("hsk words without CC-CEDICT match:", len(unmatched), unmatched[:30])

    # Characters (Make Me a Hanzi)
    chars = {}
    for line in open(RAW / "mmah_dictionary.txt", encoding="utf-8"):
        d = json.loads(line)
        c = d["character"]
        chars[c] = {
            "c": c,
            "def": d.get("definition", ""),
            "py": d.get("pinyin", []),
            "dec": d.get("decomposition", ""),
            "rad": d.get("radical", ""),
            "ety": (d.get("etymology") or {}).get("hint", ""),
            "etyType": (d.get("etymology") or {}).get("type", ""),
            "freqRank": rank.get(c, 0),
        }
    json.dump(chars, open(BUILD / "characters.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print("characters:", len(chars))


if __name__ == "__main__":
    main()
