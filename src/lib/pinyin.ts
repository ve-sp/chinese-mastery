/**
 * Normalize a pinyin string for comparison and storage.
 *
 * - Converts to lowercase.
 * - Unifies the various spellings of ü ("ü", "u:", "v", and a decomposed
 *   "u" + combining diaeresis) into the single precomposed character "ü".
 *
 * Tone marks and tone numbers are left untouched.
 */
export function normalizePinyin(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/u:|v/g, 'ü')
}

// ---------------------------------------------------------------------------
// Tone conversion
// ---------------------------------------------------------------------------

export type NeutralToneDigit = '5' | '0'

export interface ToneMarksToNumbersOptions {
  /** Digit used for neutral-tone syllables. Defaults to '5'. */
  neutralTone?: NeutralToneDigit
}

/** Combining diacritics for tones 1–4 (index = tone number). */
const TONE_COMBINING = ['', '\u0304', '\u0301', '\u030C', '\u0300'] as const
const DIAERESIS = '\u0308'
const COMBINING_RE = /[\u0300-\u036F]/

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'ü', 'v'])

/** One base letter together with any combining marks attached to it. */
interface Unit {
  /** Lowercase base letter; "u" with a diaeresis becomes "ü". */
  base: string
  /** Original text (NFD) minus the tone mark. */
  text: string
  /** 1–4 if the unit carried a tone mark, otherwise 0. */
  tone: number
}

function toneOfMark(mark: string): number {
  return TONE_COMBINING.indexOf(mark as (typeof TONE_COMBINING)[number])
}

function isLetter(ch: string): boolean {
  return /\p{L}/u.test(ch)
}

function isVowel(unit: Unit | undefined): boolean {
  return unit !== undefined && VOWELS.has(unit.base)
}

/** A tone-marked m/n/ng acts as a syllable nucleus (e.g. ń, ňg, ḿ). */
function isNasalNucleus(unit: Unit | undefined): boolean {
  return unit !== undefined && unit.tone > 0 && (unit.base === 'm' || unit.base === 'n')
}

/** Split NFD text into alternating letter-runs (words) and other text. */
function tokenize(nfd: string): Array<{ word: Unit[] } | { other: string }> {
  const tokens: Array<{ word: Unit[] } | { other: string }> = []
  let i = 0
  while (i < nfd.length) {
    if (isLetter(nfd[i])) {
      const word: Unit[] = []
      while (i < nfd.length && isLetter(nfd[i])) {
        const baseChar = nfd[i++]
        let text = baseChar
        let tone = 0
        let diaeresis = false
        while (i < nfd.length && COMBINING_RE.test(nfd[i])) {
          const mark = nfd[i++]
          const t = toneOfMark(mark)
          if (t > 0) tone = t
          else {
            if (mark === DIAERESIS) diaeresis = true
            text += mark
          }
        }
        let base = baseChar.toLowerCase()
        if (base === 'u' && diaeresis) base = 'ü'
        word.push({ base, text, tone })
      }
      tokens.push({ word })
    } else {
      let other = ''
      while (i < nfd.length && !isLetter(nfd[i])) other += nfd[i++]
      tokens.push({ other })
    }
  }
  return tokens
}

/**
 * Split a run of letters into syllables using standard pinyin orthography:
 * syllables starting with a/o/e are separated by an apostrophe, and i/u/ü
 * initials are written y/w, so a vowel run always belongs to one syllable.
 * Coda rules: "n"/"ng"/"r" end a syllable unless the next letter is a vowel,
 * in which case they begin the next syllable (ng+vowel → n | g…).
 */
