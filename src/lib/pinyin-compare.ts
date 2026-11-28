import {
  parsePinyin,
  type PinyinParseError,
  type PinyinSyllableToken,
  type PinyinTone,
} from './pinyin-parser'
import { PINYIN_SYLLABLES } from './pinyin-syllables'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Initial (声母) and final (韵母) of a toneless syllable. */
export interface SyllableSplit {
  /** Initial consonant, or "" for a zero-initial syllable (a, yi, wu, er, …). */
  initial: string
  /**
   * Canonical final, independent of spelling conventions: y/w are not
   * initials (yi → i, wa → ua, yue → üe), ü is restored after j/q/x
   * (ju → ü, quan → üan), and contracted finals are expanded
   * (iu → iou, ui → uei, un → uen).
   */
  final: string
}

/** A syllable broken into the parts that are compared. */
export interface SyllableParts extends SyllableSplit {
  /** Toneless syllable from PINYIN_SYLLABLES, e.g. "lü". */
  syllable: string
  /** Lexical tone as written; null when no tone was written. */
  tone: PinyinTone | null
  erhua: boolean
}

export interface PartComparison<T> {
  expected: T
  actual: T
  matches: boolean
}

export interface ToneComparison extends PartComparison<PinyinTone | null> {
  /**
   * False when the tones were not compared because a side had no written
   * tone and `unmarkedTone` is "ignore". `matches` is then true.
   */
  compared: boolean
}

export type InvalidSyllableReason =
  /** The parser reported errors (unknown syllable, bad tone number, …). */
  | 'parse-error'
  /** The token's syllable is not in PINYIN_SYLLABLES. */
  | 'unknown-syllable'
  /** The input contains no syllable. */
  | 'no-syllable'
  /** The input contains more than one syllable. */
  | 'multiple-syllables'
  /** The input contains alternative readings separated by "/". */
  | 'multiple-readings'

export interface InvalidSyllable {
  side: 'expected' | 'actual'
  /** The original input string, or the token's text. */
  text: string
  reason: InvalidSyllableReason
  /** Parser errors, when `reason` is "parse-error". */
  errors: PinyinParseError[]
}

export interface ValidSyllableComparison {
  valid: true
  expected: SyllableParts
  actual: SyllableParts
  initial: PartComparison<string>
  final: PartComparison<string>
  tone: ToneComparison
  erhua: PartComparison<boolean>
  /** True when initial, final, tone and erhua all match. */
  matches: boolean
}

export interface InvalidSyllableComparison {
  valid: false
  /** One entry per invalid side (expected, actual, or both). */
  invalid: InvalidSyllable[]
}

export type SyllableComparison = ValidSyllableComparison | InvalidSyllableComparison

export interface CompareOptions {
  /**
   * How to treat a syllable with no written tone:
   * - "neutral" (default): as neutral tone 5, so "ma" equals "ma5" and "ma0".
   * - "ignore": do not compare tones if either side has no written tone.
   */
  unmarkedTone?: 'neutral' | 'ignore'
}

// ---------------------------------------------------------------------------
// Initial / final split
// ---------------------------------------------------------------------------

/** Two-letter initials first so "zh" wins over "z". */
const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's']

/** Interjection syllables that do not follow the regular initial + final pattern. */
const SPECIAL_SPLITS: Record<string, SyllableSplit> = {
  ê: { initial: '', final: 'ê' },
  m: { initial: '', final: 'm' },
  n: { initial: '', final: 'n' },
  ng: { initial: '', final: 'ng' },
  hm: { initial: 'h', final: 'm' },
  hng: { initial: 'h', final: 'ng' },
}

const CONTRACTED_FINALS: Record<string, string> = { iu: 'iou', ui: 'uei', un: 'uen' }

/**
 * Split a toneless syllable from PINYIN_SYLLABLES into initial and canonical
 * final. Returns null for anything not in the inventory.
 */
export function splitSyllable(syllable: string): SyllableSplit | null {
  if (!PINYIN_SYLLABLES.has(syllable)) return null
  if (syllable in SPECIAL_SPLITS) return { ...SPECIAL_SPLITS[syllable] }

  if (syllable.startsWith('y')) {
    const rest = syllable.slice(1)
    // yi, yin, ying → i, in, ing; yu, yue, yuan, yun → ü…; ya, you, … → ia, iou, …
    if (rest.startsWith('i')) return { initial: '', final: rest }
    if (rest.startsWith('u')) return { initial: '', final: 'ü' + rest.slice(1) }
    return { initial: '', final: 'i' + rest }
  }
  if (syllable.startsWith('w')) {
    const rest = syllable.slice(1)
    // wu → u; wa, wo, wei, wen, … → ua, uo, uei, uen, …
    return { initial: '', final: rest === 'u' ? 'u' : 'u' + rest }
  }

  const initial = INITIALS.find((i) => syllable.startsWith(i)) ?? ''
  let final = syllable.slice(initial.length)
  if ((initial === 'j' || initial === 'q' || initial === 'x') && final.startsWith('u')) {
    final = 'ü' + final.slice(1)
  }
  final = CONTRACTED_FINALS[final] ?? final
  return { initial, final }
}

