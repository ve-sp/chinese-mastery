import { describe, it, expect } from 'vitest'
import { normalizePinyin, numbersToToneMarks, toneMarksToNumbers } from './pinyin'

describe('normalizePinyin', () => {
  it('lowercases and unifies ü spellings', () => {
    expect(normalizePinyin('LU:3')).toBe('lü3')
    expect(normalizePinyin('nv3')).toBe('nü3')
    expect(normalizePinyin('nü')).toBe('nü')
  })
})

describe('numbersToToneMarks', () => {
  it('marks all four tones', () => {
    expect(numbersToToneMarks('ma1 ma2 ma3 ma4')).toBe('mā má mǎ mà')
  })

  it('treats 5 and 0 as neutral tone', () => {
    expect(numbersToToneMarks('ma5')).toBe('ma')
    expect(numbersToToneMarks('ma0')).toBe('ma')
    expect(numbersToToneMarks('ma1ma5')).toBe('māma')
  })

  it.each([
    ['hao3', 'hǎo'], // a wins
    ['xie4', 'xiè'], // e wins
    ['lei4', 'lèi'],
    ['gou3', 'gǒu'], // o of ou
    ['guo2', 'guó'], // last vowel
    ['liu2', 'liú'], // iu → u
    ['dui4', 'duì'], // ui → i
    ['xiong2', 'xióng'],
    ['zhuang4', 'zhuàng'],
    ['er2', 'ér'],
    ['jue2', 'jué'],
  ])('places the mark correctly: %s → %s', (numbered, marked) => {
    expect(numbersToToneMarks(numbered)).toBe(marked)
  })

  it('handles ü, u:, and v', () => {
    expect(numbersToToneMarks('lü4')).toBe('lǜ')
    expect(numbersToToneMarks('nu:3')).toBe('nǚ')
    expect(numbersToToneMarks('lv4')).toBe('lǜ')
    expect(numbersToToneMarks('lüe4')).toBe('lüè')
    expect(numbersToToneMarks('nv5')).toBe('nü')
  })

  it('handles syllabic nasals', () => {
    expect(numbersToToneMarks('n2')).toBe('ń')
    expect(numbersToToneMarks('ng4')).toBe('ǹg')
  })

  it('preserves case, boundaries and punctuation', () => {
    expect(numbersToToneMarks('Ni3 hao3!')).toBe('Nǐ hǎo!')
    expect(numbersToToneMarks('Xi1\'an1')).toBe('Xī\'ān')
    expect(numbersToToneMarks('Bei3jing1, Zhong1guo2.')).toBe('Běijīng, Zhōngguó.')
    expect(numbersToToneMarks('LV4')).toBe('LǛ')
  })

  it('leaves non-pinyin digits alone', () => {
    expect(numbersToToneMarks('2024 ma')).toBe('2024 ma')
    expect(numbersToToneMarks('ma12')).toBe('ma12')
  })
})

describe('toneMarksToNumbers', () => {
  it('converts all four tones', () => {
    expect(toneMarksToNumbers('mā má mǎ mà')).toBe('ma1 ma2 ma3 ma4')
  })

  it('assigns the neutral tone to unmarked syllables in marked words', () => {
    expect(toneMarksToNumbers('māma')).toBe('ma1ma5')
    expect(toneMarksToNumbers('shénme')).toBe('shen2me5')
    expect(toneMarksToNumbers('māma', { neutralTone: '0' })).toBe('ma1ma0')
  })

  it('leaves words without tone marks unchanged', () => {
    expect(toneMarksToNumbers('ma hello ni3')).toBe('ma hello ni3')
  })

  it('splits multi-syllable words at the right boundaries', () => {
    expect(toneMarksToNumbers('Běijīng')).toBe('Bei3jing1')
    expect(toneMarksToNumbers('Zhōngguó')).toBe('Zhong1guo2')
    expect(toneMarksToNumbers('xiǎngxiàng')).toBe('xiang3xiang4')
    expect(toneMarksToNumbers('fāngè')).toBe('fan1ge4') // ng + vowel → n | g
    expect(toneMarksToNumbers('Zhōngguórén')).toBe('Zhong1guo2ren2')
    expect(toneMarksToNumbers('piàoliang')).toBe('piao4liang5')
    expect(toneMarksToNumbers('érzi')).toBe('er2zi5')
  })

  it('handles ü with tone marks', () => {
    expect(toneMarksToNumbers('lǜsè')).toBe('lü4se4')
    expect(toneMarksToNumbers('nǚ')).toBe('nü3')
    expect(toneMarksToNumbers('lüè')).toBe('lüe4')
  })

  it('handles erhua and syllabic nasals', () => {
    expect(toneMarksToNumbers('huār')).toBe('huar1')
    expect(toneMarksToNumbers('ń')).toBe('n2')
    expect(toneMarksToNumbers('ǹg')).toBe('ng4')
  })

  it('preserves case, apostrophes, spacing and punctuation', () => {
    expect(toneMarksToNumbers('Nǐ hǎo! Xī\'ān, Tiān\'ānmén.')).toBe(
      'Ni3 hao3! Xi1\'an1, Tian1\'an1men2.',
    )
    expect(toneMarksToNumbers('LǛ')).toBe('LÜ4')
  })

  it('accepts decomposed (NFD) input', () => {
    expect(toneMarksToNumbers('hǎo')).toBe('hao3')
  })

  it('round-trips with numbersToToneMarks', () => {
    const marked = 'Wǒ shì Zhōngguórén, wǒ xǐhuan lǜchá.'
    expect(numbersToToneMarks(toneMarksToNumbers(marked))).toBe(marked)
  })
})