function syllabify(word: Unit[]): Unit[][] {
  const syllables: Unit[][] = []
  let i = 0
  while (i < word.length) {
    const start = i
    // Initial consonants.
    while (i < word.length && !isVowel(word[i]) && !isNasalNucleus(word[i])) i++
    if (i >= word.length) {
      // Trailing consonants with no nucleus: attach to the previous syllable.
      const rest = word.slice(start)
      if (syllables.length > 0) syllables[syllables.length - 1].push(...rest)
      else syllables.push(rest)
      break
    }
    // Nucleus.
    if (isNasalNucleus(word[i])) {
      const nasal = word[i++].base
      if (nasal === 'n' && word[i]?.base === 'g' && !isVowel(word[i + 1])) i++
    } else {
      while (isVowel(word[i])) i++
      // Coda n / ng.
      if (word[i]?.base === 'n') {
        if (word[i + 1]?.base === 'g') {
          i += isVowel(word[i + 2]) ? 1 : 2
        } else if (!isVowel(word[i + 1])) {
          i++
        }
      }
    }
    // Coda r (er / erhua).
    if (word[i]?.base === 'r' && !isVowel(word[i + 1])) i++
    syllables.push(word.slice(start, i))
  }
  return syllables
}

/**
 * Convert tone-marked pinyin to numbered pinyin.
 *
 *   "Nǐ hǎo!"   → "Ni3 hao3!"
 *   "māma"      → "ma1ma5"
 *   "Xī'ān"     → "Xi1'an1"
 *   "lǜsè"      → "lü4se4"
 *
 * The tone number is appended to the end of each syllable. Within a word
 * that carries at least one tone mark, unmarked syllables get the neutral
 * tone digit. Words with no tone marks (including already-numbered pinyin
 * and non-pinyin text) are left unchanged. Spacing and punctuation are
 * preserved.
 */
export function toneMarksToNumbers(
  input: string,
  options: ToneMarksToNumbersOptions = {},
): string {
  const neutral = options.neutralTone ?? '5'
  const tokens = tokenize(input.normalize('NFD'))
  let out = ''
  for (const token of tokens) {
    if ('other' in token) {
      out += token.other
      continue
    }
    const { word } = token
    const raw = word.map((u) => u.text).join('')
    if (!word.some((u) => u.tone > 0)) {
      out += raw
      continue
    }
    for (const syllable of syllabify(word)) {
      const tone = syllable.find((u) => u.tone > 0)?.tone ?? 0
      out += syllable.map((u) => u.text).join('') + (tone > 0 ? String(tone) : neutral)
    }
  }
  return out.normalize('NFC')
}

/** Replace u:/v spellings with ü, preserving case. */
function unifyUmlaut(s: string): string {
  return s.replace(/u:|v/gi, (m) => (m[0] === m[0].toUpperCase() ? 'Ü' : 'ü'))
}

/**
 * Index of the letter that takes the tone mark:
 *   1. "a" or "e" if present;
 *   2. otherwise the "o" of "ou";
 *   3. otherwise the last vowel (covers iu → u, ui → i, uo → o, …);
 *   4. syllabic nasals (m, n, ng) take the mark on m/n.
 * Returns -1 if the syllable has nowhere to put a mark.
 */
function toneMarkIndex(lower: string): number {
  for (const v of ['a', 'e']) {
    const idx = lower.indexOf(v)
    if (idx !== -1) return idx
  }
  const ou = lower.indexOf('ou')
  if (ou !== -1) return ou
  for (let i = lower.length - 1; i >= 0; i--) {
    if ('iouü'.includes(lower[i])) return i
  }
  return lower.search(/[mn]/)
}

/**
 * Convert numbered pinyin to tone-marked pinyin.
 *
 *   "ni3 hao3"   → "nǐ hǎo"
 *   "ma1ma5"     → "māma"
 *   "Xi1'an1"    → "Xī'ān"
 *   "lv4, nu:3"  → "lǜ, nǚ"
 *
 * Tones 1–4 add a mark; 5 and 0 are neutral and simply drop the digit.
 * u:/v are rendered as ü. Letters without a trailing tone digit, and
 * spacing and punctuation, are preserved as-is.
 */
export function numbersToToneMarks(input: string): string {
  return input
    .normalize('NFC')
    .replace(/((?:u:|[a-zü])+)([0-5])(?!\d)/giu, (match, letters: string, digit: string) => {
      const syllable = unifyUmlaut(letters)
      const tone = Number(digit)
      if (tone === 0 || tone === 5) return syllable
      const idx = toneMarkIndex(syllable.toLowerCase())
      if (idx === -1) return match
      return (
        syllable.slice(0, idx + 1) + TONE_COMBINING[tone] + syllable.slice(idx + 1)
      ).normalize('NFC')
    })
}