// ---------------------------------------------------------------------------
// Comparison
// ---------------------------------------------------------------------------

/** Break a parsed syllable token into comparable parts, or null if unknown. */
export function getSyllableParts(token: PinyinSyllableToken): SyllableParts | null {
  const split = splitSyllable(token.syllable)
  if (!split) return null
  return { syllable: token.syllable, ...split, tone: token.tone, erhua: token.erhua }
}

function compareTones(
  expected: PinyinTone | null,
  actual: PinyinTone | null,
  unmarkedTone: 'neutral' | 'ignore',
): ToneComparison {
  if (unmarkedTone === 'ignore' && (expected === null || actual === null)) {
    return { expected, actual, matches: true, compared: false }
  }
  const e = expected ?? 5
  const a = actual ?? 5
  return { expected: e, actual: a, matches: e === a, compared: true }
}

function part<T>(expected: T, actual: T): PartComparison<T> {
  return { expected, actual, matches: expected === actual }
}

/**
 * Compare two parsed syllables by initial, final, tone and erhua.
 *
 * Tones are compared as lexical (citation) tones exactly as written; no tone
 * sandhi is applied (e.g. the 3rd tone of "nǐ" in "nǐ hǎo" stays 3, and
 * "yī"/"bù" keep their written tones). Tone numbers 0 and 5 are both the
 * neutral tone; see `CompareOptions.unmarkedTone` for unmarked syllables.
 */
export function compareSyllables(
  expected: PinyinSyllableToken,
  actual: PinyinSyllableToken,
  options: CompareOptions = {},
): SyllableComparison {
  const e = getSyllableParts(expected)
  const a = getSyllableParts(actual)
  if (!e || !a) {
    const invalid: InvalidSyllable[] = []
    if (!e) invalid.push({ side: 'expected', text: expected.text, reason: 'unknown-syllable', errors: [] })
    if (!a) invalid.push({ side: 'actual', text: actual.text, reason: 'unknown-syllable', errors: [] })
    return { valid: false, invalid }
  }

  const initial = part(e.initial, a.initial)
  const final = part(e.final, a.final)
  const tone = compareTones(e.tone, a.tone, options.unmarkedTone ?? 'neutral')
  const erhua = part(e.erhua, a.erhua)
  return {
    valid: true,
    expected: e,
    actual: a,
    initial,
    final,
    tone,
    erhua,
    matches: initial.matches && final.matches && tone.matches && erhua.matches,
  }
}

/** Parse input that must contain exactly one valid syllable. */
function parseSingleSyllable(
  input: string,
  side: InvalidSyllable['side'],
): { token: PinyinSyllableToken } | { invalid: InvalidSyllable } {
  const result = parsePinyin(input)
  const fail = (reason: InvalidSyllableReason, errors: PinyinParseError[] = []) => ({
    invalid: { side, text: input, reason, errors },
  })
  if (result.errors.length > 0) return fail('parse-error', result.errors)
  if (result.readings.length > 1) return fail('multiple-readings')
  const syllables = result.readings[0].tokens.filter(
    (t): t is PinyinSyllableToken => t.type === 'syllable',
  )
  if (syllables.length === 0) return fail('no-syllable')
  if (syllables.length > 1) return fail('multiple-syllables')
  return { token: syllables[0] }
}

/**
 * Parse and compare two single-syllable pinyin strings, e.g. an expected
 * "lǜ" against an answer "lu4". Accepts tone marks, tone numbers, u:/v for ü
 * and erhua. Each input must contain exactly one syllable (surrounding
 * whitespace and punctuation are allowed); otherwise the result is invalid.
 */
export function comparePinyinSyllables(
  expected: string,
  actual: string,
  options: CompareOptions = {},
): SyllableComparison {
  const e = parseSingleSyllable(expected, 'expected')
  const a = parseSingleSyllable(actual, 'actual')
  if ('invalid' in e || 'invalid' in a) {
    const invalid: InvalidSyllable[] = []
    if ('invalid' in e) invalid.push(e.invalid)
    if ('invalid' in a) invalid.push(a.invalid)
    return { valid: false, invalid }
  }
  return compareSyllables(e.token, a.token, options)
}
