/**
 * Learner-facing pinyin correction: compares an expected pinyin answer with
 * a learner's answer and explains the result in Spanish.
 *
 * UI-independent: returns plain data (status, Spanish texts, per-syllable
 * details) that any screen can render.
 *
 * Tones are compared as lexical tones exactly as written. Tone sandhi is
 * never applied: 你好 is "nǐ hǎo", and "ní hǎo" is reported as a tone error.
 */
import {
  compareSyllables,
  type CompareOptions,
  type SyllableParts,
  type ValidSyllableComparison,
} from './pinyin-compare'
import { parsePinyin, type PinyinSyllableToken, type PinyinTone } from './pinyin-parser'
import { numbersToToneMarks } from './pinyin'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PinyinFeedbackStatus =
  | 'correct'
  | 'incorrect-initial'
  | 'incorrect-final'
  | 'incorrect-tone'
  | 'incorrect-erhua'
  /** More than one kind of error (e.g. initial and tone). */
  | 'multiple-errors'
  /** Valid pinyin, but a different number of syllables than expected. */
  | 'wrong-syllable-count'
  | 'invalid-input'
  | 'missing-answer'

export type PinyinErrorKind = 'initial' | 'final' | 'tone' | 'erhua'

export interface PinyinErrorDetail {
  kind: PinyinErrorKind
  /** 0-based index of the syllable within the word. */
  syllableIndex: number
  /** Short Spanish explanation for the learner. */
  explanation: string
}

export interface SyllableFeedback {
  index: number
  /** Expected syllable as written in the expected answer. */
  expected: string
  /** Learner's syllable as typed. */
  actual: string
  /** Kinds of error in this syllable, in the order initial, final, tone, erhua. */
  errors: PinyinErrorKind[]
  /** Raw comparison from the comparison engine. */
  comparison: ValidSyllableComparison
}

export type InvalidInputReason =
  | 'unknown-syllable'
  | 'chinese-characters'
  | 'invalid-tone-number'
  | 'tone-mark-and-number'
  | 'multiple-readings'

export interface InvalidInputDetail {
  reason: InvalidInputReason
  /** The offending text and its UTF-16 offsets in the learner's answer. */
  text: string
  start: number
  end: number
  /** Short Spanish explanation for the learner. */
  explanation: string
}

export interface PinyinFeedback {
  status: PinyinFeedbackStatus
  isCorrect: boolean
  /** Short Spanish headline, e.g. "Tono incorrecto". */
  title: string
  /** One-sentence Spanish summary. */
  message: string
  /** The expected reading the answer was checked against. */
  expected: string
  /** The learner's answer, unchanged. */
  answer: string
  /** Per-syllable results; empty unless the syllables could be aligned. */
  syllables: SyllableFeedback[]
  /** Every initial/final/tone/erhua error, in syllable order. */
  errors: PinyinErrorDetail[]
  /** Problems found in the learner's input when status is "invalid-input". */
  invalidInput: InvalidInputDetail[]
  /** Syllable counts of the expected reading and the answer. */
  syllableCount: { expected: number; actual: number }
  /** True when the tone of every syllable was compared. */
  tonesChecked: boolean
  /** Extra Spanish remarks (e.g. tones were not checked). */
  notes: string[]
}

export type PinyinFeedbackOptions = CompareOptions

// ---------------------------------------------------------------------------
// Spanish texts
// ---------------------------------------------------------------------------

const TITLES: Record<PinyinFeedbackStatus, string> = {
  correct: '¡Correcto!',
  'incorrect-initial': 'Inicial incorrecta',
  'incorrect-final': 'Final incorrecta',
  'incorrect-tone': 'Tono incorrecto',
  'incorrect-erhua': 'Erhua incorrecto',
  'multiple-errors': 'Varios errores',
  'wrong-syllable-count': 'Número de sílabas incorrecto',
  'invalid-input': 'Pinyin no válido',
  'missing-answer': 'Falta la respuesta',
}

const TONE_NAMES: Record<PinyinTone, string> = {
  1: 'primer tono',
  2: 'segundo tono',
  3: 'tercer tono',
  4: 'cuarto tono',
  5: 'tono neutro',
}

const TONE_HINTS: Record<PinyinTone, string> = {
  1: 'alto y sostenido, ā',
  2: 'ascendente, á',
  3: 'bajo, ǎ',
  4: 'descendente, à',
  5: 'corto y suave, sin marca',
}

const TONE_MARKS: Record<1 | 2 | 3 | 4, string> = { 1: '\u0304', 2: '\u0301', 3: '\u030C', 4: '\u0300' }

