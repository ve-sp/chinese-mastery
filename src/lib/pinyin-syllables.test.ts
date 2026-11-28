import { describe, it, expect } from 'vitest'
import { isValidPinyinSyllable, PINYIN_SYLLABLES } from './pinyin-syllables'

const allValid = (list: string[]) => list.filter((s) => !isValidPinyinSyllable(s))
const allInvalid = (list: string[]) => list.filter((s) => isValidPinyinSyllable(s))

describe('isValidPinyinSyllable', () => {
  it('accepts valid standard Mandarin syllables', () => {
    expect(
      allValid([
        'a', 'ai', 'er', 'ou', 'yi', 'wu', 'yuan', 'wang',
        'ma', 'bing', 'fou', 'diu', 'nuan', 'lia', 'gei', 'kuang',
        'jiong', 'qu', 'xue', 'zhuang', 'chuai', 'shei', 'rua', 'zun', 'cen', 'song',
      ]),
    ).toEqual([])
  })

  it('accepts every syllable in the list and ignores case and surrounding whitespace', () => {
    expect(allValid([...PINYIN_SYLLABLES])).toEqual([])
    expect(isValidPinyinSyllable('ZHUANG')).toBe(true)
    expect(isValidPinyinSyllable('  Ni ')).toBe(true)
  })

  it('rejects invalid syllables', () => {
    expect(
      allInvalid([
        '', ' ', 'x', 'xx', 'bv', 'zhiang', 'fai', 'gi', 'ki', 'hi', 'zi a',
        'ni hao', 'nihao', 'ian', 'uan', 'ong', 'hello', '你', 'ma!',
      ]),
    ).toEqual([])
  })

  it('accepts tone-marked syllables', () => {
    expect(
      allValid(['mā', 'má', 'mǎ', 'mà', 'Nǐ', 'hǎo', 'zhuàng', 'xué', 'ér', 'lǜ', 'nǚe', 'lüè']),
    ).toEqual([])
  })

  it('rejects invalid syllables even when tone-marked', () => {
    expect(allInvalid(['fāi', 'gí', 'xǜe'])).toEqual([])
  })

  it('accepts tone-numbered syllables (0–5)', () => {
    expect(
      allValid(['ma0', 'ma1', 'ma2', 'ma3', 'ma4', 'ma5', 'NI3', 'zhuang4', 'er2', 'lv4', 'nu:3']),
    ).toEqual([])
  })

  it('rejects out-of-range or malformed tone numbers', () => {
    expect(allInvalid(['ma6', 'ma9', 'ma12', 'm1a', '3ma', 'fai3'])).toEqual([])
  })

  it('normalizes ü, u: and v spellings', () => {
    for (const s of ['nü', 'nu:', 'nv', 'NÜ', 'NU:', 'NV', 'nü']) {
      expect(isValidPinyinSyllable(s), s).toBe(true)
    }
    for (const s of ['lüe', 'lu:e', 'lve', 'lüe4', 'lu:e4', 'lve4', 'lüè']) {
      expect(isValidPinyinSyllable(s), s).toBe(true)
    }
    // Without the umlaut, "nu"/"lu" are separate valid syllables but "nue"/"lue" are not.
    expect(isValidPinyinSyllable('nu')).toBe(true)
    expect(isValidPinyinSyllable('nue')).toBe(false)
    expect(isValidPinyinSyllable('lue')).toBe(false)
  })

  it('accepts special syllables ê, m, n, ng, hm and hng', () => {
    expect(allValid(['ê', 'Ê', 'ế', 'ê2', 'm', 'ḿ', 'm2', 'n', 'ń', 'ň', 'ǹ', 'n4', 'ng', 'ňg', 'ng3', 'hm', 'hng'])).toEqual([])
  })

  it('rejects ü spellings that standard orthography writes as u', () => {
    expect(
      allInvalid(['jv', 'jü', 'ju:', 'qv', 'xüe', 'xve', 'xu:e', 'yü', 'jüan', 'qün', 'xüe2', 'jǚ']),
    ).toEqual([])
  })

  it('rejects ü after initials that never take it', () => {
    expect(allInvalid(['bü', 'bv', 'mü', 'dü', 'gü', 'zhü', 'shü', 'zü', 'sü'])).toEqual([])
  })
})
