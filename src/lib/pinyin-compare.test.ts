import { describe, it, expect } from 'vitest'
import {
  comparePinyinSyllables,
  compareSyllables,
  getSyllableParts,
  splitSyllable,
  type CompareOptions,
  type SyllableComparison,
  type ValidSyllableComparison,
} from './pinyin-compare'
import { parsePinyin, type PinyinSyllableToken } from './pinyin-parser'
import { PINYIN_SYLLABLES } from './pinyin-syllables'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function expectValid(r: SyllableComparison): ValidSyllableComparison {
  if (!r.valid) throw new Error(`expected a valid comparison, got ${JSON.stringify(r.invalid)}`)
  return r
}

/** Compare two strings that must both be valid single syllables. */
const cmp = (expected: string, actual: string, options?: CompareOptions) =>
  expectValid(comparePinyinSyllables(expected, actual, options))

/** Compare two parsed tokens that must both be valid. */
const cmpTokens = (expected: PinyinSyllableToken, actual: PinyinSyllableToken, options?: CompareOptions) =>
  expectValid(compareSyllables(expected, actual, options))

/** Which parts differ, in a fixed order: initial, final, tone, erhua. */
function diffs(expected: string, actual: string, options?: CompareOptions): string[] {
  const r = cmp(expected, actual, options)
  const out: string[] = []
  if (!r.initial.matches) out.push('initial')
  if (!r.final.matches) out.push('final')
  if (!r.tone.matches) out.push('tone')
  if (!r.erhua.matches) out.push('erhua')
  return out
}