const NO_TONES_NOTE = 'No se han comprobado los tonos de las sílabas escritas sin tono.'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Unaspirated → aspirated initial pairs. */
const ASPIRATION_PAIRS: Record<string, string> = { b: 'p', d: 't', g: 'k', z: 'c', zh: 'ch', j: 'q' }
const RETROFLEX_PAIRS: Record<string, string> = { zh: 'z', ch: 'c', sh: 's' }
const PALATAL_PAIRS: Record<string, string> = { j: 'zh', q: 'ch', x: 'sh' }
const NASAL_FINAL_PAIRS: Record<string, string> = { an: 'ang', en: 'eng', in: 'ing', ian: 'iang', uan: 'uang' }

/** True if {a, b} is a pair in the map, in either order. */
const isPair = (map: Record<string, string>, a: string, b: string) => map[a] === b || map[b] === a

function initialHint(e: string, a: string): string {
  if (isPair(ASPIRATION_PAIRS, e, a)) {
    const asp = ASPIRATION_PAIRS[e] === a ? a : e
    const unasp = asp === a ? e : a
    return ` «${asp}» se pronuncia con un soplo de aire (aspirada); «${unasp}», sin él.`
  }
  if (isPair(RETROFLEX_PAIRS, e, a)) {
    return ' zh, ch y sh se pronuncian con la punta de la lengua curvada hacia atrás; z, c y s, con la lengua detrás de los dientes.'
  }
  if (isPair(PALATAL_PAIRS, e, a)) {
    return ' j, q y x solo van delante de i o ü; zh, ch y sh, con la lengua curvada hacia atrás.'
  }
  if ((e === 'n' && a === 'l') || (e === 'l' && a === 'n')) {
    return ' Con «n» el aire sale por la nariz; con «l», no.'
  }
  if ((e === 'r' && a === 'l') || (e === 'l' && a === 'r')) {
    return ' La «r» del pinyin se pronuncia con la lengua curvada hacia atrás, sin tocar el paladar; no es una «l».'
  }
  if ((e === 'f' && a === 'h') || (e === 'h' && a === 'f')) {
    return ' «f» se pronuncia con el labio inferior y los dientes; «h», como una «j» española suave.'
  }
  return ''
}

