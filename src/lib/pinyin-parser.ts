import { PINYIN_SYLLABLES } from './pinyin-syllables'

/** 1–4 for the four tones, 5 for the neutral tone (tone number 0 or 5). */
export type PinyinTone = 1 | 2 | 3 | 4 | 5

export interface PinyinSyllableToken {
  type: 'syllable'
  /** Original text, including tone mark/number, erhua "r" and capitalization. */
  text: string
  /** Toneless lowercase syllable as found in PINYIN_SYLLABLES, without the erhua "r". */
  syllable: string
  /** The written tone, or null when the syllable carries no tone mark or number. */
  tone: PinyinTone | null
  /** True for an erhua syllable such as "huār". */
  erhua: boolean
  start: number
  end: number
}

/** Whitespace, punctuation and apostrophes, preserved as written. */
export interface PinyinTextToken {
  type: 'text'
  text: string
  start: number
  end: number
}

/** Text that could not be parsed; each one has a matching entry in `errors`. */
export interface PinyinInvalidToken {
  type: 'invalid'
  text: string
  start: number
  end: number
}

export type PinyinToken = PinyinSyllableToken | PinyinTextToken | PinyinInvalidToken

export interface PinyinParseError {
  message: string
  text: string
  /** UTF-16 offsets into the original input; `end` is exclusive. */
  start: number
  end: number
}

/** One alternative reading. Its tokens' texts concatenate back to `text`. */
export interface PinyinReading {
  text: string
  start: number
  end: number
  tokens: PinyinToken[]
}

export interface PinyinParseResult {
  ok: boolean
  readings: PinyinReading[]
  errors: PinyinParseError[]
}

const TONE_BY_MARK: Record<string, PinyinTone> = {
  '\u0304': 1,
  '\u0301': 2,
  '\u030C': 3,
  '\u0300': 4,
}

/** Interjection syllables, only accepted when they make up a whole word. */
const STANDALONE_ONLY = new Set(['ê', 'm', 'n', 'ng', 'hm', 'hng'])

const MAX_SYLLABLE_LENGTH = Math.max(...[...PINYIN_SYLLABLES].map((s) => s.length))

const LETTER_RE = /^\p{L}$/u
const MARK_RE = /^\p{M}$/u
const DIGIT_RE = /^[0-9]$/

/** One base letter with its combining marks (and the ":" of "u:"). */
interface Unit {
  /** Lowercase letter without tone; u:/v/u+diaeresis become "ü". */
  base: string
  tone: PinyinTone | null
  start: number
  end: number
}

interface Segment {
  from: number
  to: number
  syllable: string
  erhua: boolean
  tone: PinyinTone | null
}

function charAt(s: string, i: number): string {
  return String.fromCodePoint(s.codePointAt(i)!)
}

function readUnit(input: string, i: number, end: number): Unit {
  let j = i + charAt(input, i).length
  while (j < end && MARK_RE.test(charAt(input, j))) j += charAt(input, j).length
  const [baseChar, ...marks] = Array.from(input.slice(i, j).normalize('NFD'))
  let tone: PinyinTone | null = null
  let otherMarks = ''
  for (const mark of marks) {
    if (mark in TONE_BY_MARK) tone = TONE_BY_MARK[mark]
    else otherMarks += mark
  }
  let base = (baseChar + otherMarks).normalize('NFC').toLowerCase()
  if (base === 'u' && j < end && input[j] === ':') {
    base = 'ü'
    j++
  } else if (base === 'v') {
    base = 'ü'
  }
  return { base, tone, start: i, end: j }
}

/** Try to read units[i..j) as one syllable, optionally with an erhua "r". */
function matchSegment(units: Unit[], i: number, j: number): Segment | null {
  const parts = units.slice(i, j)
  const marked = parts.filter((u) => u.tone !== null)
  if (marked.length > 1) return null
  const text = parts.map((u) => u.base).join('')
  // Standard orthography: a non-initial syllable starting with a/o/e needs an apostrophe.
  if (i > 0 && /^[aoeê]/.test(text)) return null
  const tone = marked[0]?.tone ?? null
  const isWholeWord = i === 0 && j === units.length

  if (PINYIN_SYLLABLES.has(text) && (isWholeWord || !STANDALONE_ONLY.has(text))) {
    return { from: i, to: j, syllable: text, erhua: false, tone }
  }
  const last = parts[parts.length - 1]
  if (parts.length > 1 && last.base === 'r' && last.tone === null) {
    const core = text.slice(0, -1)
    if (core !== 'er' && !STANDALONE_ONLY.has(core) && PINYIN_SYLLABLES.has(core)) {
      return { from: i, to: j, syllable: core, erhua: true, tone }
    }
  }
  return null
}

/**
 * Split a run of letters into syllables. Prefers the fewest syllables
 * (longest match), then the fewest erhua syllables. Returns null if the run
 * cannot be fully segmented into valid syllables.
 */