/** The first syllable token of a parsed string. */
function token(input: string, index = 0): PinyinSyllableToken {
  const t = parsePinyin(input).readings[0].tokens.filter(
    (x): x is PinyinSyllableToken => x.type === 'syllable',
  )[index]
  if (!t) throw new Error(`no syllable ${index} in ${JSON.stringify(input)}`)
  return t
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('splitSyllable', () => {
  it('splits every syllable in the inventory', () => {
    const unsplittable = [...PINYIN_SYLLABLES].filter((s) => splitSyllable(s) === null)
    expect(unsplittable).toEqual([])
  })

  it('splits regular initial + final syllables', () => {
    expect(splitSyllable('ma')).toEqual({ initial: 'm', final: 'a' })
    expect(splitSyllable('zhong')).toEqual({ initial: 'zh', final: 'ong' })
    expect(splitSyllable('chuang')).toEqual({ initial: 'ch', final: 'uang' })
    expect(splitSyllable('shui')).toEqual({ initial: 'sh', final: 'uei' })
    expect(splitSyllable('zi')).toEqual({ initial: 'z', final: 'i' })
    expect(splitSyllable('lüe')).toEqual({ initial: 'l', final: 'üe' })
  })

  it('treats y and w as spelling, not initials', () => {
    expect(splitSyllable('yi')).toEqual({ initial: '', final: 'i' })
    expect(splitSyllable('yin')).toEqual({ initial: '', final: 'in' })
    expect(splitSyllable('ying')).toEqual({ initial: '', final: 'ing' })
    expect(splitSyllable('ya')).toEqual({ initial: '', final: 'ia' })
    expect(splitSyllable('ye')).toEqual({ initial: '', final: 'ie' })
    expect(splitSyllable('you')).toEqual({ initial: '', final: 'iou' })
    expect(splitSyllable('yong')).toEqual({ initial: '', final: 'iong' })
    expect(splitSyllable('yu')).toEqual({ initial: '', final: 'ü' })
    expect(splitSyllable('yue')).toEqual({ initial: '', final: 'üe' })
    expect(splitSyllable('yuan')).toEqual({ initial: '', final: 'üan' })
    expect(splitSyllable('yun')).toEqual({ initial: '', final: 'ün' })
    expect(splitSyllable('wu')).toEqual({ initial: '', final: 'u' })
    expect(splitSyllable('wo')).toEqual({ initial: '', final: 'uo' })
    expect(splitSyllable('wei')).toEqual({ initial: '', final: 'uei' })
    expect(splitSyllable('wen')).toEqual({ initial: '', final: 'uen' })
    expect(splitSyllable('weng')).toEqual({ initial: '', final: 'ueng' })
  })

  it('restores ü after j, q and x', () => {
    expect(splitSyllable('ju')).toEqual({ initial: 'j', final: 'ü' })
    expect(splitSyllable('que')).toEqual({ initial: 'q', final: 'üe' })
    expect(splitSyllable('xuan')).toEqual({ initial: 'x', final: 'üan' })
    expect(splitSyllable('jun')).toEqual({ initial: 'j', final: 'ün' })
  })

  it('expands contracted finals iu, ui and un', () => {
    expect(splitSyllable('liu')).toEqual({ initial: 'l', final: 'iou' })
    expect(splitSyllable('jiu')).toEqual({ initial: 'j', final: 'iou' })
    expect(splitSyllable('gui')).toEqual({ initial: 'g', final: 'uei' })
    expect(splitSyllable('dui')).toEqual({ initial: 'd', final: 'uei' })
    expect(splitSyllable('dun')).toEqual({ initial: 'd', final: 'uen' })
    expect(splitSyllable('chun')).toEqual({ initial: 'ch', final: 'uen' })
  })

  it('splits zero-initial and special syllables', () => {
    expect(splitSyllable('a')).toEqual({ initial: '', final: 'a' })
    expect(splitSyllable('ou')).toEqual({ initial: '', final: 'ou' })
    expect(splitSyllable('er')).toEqual({ initial: '', final: 'er' })
    expect(splitSyllable('ê')).toEqual({ initial: '', final: 'ê' })
    expect(splitSyllable('m')).toEqual({ initial: '', final: 'm' })
    expect(splitSyllable('n')).toEqual({ initial: '', final: 'n' })
    expect(splitSyllable('ng')).toEqual({ initial: '', final: 'ng' })
    expect(splitSyllable('hm')).toEqual({ initial: 'h', final: 'm' })
    expect(splitSyllable('hng')).toEqual({ initial: 'h', final: 'ng' })
  })

  it('returns null for anything outside the inventory', () => {
    for (const s of ['', 'xx', 'jü', 'liou', 'guei', 'Ma', 'ma3', 'mā']) {
      expect(splitSyllable(s), s).toBeNull()
    }
  })

  it('returns a fresh object for special syllables', () => {
    const a = splitSyllable('hm')!
    a.initial = 'changed'
    expect(splitSyllable('hm')).toEqual({ initial: 'h', final: 'm' })
  })
})

describe('getSyllableParts', () => {
  it('combines the split with tone and erhua from the token', () => {
    expect(getSyllableParts(token('diǎnr'))).toEqual({
      syllable: 'dian',
      initial: 'd',
      final: 'ian',
      tone: 3,
      erhua: true,
    })
  })

  it('returns null for a token whose syllable is not in the inventory', () => {
    const fake: PinyinSyllableToken = {
      type: 'syllable', text: 'foo', syllable: 'foo', tone: null, erhua: false, start: 0, end: 3,
    }
    expect(getSyllableParts(fake)).toBeNull()
  })
})

describe('comparePinyinSyllables', () => {
  describe('structured result', () => {
    it('returns every field for a valid comparison', () => {
      // 中 zhōng vs. a learner's zōng
      expect(comparePinyinSyllables('zhōng', 'zōng')).toEqual({
        valid: true,
        expected: { syllable: 'zhong', initial: 'zh', final: 'ong', tone: 1, erhua: false },
        actual: { syllable: 'zong', initial: 'z', final: 'ong', tone: 1, erhua: false },
        initial: { expected: 'zh', actual: 'z', matches: false },
        final: { expected: 'ong', actual: 'ong', matches: true },
        tone: { expected: 1, actual: 1, matches: true, compared: true },
        erhua: { expected: false, actual: false, matches: true },
        matches: false,
      })
    })

    it('reports a full match', () => {
      const r = cmp('xué', 'xue2') // 学
      expect(r.matches).toBe(true)
      expect([r.initial.matches, r.final.matches, r.tone.matches, r.erhua.matches]).toEqual([
        true, true, true, true,
      ])
    })

    it('reports several differences at once', () => {
      // 吃 chī vs. 去 qù
      const r = cmp('chī', 'qù')
      expect(r.initial).toEqual({ expected: 'ch', actual: 'q', matches: false })
      expect(r.final).toEqual({ expected: 'i', actual: 'ü', matches: false })
      expect(r.tone).toEqual({ expected: 1, actual: 4, matches: false, compared: true })
      expect(r.matches).toBe(false)
    })

    it('makes overall matches false when only one part differs', () => {
      expect(cmp('mǎi', 'mài').matches).toBe(false) // tone only
      expect(cmp('shì', 'sì').matches).toBe(false) // initial only
      expect(cmp('fàn', 'fàng').matches).toBe(false) // final only
      expect(cmp('nǎr', 'nǎ').matches).toBe(false) // erhua only
    })

    it('reports original syllables, not the actual input text', () => {
      const r = cmp('LV4', 'lu:4')
      expect(r.expected.syllable).toBe('lü')
      expect(r.actual.syllable).toBe('lü')
    })
  })

  describe('initials', () => {
    it.each([
      ['shì', 'shì'], // 是
      ['zhōng', 'zhong1'], // 中
      ['qī', 'qi1'], // 七
      ['rè', 're4'], // 热
      ['ài', 'ai4'], // 爱 (zero initial)
    ])('accepts matching initials: %s / %s', (e, a) => {
      expect(cmp(e, a).initial.matches).toBe(true)
    })

    it.each([
      ['shì', 'sì', 'sh', 's'], // 是 / 四
      ['zhǎo', 'zǎo', 'zh', 'z'], // 找 / 早
      ['chá', 'cá', 'ch', 'c'], // 茶
      ['nǐ', 'lǐ', 'n', 'l'], // 你 / 里
      ['lǎo', 'nǎo', 'l', 'n'], // 老
      ['qī', 'chī', 'q', 'ch'], // 七 / 吃
      ['xǐ', 'shǐ', 'x', 'sh'], // 洗
      ['jiā', 'qiā', 'j', 'q'], // 家 / 掐
      ['bà', 'pà', 'b', 'p'], // 爸 / 怕
      ['dà', 'tà', 'd', 't'], // 大
      ['gāo', 'kāo', 'g', 'k'], // 高
      ['fēi', 'hēi', 'f', 'h'], // 飞 / 黑
      ['rè', 'lè', 'r', 'l'], // 热 / 乐
      ['ài', 'hài', '', 'h'], // 爱 / 害 (missing initial)
      ['wǒ', 'guǒ', '', 'g'], // 我 / 果
    ])('detects %s vs %s (%s ≠ %s)', (e, a, ei, ai) => {
      const r = cmp(e, a)
      expect(r.initial).toEqual({ expected: ei, actual: ai, matches: false })
      expect(diffs(e, a)).toEqual(['initial'])
    })

    it('treats the apical i of zhi/zi as the same final as ji', () => {
      // Textbook convention: zhī and jī differ only in initial.
      expect(diffs('zhī', 'jī')).toEqual(['initial'])
      expect(cmp('zhī', 'jī').final).toEqual({ expected: 'i', actual: 'i', matches: true })
    })
  })

  describe('finals', () => {
    it.each([
      ['fàn', 'fàng', 'an', 'ang'], // 饭 / 放
      ['shēn', 'shēng', 'en', 'eng'], // 身 / 生
      ['xīn', 'xīng', 'in', 'ing'], // 新 / 星
      ['xiān', 'xiāng', 'ian', 'iang'], // 先 / 想
      ['duō', 'dōu', 'uo', 'ou'], // 多 / 都
      ['xué', 'xié', 'üe', 'ie'], // 学 / 鞋
      ['duì', 'dùn', 'uei', 'uen'], // 对 / 顿
      ['kāi', 'kēi', 'ai', 'ei'], // 开
      ['hǎo', 'hǒu', 'ao', 'ou'], // 好
      ['gē', 'gū', 'e', 'u'], // 哥
      ['qù', 'qì', 'ü', 'i'], // 去 / 气
      ['yuè', 'yè', 'üe', 'ie'], // 月 / 也
      ['èr', 'è', 'er', 'e'], // 二 / 饿
    ])('detects %s vs %s (%s ≠ %s)', (e, a, ef, af) => {
      expect(cmp(e, a).final).toEqual({ expected: ef, actual: af, matches: false })
      expect(diffs(e, a)).toEqual(['final'])
    })

    it.each([
      ['huān', 'huan1'], // 欢
      ['shuǐ', 'shui3'], // 水
      ['xiǎng', 'xiang3'], // 想
    ])('accepts matching finals: %s / %s', (e, a) => {
      expect(cmp(e, a).final.matches).toBe(true)
    })
  })

  describe('contracted finals', () => {
    it('compares iu with the iou of you', () => {
      // 六 liù vs 又 yòu: same final iou, different initial
      const r = cmp('liù', 'yòu')
      expect(r.final).toEqual({ expected: 'iou', actual: 'iou', matches: true })
      expect(diffs('liù', 'yòu')).toEqual(['initial'])
      expect(diffs('jiǔ', 'yǒu')).toEqual(['initial']) // 九 / 有
    })

    it('compares ui with the uei of wei', () => {
      // 贵 guì vs 为 wèi
      expect(cmp('guì', 'wèi').final).toEqual({ expected: 'uei', actual: 'uei', matches: true })
      expect(diffs('duì', 'wèi')).toEqual(['initial']) // 对
      expect(diffs('shuí', 'wéi')).toEqual(['initial']) // 谁
    })

    it('compares un with the uen of wen', () => {
      // 顿 dùn vs 问 wèn
      expect(cmp('dùn', 'wèn').final).toEqual({ expected: 'uen', actual: 'uen', matches: true })
      expect(diffs('chūn', 'wēn')).toEqual(['initial']) // 春 / 温
    })

    it('still distinguishes iou from ou and uei from ei', () => {
      expect(cmp('liú', 'lóu').final).toEqual({ expected: 'iou', actual: 'ou', matches: false })
      expect(cmp('guì', 'gèi').final).toEqual({ expected: 'uei', actual: 'ei', matches: false }) // 贵 / 给
      expect(cmp('dùn', 'dèn').final).toEqual({ expected: 'uen', actual: 'en', matches: false })
    })

    it('rejects non-standard uncontracted spellings', () => {
      for (const s of ['liou4', 'guei4', 'duen4']) {
        const r = comparePinyinSyllables('liù', s)
        expect(r.valid, s).toBe(false)
      }
    })
  })

  describe('ü normalization and standard spelling', () => {
    it('treats ü, v, u: and decomposed ü as equal', () => {
      // 绿 lǜ
      for (const a of ['lv4', 'lu:4', 'lü4', 'LV4', 'LU:4', 'lǜ']) {
        expect(cmp('lǜ', a).matches, a).toBe(true)
      }
      // 女 nǚ
      expect(cmp('nǚ', 'nv3').matches).toBe(true)
      expect(cmp('lüè', 'lve4').matches).toBe(true)
    })

    it('distinguishes ü from u after n and l', () => {
      expect(cmp('lǜ', 'lù').final).toEqual({ expected: 'ü', actual: 'u', matches: false }) // 绿 / 路
      expect(cmp('nǚ', 'nǔ').final).toEqual({ expected: 'ü', actual: 'u', matches: false }) // 女 / 努
      expect(diffs('lǜ', 'lu4')).toEqual(['final'])
    })

    it('reads ju/qu/xu/yu as ü', () => {
      expect(cmp('qù', 'yù').final).toEqual({ expected: 'ü', actual: 'ü', matches: true }) // 去 / 玉
      expect(cmp('xué', 'yuè').final.matches).toBe(true) // 学 / 月
      expect(cmp('xuǎn', 'yuǎn').final).toEqual({ expected: 'üan', actual: 'üan', matches: true })
      expect(cmp('jūn', 'yún').final.expected).toBe('ün')
    })

    it('rejects ü spelled out after j/q/x/y', () => {
      for (const s of ['qü4', 'qv4', 'xüe2', 'jü2', 'yü4']) {
        const r = comparePinyinSyllables('qù', s)
        expect(r.valid, s).toBe(false)
        if (!r.valid) expect(r.invalid[0]).toMatchObject({ side: 'actual', reason: 'parse-error' })
      }
    })
  })

  describe('tones', () => {
    it.each([
      ['mā', 'ma1'],
      ['má', 'ma2'],
      ['mǎ', 'ma3'],
      ['mà', 'ma4'],
      ['mǎi', 'mǎi'], // 买
      ['tóng', 'tong2'], // 同
    ])('accepts matching tones: %s / %s', (e, a) => {
      const r = cmp(e, a)
      expect(r.tone.matches).toBe(true)
      expect(r.matches).toBe(true)
    })

    it.each([
      ['mǎi', 'mài', 3, 4], // 买 / 卖
      ['mā', 'mǎ', 1, 3], // 妈 / 马
      ['tāng', 'táng', 1, 2], // 汤 / 糖
      ['shuǐ', 'shuì', 3, 4], // 水 / 睡
      ['qǐng', 'qíng', 3, 2], // 请 / 晴
      ['hào', 'hǎo', 4, 3], // 号 / 好
    ] as const)('detects %s vs %s (%i ≠ %i)', (e, a, et, at) => {
      expect(cmp(e, a).tone).toEqual({ expected: et, actual: at, matches: false, compared: true })
      expect(diffs(e, a)).toEqual(['tone'])
    })
  })

  describe('neutral tone', () => {
    it('treats tone numbers 0 and 5 as the same neutral tone', () => {
      expect(cmp('ma0', 'ma5').tone).toEqual({ expected: 5, actual: 5, matches: true, compared: true })
      expect(cmp('de5', 'de0').matches).toBe(true) // 的
      expect(cmp('ma0', 'ma5', { unmarkedTone: 'ignore' }).tone.compared).toBe(true)
    })

    it('distinguishes neutral from the four full tones', () => {
      for (const t of [1, 2, 3, 4] as const) {
        expect(cmp('ma5', `ma${t}`).tone).toEqual({ expected: 5, actual: t, matches: false, compared: true })
        expect(cmp(`ma${t}`, 'ma0').tone.matches).toBe(false)
      }
    })

    it('compares neutral tone in realistic words', () => {
      // 朋友 péngyou: second syllable is neutral
      expect(cmpTokens(token('péngyou', 1), token('you5')).matches).toBe(true)
      expect(cmpTokens(token('péngyou', 1), token('yǒu')).tone).toEqual({
        expected: 5, actual: 3, matches: false, compared: true,
      })
    })
  })

  describe('unmarked tones', () => {
    describe("unmarkedTone: 'neutral' (default)", () => {
      const opts: CompareOptions = { unmarkedTone: 'neutral' }

      it('is the default', () => {
        for (const [e, a] of [['ma', 'mā'], ['ma', 'ma5'], ['ma', 'ma']]) {
          expect(comparePinyinSyllables(e, a)).toEqual(comparePinyinSyllables(e, a, opts))
        }
      })

      it('treats an unmarked syllable as neutral tone 5', () => {
        expect(cmp('ma', 'ma5', opts).tone).toEqual({ expected: 5, actual: 5, matches: true, compared: true })
        expect(cmp('ma0', 'ma', opts).matches).toBe(true)
        expect(cmp('ma', 'ma', opts).tone).toEqual({ expected: 5, actual: 5, matches: true, compared: true })
      })

      it('reports a missing tone as a mismatch', () => {
        expect(cmp('mā', 'ma', opts).tone).toEqual({ expected: 1, actual: 5, matches: false, compared: true })
        expect(cmp('ma', 'mā', opts).tone).toEqual({ expected: 5, actual: 1, matches: false, compared: true })
        expect(cmp('hǎo', 'hao', opts).matches).toBe(false)
      })

      it('keeps the raw written tone in the parts', () => {
        const r = cmp('ma', 'mā', opts)
        expect(r.expected.tone).toBeNull()
        expect(r.actual.tone).toBe(1)
      })
    })

    describe("unmarkedTone: 'ignore'", () => {
      const opts: CompareOptions = { unmarkedTone: 'ignore' }

      it('skips the tone when either side is unmarked', () => {
        expect(cmp('ma', 'mā', opts).tone).toEqual({ expected: null, actual: 1, matches: true, compared: false })
        expect(cmp('mā', 'ma', opts).tone).toEqual({ expected: 1, actual: null, matches: true, compared: false })
        expect(cmp('ma', 'ma', opts).tone).toEqual({ expected: null, actual: null, matches: true, compared: false })
        expect(cmp('ma', 'ma5', opts).tone.compared).toBe(false)
        expect(cmp('hǎo', 'hao', opts).matches).toBe(true)
      })

      it('still compares tones when both sides are marked', () => {
        expect(cmp('mā', 'má', opts).tone).toEqual({ expected: 1, actual: 2, matches: false, compared: true })
        expect(cmp('mā', 'ma1', opts).tone).toEqual({ expected: 1, actual: 1, matches: true, compared: true })
      })

      it('still reports initial, final and erhua differences', () => {
        expect(diffs('ma', 'pā', opts)).toEqual(['initial'])
        expect(diffs('hao', 'hǒu', opts)).toEqual(['final'])
        expect(diffs('huār', 'hua', opts)).toEqual(['erhua'])
      })
    })
  })

  describe('erhua', () => {
    it('detects a missing or extra erhua', () => {
      expect(cmp('huār', 'huā').erhua).toEqual({ expected: true, actual: false, matches: false }) // 花儿
      expect(diffs('huār', 'huā')).toEqual(['erhua'])
      expect(diffs('diǎn', 'diǎnr')).toEqual(['erhua']) // 一点儿
      expect(diffs('zhèr', 'zhè')).toEqual(['erhua']) // 这儿
      expect(diffs('wánr', 'wán')).toEqual(['erhua']) // 玩儿
    })

    it('accepts all erhua spellings as equal', () => {
      for (const a of ['huār', 'huar1', 'hua1r', 'HUĀR']) {
        expect(cmp('huār', a).matches, a).toBe(true)
      }
      expect(cmp('nǎr', 'nar3').matches).toBe(true) // 哪儿
    })

    it('compares the base syllable of erhua forms normally', () => {
      expect(diffs('nǎr', 'nàr')).toEqual(['tone']) // 哪儿 / 那儿
      expect(diffs('zhèr', 'zèr')).toEqual(['initial'])
    })

    it('does not confuse erhua with the syllable er', () => {
      const r = cmp('èr', 'è') // 二 / 饿
      expect(r.erhua).toEqual({ expected: false, actual: false, matches: true })
      expect(r.final).toEqual({ expected: 'er', actual: 'e', matches: false })
    })
  })

  describe('tone sandhi is not applied', () => {
    it('compares third tones as written (no 3-3 sandhi)', () => {
      // 你好 nǐ hǎo is pronounced ní hǎo, but the lexical tone of 你 is 3.
      expect(cmpTokens(token('nǐ hǎo', 0), token('nǐ')).matches).toBe(true)
      expect(cmp('nǐ', 'ní').tone).toEqual({ expected: 3, actual: 2, matches: false, compared: true })
      expect(cmpTokens(token('Nǐ hǎo', 0), token('ní')).matches).toBe(false)
      // 很好 hěn hǎo, 可以 kěyǐ
      expect(cmpTokens(token('kěyǐ', 0), token('ke3')).matches).toBe(true)
      expect(cmpTokens(token('kěyǐ', 0), token('ké')).matches).toBe(false)
    })

    it('compares 不 bù as written', () => {
      // 不是 is pronounced bú shì; lexical 不 is bù.
      expect(cmp('bù', 'bú').tone.matches).toBe(false)
      expect(cmpTokens(token('bù shì', 0), token('bu4')).matches).toBe(true)
    })

    it('compares 一 yī as written', () => {
      // 一个 is pronounced yí gè, 一起 yì qǐ; lexical 一 is yī.
      expect(cmp('yī', 'yí').tone.matches).toBe(false)
      expect(cmp('yī', 'yì').tone.matches).toBe(false)
      expect(cmp('yí', 'yí').matches).toBe(true) // a sandhi-written form only matches itself
    })

    it('does not apply sandhi in ignore mode either', () => {
      expect(cmp('nǐ', 'ní', { unmarkedTone: 'ignore' }).tone.matches).toBe(false)
    })
  })

  describe('invalid syllables', () => {
    it('reports an invalid actual syllable with parser errors', () => {
      expect(comparePinyinSyllables('mā', 'xx')).toEqual({
        valid: false,
        invalid: [
          {
            side: 'actual',
            text: 'xx',
            reason: 'parse-error',
            errors: [{ message: 'Invalid pinyin syllable "xx"', text: 'xx', start: 0, end: 2 }],
          },
        ],
      })
    })

    it('reports an invalid expected syllable', () => {
      const r = comparePinyinSyllables('zhiang', 'zhāng')
      expect(r).toMatchObject({ valid: false, invalid: [{ side: 'expected', text: 'zhiang', reason: 'parse-error' }] })
    })

    it('reports both sides, expected first', () => {
      const r = comparePinyinSyllables('bü', 'jv')
      expect(r.valid).toBe(false)
      if (!r.valid) expect(r.invalid.map((i) => [i.side, i.text, i.reason])).toEqual([
        ['expected', 'bü', 'parse-error'],
        ['actual', 'jv', 'parse-error'],
      ])
    })

    it('rejects bad tone numbers and conflicting tones', () => {
      for (const s of ['ma6', 'ma12', 'mǎ3', '3ma']) {
        const r = comparePinyinSyllables('mǎ', s)
        expect(r, s).toMatchObject({ valid: false, invalid: [{ side: 'actual', reason: 'parse-error' }] })
      }
    })

    it('rejects Chinese characters', () => {
      expect(comparePinyinSyllables('hǎo', '好')).toMatchObject({
        valid: false,
        invalid: [{ side: 'actual', text: '好', reason: 'parse-error' }],
      })
    })

    it('rejects alternative readings', () => {
      // 好 hǎo/hào
      expect(comparePinyinSyllables('hǎo/hào', 'hǎo')).toEqual({
        valid: false,
        invalid: [{ side: 'expected', text: 'hǎo/hào', reason: 'multiple-readings', errors: [] }],
      })
    })

    it('reports unknown syllables in hand-built tokens', () => {
      const fake: PinyinSyllableToken = {
        type: 'syllable', text: 'Foo', syllable: 'foo', tone: 1, erhua: false, start: 0, end: 3,
      }
      expect(compareSyllables(fake, token('mā'))).toEqual({
        valid: false,
        invalid: [{ side: 'expected', text: 'Foo', reason: 'unknown-syllable', errors: [] }],
      })
      expect(compareSyllables(token('mā'), fake)).toMatchObject({
        valid: false,
        invalid: [{ side: 'actual', reason: 'unknown-syllable' }],
      })
      expect(compareSyllables(fake, fake)).toMatchObject({
        valid: false,
        invalid: [{ side: 'expected' }, { side: 'actual' }],
      })
    })
  })

  describe('empty input and multiple syllables', () => {
    it.each(['', '   ', '!', "'", '…'])('rejects %j as no syllable', (s) => {
      expect(comparePinyinSyllables(s, 'mā')).toEqual({
        valid: false,
        invalid: [{ side: 'expected', text: s, reason: 'no-syllable', errors: [] }],
      })
    })

    it('rejects an empty alternative as a parse error', () => {
      expect(comparePinyinSyllables('mā', 'ma/')).toMatchObject({
        valid: false,
        invalid: [{ side: 'actual', reason: 'parse-error' }],
      })
    })

    it.each(['nǐ hǎo', 'nǐhǎo', 'ni3hao3', "Xī'ān", 'péngyou'])('rejects %j as multiple syllables', (s) => {
      expect(comparePinyinSyllables('nǐ', s)).toEqual({
        valid: false,
        invalid: [{ side: 'actual', text: s, reason: 'multiple-syllables', errors: [] }],
      })
    })

    it('reports different reasons on each side', () => {
      const r = comparePinyinSyllables('', 'nǐ hǎo')
      expect(r.valid).toBe(false)
      if (!r.valid) expect(r.invalid.map((i) => i.reason)).toEqual(['no-syllable', 'multiple-syllables'])
    })

    it('allows surrounding whitespace and punctuation around one syllable', () => {
      expect(cmp('  hǎo ', 'hǎo!').matches).toBe(true)
      expect(cmp('"mā"', 'ma1.').matches).toBe(true)
    })
  })

  describe('HSK 1–4 examples', () => {
    it.each([
      // [expected, learner answer, differing parts]
      ['xiè', 'xie4', []], // 谢 HSK1
      ['shuō', 'suō', ['initial']], // 说 HSK1
      ['zhù', 'jù', ['initial', 'final']], // 住 HSK1 (zh+u vs j+ü)
      ['rè', 'lè', ['initial']], // 热 HSK1
      ['lěng', 'lǒng', ['final']], // 冷 HSK1
      ['qián', 'qiáng', ['final']], // 钱 HSK1
      ['shuǐ', 'shuí', ['tone']], // 水 HSK1
      ['nǚ', 'nu3', ['final']], // 女 HSK1
      ['diǎnr', 'diǎn', ['erhua']], // 一点儿 HSK1
      ['zǎo', 'zhǎo', ['initial']], // 早 HSK2 / 找 HSK2
      ['qī', 'qì', ['tone']], // 七 / 气
      ['xuě', 'xiě', ['final']], // 雪 HSK3 / 写 HSK1
      ['lǜ', 'lv4', []], // 绿 HSK3
      ['jiǔ', 'jiu3', []], // 酒 HSK3
      ['guì', 'kuì', ['initial']], // 贵 HSK2
      ['chuān', 'chuāng', ['final']], // 穿 HSK2 / 窗 HSK4
      ['yǔ', 'yǔ', []], // 雨 HSK1
      ['jué', 'jue2', []], // 决 HSK3
      ['sēn', 'shēn', ['initial']], // 森 HSK4 / 身
      ['cún', 'chún', ['initial']], // 存 HSK4
    ])('%s vs %s', (e, a, expected) => {
      expect(diffs(e, a)).toEqual(expected)
    })
  })
})