function finalHint(c: ValidSyllableComparison): string {
  const e = c.final.expected
  const a = c.final.actual
  if (isPair(NASAL_FINAL_PAIRS, e, a)) {
    return ' «-n» se pronuncia con la lengua delante; «-ng», más atrás, como la n de «tengo».'
  }
  if (e.replace(/^ü/, 'u') === a.replace(/^ü/, 'u') && e !== a) {
    const afterNL = c.initial.expected === 'n' || c.initial.expected === 'l'
    return afterNL
      ? ' Después de n y l hay que distinguir u y ü: escribe ü (o v, o u:).'
      : ' «ü» se pronuncia como una i con los labios redondeados; «u», como la u española.'
  }
  return ''
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

/** Tone-marked spelling of a syllable, e.g. lü + 4 → "lǜ", hua + 1 + erhua → "huār". */
function formatMarked(syllable: string, tone: PinyinTone | null, erhua: boolean): string {
  let text = syllable
  if (tone !== null && tone !== 5) {
    text =
      syllable === 'ê'
        ? ('e\u0302' + TONE_MARKS[tone]).normalize('NFC')
        : numbersToToneMarks(syllable + tone)
  }
  return text + (erhua ? 'r' : '')
}

/** Tone-numbered spelling of a syllable, e.g. "lü4", "huar1". */
function formatNumbered(syllable: string, tone: PinyinTone, erhua: boolean): string {
  return syllable + (erhua ? 'r' : '') + tone
}

const displayExpected = (c: ValidSyllableComparison) =>
  formatMarked(c.expected.syllable, c.tone.compared ? c.tone.expected : c.expected.tone, c.expected.erhua)

const displayActual = (parts: SyllableParts) => formatMarked(parts.syllable, parts.tone, parts.erhua)

// ---------------------------------------------------------------------------
// Explanations
// ---------------------------------------------------------------------------

function explain(kind: PinyinErrorKind, c: ValidSyllableComparison): string {
  const exp = displayExpected(c)
  switch (kind) {
    case 'initial': {
      const e = c.initial.expected
      const a = c.initial.actual
      if (e === '') return `«${exp}» no lleva consonante inicial; sobra «${a}».`
      if (a === '') return `Falta la consonante inicial «${e}»: se escribe «${exp}».`
      return `La consonante inicial es «${e}», no «${a}»: se escribe «${exp}».${initialHint(e, a)}`
    }
    case 'final':
      return `Revisa la final (la parte de la sílaba después de la inicial): se escribe «${exp}», no «${displayActual(c.actual)}».${finalHint(c)}`
    case 'tone': {
      const e = c.tone.expected as PinyinTone
      const a = c.tone.actual as PinyinTone
      if (c.actual.tone === null && e !== 5) {
        return `Falta el tono: «${exp}» lleva ${TONE_NAMES[e]} (${TONE_HINTS[e]}). Escribe «${exp}» o «${formatNumbered(c.expected.syllable, e, c.expected.erhua)}».`
      }
      return `«${exp}» lleva ${TONE_NAMES[e]} (${TONE_HINTS[e]}), pero escribiste ${TONE_NAMES[a]}.`
    }
    case 'erhua':
      return c.expected.erhua
        ? `Falta la r final del erhua (儿): se escribe «${exp}».`
        : `Esta sílaba no lleva erhua (儿): se escribe «${exp}», sin la r final.`
  }
}

// ---------------------------------------------------------------------------
// Parsing helpers
// ---------------------------------------------------------------------------

const syllableTokens = (tokens: { type: string }[]) =>
  tokens.filter((t): t is PinyinSyllableToken => t.type === 'syllable')

/** ü written out after j/q/x/y ("jü", "qv", "xu:e"), which standard pinyin writes as u. */
function isSpelledOutUmlaut(text: string): boolean {
  const s = text.normalize('NFD').replace(/[\u0300\u0301\u0304\u030C]/g, '').normalize('NFC').toLowerCase()
  return /^[jqxy](ü|v|u:)/.test(s)
}

function invalidDetail(
  reason: InvalidInputReason,
  text: string,
  start: number,
  end: number,
): InvalidInputDetail {
  let explanation: string
  switch (reason) {
    case 'chinese-characters':
      explanation = 'Escribe la respuesta en pinyin, no en caracteres chinos.'
      break
    case 'invalid-tone-number':
      explanation = `«${text}» no es un número de tono válido. Usa 1, 2, 3 o 4, y 5 (o 0) para el tono neutro, justo después de la sílaba.`
      break
    case 'tone-mark-and-number':
      explanation = `«${text}» tiene a la vez marca de tono y número de tono. Usa solo uno de los dos.`
      break
    case 'multiple-readings':
      explanation = 'Escribe una sola pronunciación, sin «/».'
      break
    case 'unknown-syllable':
      explanation = isSpelledOutUmlaut(text)
        ? `«${text}» no es pinyin estándar: después de j, q, x e y, la ü se escribe u (por ejemplo, «ju», «xue», «yu»).`
        : `«${text}» no es una sílaba válida en pinyin.`
      break
  }
  return { reason, text, start, end, explanation }
}

/** Classify the parser's errors on the learner's answer. */
function findInvalidInput(answer: string): InvalidInputDetail[] | null {
  const parsed = parsePinyin(answer)
  if (parsed.readings.length > 1) {
    const slash = answer.indexOf('/')
    return [invalidDetail('multiple-readings', '/', slash, slash + 1)]
  }
  if (parsed.errors.length === 0) return null
  const tokens = parsed.readings[0].tokens
  return parsed.errors.map((err) => {
    const token = tokens.find((t) => t.start === err.start && t.end === err.end)
    let reason: InvalidInputReason
    if (token?.type === 'syllable') reason = 'tone-mark-and-number'
    else if (/^\d+$/.test(err.text)) reason = 'invalid-tone-number'
    else if (/\p{Script=Han}/u.test(err.text)) reason = 'chinese-characters'
    else reason = 'unknown-syllable'
    return invalidDetail(reason, err.text, err.start, err.end)
  })
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

interface Candidate {
  feedback: PinyinFeedback
  /** Lower is closer to the expected reading. */
  score: number
}

function baseFeedback(
  status: PinyinFeedbackStatus,
  message: string,
  expected: string,
  answer: string,
  syllableCount: { expected: number; actual: number },
): PinyinFeedback {
  return {
    status,
    isCorrect: status === 'correct',
    title: TITLES[status],
    message,
    expected,
    answer,
    syllables: [],
    errors: [],
    invalidInput: [],
    syllableCount,
    tonesChecked: false,
    notes: [],
  }
}

function checkReading(
  expectedText: string,
  expected: PinyinSyllableToken[],
  answer: string,
  actual: PinyinSyllableToken[],
  options: PinyinFeedbackOptions,
): Candidate {
  const count = { expected: expected.length, actual: actual.length }

  if (expected.length !== actual.length) {
    const letters = (ts: PinyinSyllableToken[]) => ts.map((t) => t.syllable + (t.erhua ? 'r' : '')).join('')
    let message = `La palabra tiene ${plural(expected.length, 'sílaba')}, pero tu respuesta tiene ${actual.length}.`
    if (letters(expected) === letters(actual)) {
      message += ` Usa el apóstrofo para separar las sílabas: «${expectedText}».`
    }
    const feedback = baseFeedback('wrong-syllable-count', message, expectedText, answer, count)
    return { feedback, score: 1000 + Math.abs(expected.length - actual.length) }
  }

  const syllables: SyllableFeedback[] = []
  const errors: PinyinErrorDetail[] = []
  for (let i = 0; i < expected.length; i++) {
    const comparison = compareSyllables(expected[i], actual[i], options)
    // Both sides come from a successful parse, so both are in the inventory.
    if (!comparison.valid) throw new Error('Unexpected invalid syllable comparison')
    const kinds: PinyinErrorKind[] = []
    if (!comparison.initial.matches) kinds.push('initial')
    if (!comparison.final.matches) kinds.push('final')
    if (!comparison.tone.matches) kinds.push('tone')
    if (!comparison.erhua.matches) kinds.push('erhua')
    for (const kind of kinds) {
      errors.push({ kind, syllableIndex: i, explanation: explain(kind, comparison) })
    }
    syllables.push({ index: i, expected: expected[i].text, actual: actual[i].text, errors: kinds, comparison })
  }

  const tonesChecked = syllables.every((s) => s.comparison.tone.compared)
  const kinds = new Set(errors.map((e) => e.kind))
  let status: PinyinFeedbackStatus
  let message: string
  if (kinds.size === 0) {
    status = 'correct'
    message = tonesChecked
      ? '¡Muy bien! Tu respuesta es correcta.'
      : 'Correcto, pero no se han comprobado los tonos.'
  } else if (kinds.size > 1) {
    status = 'multiple-errors'
    message = 'Hay varios errores. Revísalos uno a uno.'
  } else {
    const [kind] = kinds
    status = `incorrect-${kind}` as PinyinFeedbackStatus
    const wrong = new Set(errors.map((e) => e.syllableIndex)).size
    message =
      wrong === 1
        ? errors[0].explanation
        : {
            initial: `Revisa la consonante inicial de ${plural(wrong, 'sílaba')}.`,
            final: `Revisa la final de ${plural(wrong, 'sílaba')}.`,
            tone: `Revisa el tono de ${plural(wrong, 'sílaba')}.`,
            erhua: `Revisa el erhua (儿) de ${plural(wrong, 'sílaba')}.`,
          }[kind]
  }

  const feedback = baseFeedback(status, message, expectedText, answer, count)
  feedback.syllables = syllables
  feedback.errors = errors
  feedback.tonesChecked = tonesChecked
  if (!tonesChecked) feedback.notes.push(NO_TONES_NOTE)
  return { feedback, score: errors.length }
}

/**
 * Check a learner's pinyin answer against the expected answer and return
 * Spanish feedback.
 *
 * - Accepts tone marks, tone numbers (5 or 0 for neutral), u:/v for ü,
 *   apostrophes, erhua and any spacing or capitalization.
 * - The expected answer may list alternative readings separated by "/";
 *   the answer is correct if it matches any of them, otherwise feedback is
 *   given against the closest one.
 * - `options.unmarkedTone` is passed to the comparison engine. With
 *   "ignore", skipped tones are reported in `tonesChecked` and `notes`.
 *
 * Throws if the expected answer itself is not valid pinyin, since that is
 * a data error rather than a learner error.
 */
export function checkPinyinAnswer(
  expected: string,
  answer: string,
  options: PinyinFeedbackOptions = {},
): PinyinFeedback {
  const parsedExpected = parsePinyin(expected)
  const readings = parsedExpected.readings.map((r) => ({
    text: r.text.trim(),
    syllables: syllableTokens(r.tokens),
  }))
  if (!parsedExpected.ok || readings.some((r) => r.syllables.length === 0)) {
    throw new Error(`Invalid expected pinyin: ${JSON.stringify(expected)}`)
  }
  const firstReading = readings[0]

  const invalid = findInvalidInput(answer)
  if (invalid) {
    const feedback = baseFeedback(
      'invalid-input',
      invalid.length === 1 ? invalid[0].explanation : 'Tu respuesta tiene partes que no son pinyin válido.',
      firstReading.text,
      answer,
      { expected: firstReading.syllables.length, actual: 0 },
    )
    feedback.invalidInput = invalid
    return feedback
  }

  const actual = syllableTokens(parsePinyin(answer).readings[0].tokens)
  if (actual.length === 0) {
    return baseFeedback(
      'missing-answer',
      'Escribe el pinyin de la palabra.',
      firstReading.text,
      answer,
      { expected: firstReading.syllables.length, actual: 0 },
    )
  }

  let best: Candidate | null = null
  for (const reading of readings) {
    const candidate = checkReading(reading.text, reading.syllables, answer, actual, options)
    if (candidate.feedback.isCorrect) return candidate.feedback
    if (!best || candidate.score < best.score) best = candidate
  }
  return best!.feedback
}