function segment(units: Unit[]): Segment[] | null {
  const n = units.length
  type Best = { count: number; erhua: number; prev: number; seg: Segment | null }
  const best: Array<Best | undefined> = [{ count: 0, erhua: 0, prev: -1, seg: null }]
  for (let i = 0; i < n; i++) {
    const from = best[i]
    if (!from) continue
    for (let j = i + 1; j <= Math.min(n, i + MAX_SYLLABLE_LENGTH + 1); j++) {
      const seg = matchSegment(units, i, j)
      if (!seg) continue
      const cand: Best = {
        count: from.count + 1,
        erhua: from.erhua + (seg.erhua ? 1 : 0),
        prev: i,
        seg,
      }
      const cur = best[j]
      if (!cur || cand.count < cur.count || (cand.count === cur.count && cand.erhua < cur.erhua)) {
        best[j] = cand
      }
    }
  }
  if (!best[n]) return null
  const segs: Segment[] = []
  for (let k = n; k > 0; k = best[k]!.prev) segs.unshift(best[k]!.seg!)
  return segs
}

function parseReading(
  input: string,
  start: number,
  end: number,
  errors: PinyinParseError[],
): PinyinReading {
  const tokens: PinyinToken[] = []
  const invalid = (from: number, to: number, message: string) => {
    const text = input.slice(from, to)
    tokens.push({ type: 'invalid', text, start: from, end: to })
    errors.push({ message, text, start: from, end: to })
  }

  let i = start
  while (i < end) {
    const ch = charAt(input, i)

    if (LETTER_RE.test(ch)) {
      const units: Unit[] = []
      let j = i
      while (j < end && LETTER_RE.test(charAt(input, j))) {
        const unit = readUnit(input, j, end)
        units.push(unit)
        j = unit.end
      }

      // A single trailing tone digit (0–5) belongs to the last syllable.
      let digitTone: PinyinTone | null = null
      let k = j
      if (j < end && /[0-5]/.test(input[j]) && !(j + 1 < end && DIGIT_RE.test(input[j + 1]))) {
        const d = Number(input[j])
        digitTone = (d === 0 ? 5 : d) as PinyinTone
        k = j + 1
      }

      // Erhua written after a tone number: "hua1r".
      const prev = tokens[tokens.length - 1]
      if (
        units.length === 1 &&
        units[0].base === 'r' &&
        units[0].tone === null &&
        digitTone === null &&
        prev?.type === 'syllable' &&
        prev.end === i &&
        !prev.erhua
      ) {
        prev.text += input.slice(i, j)
        prev.end = j
        prev.erhua = true
        i = j
        continue
      }

      const segs = segment(units)
      if (!segs) {
        invalid(i, k, `Invalid pinyin syllable "${input.slice(i, k)}"`)
        i = k
        continue
      }
      segs.forEach((seg, idx) => {
        const isLast = idx === segs.length - 1
        const from = units[seg.from].start
        const to = isLast ? k : units[seg.to - 1].end
        const token: PinyinSyllableToken = {
          type: 'syllable',
          text: input.slice(from, to),
          syllable: seg.syllable,
          tone: seg.tone,
          erhua: seg.erhua,
          start: from,
          end: to,
        }
        if (isLast && digitTone !== null) {
          if (seg.tone !== null) {
            errors.push({
              message: `Syllable "${token.text}" has both a tone mark and a tone number`,
              text: token.text,
              start: from,
              end: to,
            })
          } else {
            token.tone = digitTone
          }
        }
        tokens.push(token)
      })
      i = k
    } else if (DIGIT_RE.test(ch)) {
      let j = i
      while (j < end && DIGIT_RE.test(input[j])) j++
      invalid(i, j, `Invalid tone number "${input.slice(i, j)}"`)
      i = j
    } else {
      let j = i
      while (j < end) {
        const c = charAt(input, j)
        if (LETTER_RE.test(c) || DIGIT_RE.test(c)) break
        j += c.length
      }
      tokens.push({ type: 'text', text: input.slice(i, j), start: i, end: j })
      i = j
    }
  }

  return { text: input.slice(start, end), start, end, tokens }
}

/**
 * Split on "/" into reading ranges. Whitespace is kept inside the readings
 * (as text tokens), so joining the readings with "/" restores the input.
 */
function splitReadings(input: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = []
  let from = 0
  for (let i = 0; i <= input.length; i++) {
    if (i < input.length && input[i] !== '/') continue
    ranges.push([from, i])
    from = i + 1
  }
  return ranges
}

/**
 * Parse a pinyin string into syllables.
 *
 *   "Nǐ hǎo!"      → Nǐ, " ", hǎo, "!"
 *   "ni3hao3"      → ni3, hao3
 *   "Xī'ān"        → Xī, "'", ān
 *   "yìdiǎnr"      → yì, diǎnr (erhua)
 *   "hǎo / hào"    → two readings
 *
 * Accepts tone marks, tone numbers (0 and 5 both mean neutral), u:/v for ü,
 * and apostrophes as explicit syllable boundaries. Without an apostrophe,
 * a syllable starting with a/o/e only begins a word (so "Xian" is one
 * syllable). Each "/" separates an alternative reading. Invalid syllables
 * and stray digits are reported in `errors` with their positions.
 *
 * Nothing is dropped: the token texts of each reading, with readings joined
 * by "/", reconstruct the input exactly.
 */
export function parsePinyin(input: string): PinyinParseResult {
  const errors: PinyinParseError[] = []
  const ranges = splitReadings(input)
  const readings = ranges.map(([start, end]) => {
    const reading = parseReading(input, start, end, errors)
    if (ranges.length > 1 && reading.tokens.every((t) => t.type === 'text')) {
      errors.push({ message: 'Empty alternative reading', text: reading.text, start, end })
    }
    return reading
  })
  return { ok: errors.length === 0, readings, errors }
}
