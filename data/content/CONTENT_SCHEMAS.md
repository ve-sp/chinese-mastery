# Supplementary educational content — schemas & rules

Everything in `data/content/` is **supplementary educational content** written for Chinese Mastery.
It is kept separate from official syllabus data (`data/official/`). Official HSK classifications
(level, word list, character lists, grammar list) come ONLY from the official HSK 3.0 syllabus.

## Global rules (apply to every file)

- Chinese text: **simplified characters only**. Never traditional characters.
- Explanation language: **Spanish** (neutral, clear, professional; not childish).
- Do not invent official classifications. Never claim something is "oficial" unless it is in `data/official/`.
- Content must be **original** (no copying from textbooks or graded readers).
- Example sentences must be natural Mandarin. Prefer vocabulary at or below the target level
  (cumulative). Use standard full-width Chinese punctuation （，。？！：“”）.
- Do NOT include pinyin for sentences (the app generates it with pinyin-pro) unless a field explicitly asks for it.
- Output must be **valid JSON** (UTF-8, no comments, no trailing commas). Validate with
  `node -e "JSON.parse(require('fs').readFileSync('<file>','utf8'))"` before finishing.

## 1. Vocabulary enrichment — `data/content/vocab_es/hsk{L}[_partN].json`

Input rows come from `data/content/_inputs/hsk{L}_words.json` (`seq`, `hanzi`, `pinyin`, `pos`, `en` from CC-CEDICT).
Output: a JSON array, one object per input row, same order, every `seq` present exactly once:

```json
{
  "seq": 1002,
  "es": "amor (romántico)",
  "esAlt": ["amor de pareja"],
  "theme": "relaciones",
  "examples": [
    { "zh": "他们的爱情故事很感人。", "es": "Su historia de amor es muy conmovedora." }
  ],
  "mnemonic": "爱 (amar) + 情 (sentimiento): el sentimiento de amar."
}
```

- `es`: the main Spanish meaning(s) for the sense given by the official POS and pinyin (short, dictionary style, separate senses with "; "). The FIRST comma/semicolon segment must be the most common meaning — the app uses it for answer checking.
- `esAlt`: 0–4 additional accepted Spanish answers (synonyms a learner might type).
- `theme`: exactly one of: `vida-diaria`, `comida`, `casa`, `familia`, `relaciones`, `educacion`, `trabajo`, `dinero-compras`, `viajes-transporte`, `salud-cuerpo`, `naturaleza-medio-ambiente`, `tiempo-clima`, `tecnologia-comunicacion`, `sociedad`, `cultura-ocio`, `deporte`, `emociones-caracter`, `opiniones-abstracto`, `gramatica-funcion` (function words, measure words, particles, conjunctions, adverbs).
- `examples`: HSK 1–2 → 1 example; HSK 3–4 → 2 examples. Each must contain the exact word `hanzi`.
- `mnemonic`: short Spanish memory aid based on the real components/meaning of the characters (no false etymology). May be "" for trivial words.

## 2. Grammar lessons — `data/content/grammar/hsk{L}[_partN].json`

JSON array of:

```json
{
  "id": "g4-024",
  "level": "4",
  "official": "一A一B",
  "title": "一A一B — estructura de cuatro caracteres",
  "structure": "一 + A + 一 + B",
  "structurePinyin": "yī + A + yī + B",
  "explanation": "Explicación detallada en español (varios párrafos separados por \n\n) ...",
  "whenToUse": "...",
  "formula": ["Sujeto + 一 + verbo1 + 一 + verbo2", "..."],
  "positive": [{ "zh": "...", "es": "..." }],
  "negative": [{ "zh": "...", "es": "..." }],
  "questions": [{ "zh": "...", "es": "..." }],
  "mistakes": [{ "wrong": "...", "right": "...", "why": "..." }],
  "compare": [{ "with": "estructura similar", "difference": "..." }],
  "exercises": [
    { "type": "completion", "prompt": "我＿＿去过北京。", "answer": "从来没", "accept": ["从没"], "hint": "...", "explanation": "..." },
    { "type": "ordering", "tokens": ["我", "把", "作业", "写完", "了"], "answer": "我把作业写完了", "explanation": "..." },
    { "type": "translation", "prompt": "Nunca he estado en Pekín.", "answer": "我从来没去过北京。", "accept": ["我从没去过北京。"], "explanation": "..." },
    { "type": "correction", "prompt": "我把饭吃。", "answer": "我把饭吃了。", "explanation": "..." },
    { "type": "construction", "prompt": "Construye una frase con 既……又……", "keywords": ["既", "又"], "sample": "他既聪明又努力。" },
    { "type": "choice", "prompt": "他＿＿来了，我们开始吧。", "options": ["既然", "虽然", "因为", "只要"], "answer": "既然", "explanation": "..." }
  ]
}
```

Requirements per grammar point:
- `explanation`: thorough, for a learner rebuilding the point from scratch (≥ 120 Spanish words for HSK 3–4; ≥ 70 for HSK 1–2). Cover meaning, form, word order, register, nuances.
- `positive`: ≥ 3 examples; `negative`: ≥ 2 (if a negative form truly does not exist, include 1–2 examples that explain what to use instead, and say so in `explanation`); `questions`: ≥ 2.
- `mistakes`: ≥ 2 typical errors of Spanish speakers. `compare`: ≥ 1.
- `exercises`: ≥ 6, covering at least: `completion`, `ordering`, `translation`, `correction`, `choice`, and one `construction` (free production, checked by keywords).
  For `ordering`, `answer` is the tokens joined WITHOUT the final punctuation; tokens must be a shuffled-able list that reconstructs the answer exactly.
  `accept` lists other correct answers (optional).
- When an official item lists several words (e.g. "十分、更加、稍、稍微、尤其、多么"), the lesson must explain and exemplify EVERY listed word, and the exercises should cover most of them.

## 3. Stories — `data/content/stories/*.json`

JSON array of:

```json
{
  "id": "s4-u01",
  "level": "4",
  "unit": 1,
  "titleZh": "...",
  "titleEs": "...",
  "summaryEs": "...",
  "sentences": [{ "zh": "...", "es": "..." }],
  "vocab": ["爱情", "安排"],
  "grammar": ["g4-024"],
  "questions": [
    { "type": "choice", "q": "...", "options": ["...","...","...","..."], "answer": 0, "explanation": "..." },
    { "type": "truefalse", "q": "...", "answer": true, "explanation": "..." },
    { "type": "ordering", "q": "Ordena los acontecimientos", "items": ["...","...","..."], "explanation": "..." },
    { "type": "blank", "q": "他终于＿＿了那份工作。", "answer": "找到", "accept": [], "explanation": "..." },
    { "type": "short", "q": "¿Por qué ...?", "keywords": ["因为","忙"], "sample": "...", "explanation": "..." }
  ]
}
```

- `q` for choice/truefalse/short may be in Chinese (HSK 3–4) or Spanish; options in the same language.
- `ordering.items` are listed in the CORRECT order (the app shuffles them).
- Each story: ≥ 1 question of each of the 5 types.
- `sentences`: one sentence per item (split at 。！？). Story length: HSK 1 ≈ 80–150 chars, HSK 2 ≈ 150–250, HSK 3 ≈ 250–400, HSK 4 ≈ 400–650.
- `vocab`: 6–15 key words that appear in the text (from the official list at that level or below).

## 4. Dialogues (listening) — `data/content/dialogues/*.json`

```json
{
  "id": "d4-u01",
  "level": "4",
  "unit": 1,
  "titleEs": "...",
  "speakers": { "A": "男", "B": "女" },
  "lines": [{ "speaker": "A", "zh": "...", "es": "..." }],
  "questions": [ same question schema as stories (choice / truefalse / short / blank) ]
}
```
