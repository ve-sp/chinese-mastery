import { describe, it, expect } from 'vitest'
import {
  parsePinyin,
  type PinyinParseResult,
  type PinyinSyllableToken,
  type PinyinToken,
} from './pinyin-parser'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** All tokens of all readings, in order. */
const allTokens = (r: PinyinParseResult): PinyinToken[] => r.readings.flatMap((rd) => rd.tokens)

const syllablesOf = (r: PinyinParseResult): PinyinSyllableToken[] =>
  allTokens(r).filter((t): t is PinyinSyllableToken => t.type === 'syllable')

/** Compact view of one reading: syllables as "text=syllable+tone(+r)", others quoted. */
function describeReading(tokens: PinyinToken[]): string[] {
  return tokens.map((t) => {
    if (t.type === 'syllable') return `${t.text}=${t.syllable}${t.tone ?? ''}${t.erhua ? '+r' : ''}`
    if (t.type === 'invalid') return `!${t.text}`
    return JSON.stringify(t.text)
  })
}

/** Parse a single-reading input and return its compact description. */
function parse(input: string): string[] {
  const r = parsePinyin(input)
  expect(r.readings).toHaveLength(1)
  return describeReading(r.readings[0].tokens)
}

/** Toneless syllables of a single-reading input, in order. */
const bare = (input: string) => syllablesOf(parsePinyin(input)).map((t) => t.syllable)

/**
 * Every piece is accounted for: token texts join to each reading's text,
 * token offsets are contiguous and match the input, and readings joined
 * with "/" give back the original input exactly.
 */
function expectLossless(input: string) {
  const r = parsePinyin(input)
  for (const reading of r.readings) {
    expect(reading.tokens.map((t) => t.text).join('')).toBe(reading.text)
    expect(input.slice(reading.start, reading.end)).toBe(reading.text)
    let pos = reading.start
    for (const t of reading.tokens) {
      expect(t.start).toBe(pos)
      expect(input.slice(t.start, t.end)).toBe(t.text)
      pos = t.end
    }
    expect(pos).toBe(reading.end)
  }
  expect(r.readings.map((rd) => rd.tokens.map((t) => t.text).join('')).join('/')).toBe(input)
  for (const e of r.errors) expect(input.slice(e.start, e.end)).toBe(e.text)
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('parsePinyin', () => {
  describe('lossless reconstruction', () => {
    const inputs = [
      '',
      ' ',
      'ni3',
      'Nǐ hǎo!',
      '  Nǐ hǎo, shìjiè!  ',
      "Xī'ān",
      "Tiān'ānmén Guǎngchǎng",
      'ni3hao3',
      'yìdiǎnr',
      'hua1r',
      'lv4, nu:3',
      'hǎo / hào',
      'hǎo/hào/hāo',
      ' hao / ',
      '/',
      '//',
      'ni3 xx hao3',
      'ma12',
      '你好 ni3hao3',
      'nǐ3',
      '"Nǐ hǎo," tā shuō.\n\tZàijiàn…',
      'nǐ haǒ', // decomposed tone marks
      '𠀀ni3', // astral-plane character (surrogate pair)
    ]
    it.each(inputs)('reconstructs %j exactly', (input) => {
      expectLossless(input)
    })
  })

  describe('single syllables and multi-syllable words', () => {
    it('parses a single toneless syllable', () => {
      expect(parse('ma')).toEqual(['ma=ma'])
      expect(parse('zhuang')).toEqual(['zhuang=zhuang'])
      expect(parse('er')).toEqual(['er=er'])
      expect(parse('a')).toEqual(['a=a'])
    })

    it('returns the syllable with its offsets', () => {
      const r = parsePinyin('hǎo')
      expect(r.ok).toBe(true)
      expect(r.errors).toEqual([])
      expect(r.readings).toEqual([
        {
          text: 'hǎo',
          start: 0,
          end: 3,
          tokens: [
            { type: 'syllable', text: 'hǎo', syllable: 'hao', tone: 3, erhua: false, start: 0, end: 3 },
          ],
        },
      ])
    })

    it('splits multi-syllable words', () => {
      expect(parse('Běijīng')).toEqual(['Běi=bei3', 'jīng=jing1'])
      expect(parse('Zhōngguó')).toEqual(['Zhōng=zhong1', 'guó=guo2'])
      expect(parse('shénme')).toEqual(['shén=shen2', 'me=me'])
      expect(bare('zhongguoren')).toEqual(['zhong', 'guo', 'ren'])
      expect(bare('chuangzaoxing')).toEqual(['chuang', 'zao', 'xing'])
    })
  })

  describe('words separated by spaces', () => {
    it('keeps spaces as text tokens between syllables', () => {
      expect(parse('nǐ hǎo')).toEqual(['nǐ=ni3', '" "', 'hǎo=hao3'])
      expect(parse('wǒ  ài   nǐ')).toEqual(['wǒ=wo3', '"  "', 'ài=ai4', '"   "', 'nǐ=ni3'])
    })

    it('splits each space-separated word independently', () => {
      expect(bare('Zhōngguó rén')).toEqual(['zhong', 'guo', 'ren'])
      expect(bare('xi an')).toEqual(['xi', 'an'])
    })
  })

  describe('words without spaces and ambiguous boundaries', () => {
    it('splits concatenated syllables', () => {
      expect(bare('nihao')).toEqual(['ni', 'hao'])
      expect(bare('pinyin')).toEqual(['pin', 'yin'])
      expect(bare('xiexie')).toEqual(['xie', 'xie'])
      expect(bare('duibuqi')).toEqual(['dui', 'bu', 'qi'])
    })

    it('reads a/o/e-less ambiguous runs as one syllable when possible', () => {
      expect(bare('xian')).toEqual(['xian'])
      expect(bare('jian')).toEqual(['jian'])
      expect(bare('Xian')).toEqual(['xian'])
      expect(bare('xiang')).toEqual(['xiang'])
    })

    it('never starts a non-initial syllable with a, o or e (that needs an apostrophe)', () => {
      expect(bare('fangan')).toEqual(['fan', 'gan']) // not fang'an
      expect(bare('dangan')).toEqual(['dan', 'gan']) // not dang'an
      expect(bare('jinan')).toEqual(['ji', 'nan']) // not jin'an
      expect(bare('xinan')).toEqual(['xi', 'nan']) // not xin'an
    })

    it('resolves n/ng codas by the following letter', () => {
      expect(bare('Changan')).toEqual(['chan', 'gan'])
      expect(bare('xingan')).toEqual(['xin', 'gan'])
      expect(bare('yingai')).toEqual(['yin', 'gai'])
      expect(bare('mingtian')).toEqual(['ming', 'tian'])
      expect(bare('Shanghai')).toEqual(['shang', 'hai'])
    })

    it('uses tone marks to separate syllables', () => {
      expect(parse('nǐhǎo')).toEqual(['nǐ=ni3', 'hǎo=hao3'])
      expect(parse('fángàn')).toEqual(['fán=fan2', 'gàn=gan4'])
    })

    it('rejects a run that is only valid with a missing apostrophe', () => {
      const r = parsePinyin('keai')
      expect(r.ok).toBe(false)
      expect(r.errors).toEqual([
        { message: 'Invalid pinyin syllable "keai"', text: 'keai', start: 0, end: 4 },
      ])
    })

    it('rejects a single syllable carrying two tone marks', () => {
      expect(parsePinyin('mǎá').ok).toBe(false)
    })
  })

  describe('apostrophes', () => {
    it("separates Xi'an into two syllables", () => {
      expect(parse("Xi'an")).toEqual(['Xi=xi', `"'"`, 'an=an'])
      expect(parse("Xī'ān")).toEqual(['Xī=xi1', `"'"`, 'ān=an1'])
      expect(parse("Xi1'an1")).toEqual(['Xi1=xi1', `"'"`, 'an1=an1'])
    })

    it("parses Tian'anmen", () => {
      expect(parse("Tiān'ānmén")).toEqual(['Tiān=tian1', `"'"`, 'ān=an1', 'mén=men2'])
      expect(bare("Tian'anmen")).toEqual(['tian', 'an', 'men'])
    })

    it('makes the a/o/e-initial reading possible', () => {
      expect(bare("fang'an")).toEqual(['fang', 'an'])
      expect(bare("ke'ai")).toEqual(['ke', 'ai'])
      expect(bare("nü'er")).toEqual(['nü', 'er'])
      expect(bare("pi'ao")).toEqual(['pi', 'ao'])
    })

    it('accepts typographic apostrophes', () => {
      expect(parse('Xī’ān')).toEqual(['Xī=xi1', '"’"', 'ān=an1'])
      expect(parse('Xī‘ān')).toEqual(['Xī=xi1', '"‘"', 'ān=an1'])
    })

    it('tolerates apostrophes that are not between syllables', () => {
      expect(parse("'ni'")).toEqual([`"'"`, 'ni=ni', `"'"`])
      expect(parse("ni''hao")).toEqual(['ni=ni', `"''"`, 'hao=hao'])
    })
  })

  describe('tone marks and tone numbers', () => {
    it('reads all four tone marks', () => {
      expect(parse('mā má mǎ mà').filter((s) => s !== '" "')).toEqual([
        'mā=ma1',
        'má=ma2',
        'mǎ=ma3',
        'mà=ma4',
      ])
    })

    it('reads tone marks on every vowel, including ü', () => {
      expect(parse('ǎ ě ǒ').filter((s) => s !== '" "')).toEqual(['ǎ=a3', 'ě=e3', 'ǒ=o3'])
      expect(syllablesOf(parsePinyin('lǜ lǘ lǚ lǖ')).map((t) => t.tone)).toEqual([4, 2, 3, 1])
      expect(syllablesOf(parsePinyin('mǒu duì gǔ')).map((t) => t.tone)).toEqual([3, 4, 3])
    })

    it('reads decomposed (combining) tone marks', () => {
      expect(parse('nǐ')).toEqual(['nǐ=ni3'])
    })

    it('reads tone numbers 1–4', () => {
      expect(parse('ma1ma2ma3ma4')).toEqual(['ma1=ma1', 'ma2=ma2', 'ma3=ma3', 'ma4=ma4'])
      expect(parse('ni3 hao3')).toEqual(['ni3=ni3', '" "', 'hao3=hao3'])
    })

    it('applies a tone number only to the syllable directly before it', () => {
      expect(parse('nihao3')).toEqual(['ni=ni', 'hao3=hao3'])
      expect(parse('ni3hao')).toEqual(['ni3=ni3', 'hao=hao'])
    })

    it('includes the tone number in the syllable span', () => {
      const [ni, hao] = syllablesOf(parsePinyin('ni3hao3'))
      expect([ni.start, ni.end, hao.start, hao.end]).toEqual([0, 3, 3, 7])
    })
  })

  describe('neutral tones and unmarked syllables', () => {
    it('maps tone numbers 5 and 0 to neutral tone 5', () => {
      expect(parse('ma5')).toEqual(['ma5=ma5'])
      expect(parse('ma0')).toEqual(['ma0=ma5'])
      expect(parse('ma1ma5')).toEqual(['ma1=ma1', 'ma5=ma5'])
    })

    it('leaves unmarked syllables with tone null', () => {
      expect(syllablesOf(parsePinyin('ma'))[0].tone).toBeNull()
      expect(parse('māma')).toEqual(['mā=ma1', 'ma=ma'])
      expect(syllablesOf(parsePinyin('xièxie')).map((t) => t.tone)).toEqual([4, null])
    })
  })

  describe('erhua', () => {
    it('parses a tone-marked erhua syllable', () => {
      expect(parse('huār')).toEqual(['huār=hua1+r'])
      expect(parse('wánr')).toEqual(['wánr=wan2+r'])
    })

    it('parses toneless erhua', () => {
      expect(parse('huar')).toEqual(['huar=hua+r'])
      expect(parse('dianr')).toEqual(['dianr=dian+r'])
      expect(parse('nar')).toEqual(['nar=na+r'])
    })

    it('accepts the tone number before or after the r', () => {
      expect(parse('huar1')).toEqual(['huar1=hua1+r'])
      expect(parse('hua1r')).toEqual(['hua1r=hua1+r'])
      expect(parse('dian3r')).toEqual(['dian3r=dian3+r'])
    })

    it('handles erhua at the end of a word', () => {
      expect(parse('yìdiǎnr')).toEqual(['yì=yi4', 'diǎnr=dian3+r'])
      expect(parse('yi1dian3r')).toEqual(['yi1=yi1', 'dian3r=dian3+r'])
      expect(parse('yidianr3')).toEqual(['yi=yi', 'dianr3=dian3+r'])
    })

    it('handles erhua in the middle of a word', () => {
      expect(parse('huārpíng')).toEqual(['huār=hua1+r', 'píng=ping2'])
    })

    it('prefers a regular r-initial syllable over erhua', () => {
      expect(bare('wenrou')).toEqual(['wen', 'rou'])
      expect(bare('renren')).toEqual(['ren', 'ren'])
      expect(syllablesOf(parsePinyin('zhuanran')).map((t) => t.erhua)).toEqual([false, false])
    })

    it('treats er as a syllable, not erhua', () => {
      expect(parse('èr')).toEqual(['èr=er4'])
      expect(parse('érzi')).toEqual(['ér=er2', 'zi=zi'])
      expect(parse('erhua')).toEqual(['er=er', 'hua=hua'])
    })

    it('rejects invalid erhua', () => {
      expect(parsePinyin('err').ok).toBe(false) // er + r
      expect(parsePinyin('huarr').ok).toBe(false)
      expect(parsePinyin('hua r').ok).toBe(false) // detached r
      expect(parsePinyin('hua1r2').ok).toBe(false) // stray digit after r
      expect(parsePinyin('xxr').ok).toBe(false)
    })
  })

  describe('alternative readings', () => {
    it('splits readings on /', () => {
      const r = parsePinyin('hǎo/hào')
      expect(r.ok).toBe(true)
      expect(r.readings.map((rd) => describeReading(rd.tokens))).toEqual([['hǎo=hao3'], ['hào=hao4']])
      expect(r.readings.map((rd) => [rd.text, rd.start, rd.end])).toEqual([
        ['hǎo', 0, 3],
        ['hào', 4, 7],
      ])
    })

    it('supports more than two readings', () => {
      const r = parsePinyin('de/dí/dì')
      expect(r.readings.map((rd) => rd.tokens.map((t) => t.text))).toEqual([['de'], ['dí'], ['dì']])
    })

    it('keeps whitespace around / as text in the readings', () => {
      const r = parsePinyin('hǎo / hào')
      expect(r.ok).toBe(true)
      expect(r.readings.map((rd) => describeReading(rd.tokens))).toEqual([
        ['hǎo=hao3', '" "'],
        ['" "', 'hào=hao4'],
      ])
      expect(syllablesOf(r).map((t) => [t.start, t.end])).toEqual([
        [0, 3],
        [6, 9],
      ])
    })

    it('supports multi-syllable readings', () => {
      const r = parsePinyin('yīdìng / yídìng')
      expect(r.readings.map((rd) => rd.tokens.filter((t) => t.type === 'syllable').map((t) => t.text))).toEqual([
        ['yī', 'dìng'],
        ['yí', 'dìng'],
      ])
    })

    it('reports errors with positions in the original input', () => {
      const r = parsePinyin('hǎo/xx')
      expect(r.ok).toBe(false)
      expect(r.errors).toEqual([
        { message: 'Invalid pinyin syllable "xx"', text: 'xx', start: 4, end: 6 },
      ])
    })
  })

  describe('punctuation, capitalization and whitespace', () => {
    it('preserves capitalization in the text but normalizes the syllable', () => {
      expect(parse('BĚIJĪNG')).toEqual(['BĚI=bei3', 'JĪNG=jing1'])
      expect(parse('NǏ Hǎo')).toEqual(['NǏ=ni3', '" "', 'Hǎo=hao3'])
      expect(parse('LV4 NU:3 LÜ')).toEqual(['LV4=lü4', '" "', 'NU:3=nü3', '" "', 'LÜ=lü'])
    })

    it('preserves punctuation as text tokens', () => {
      expect(parse('Nǐ hǎo!')).toEqual(['Nǐ=ni3', '" "', 'hǎo=hao3', '"!"'])
      expect(parse('nǐ, wǒ; tā.')).toEqual(['nǐ=ni3', '", "', 'wǒ=wo3', '"; "', 'tā=ta1', '"."'])
      expect(parse('«nǐ»—hǎo?')).toEqual(['"«"', 'nǐ=ni3', '"»—"', 'hǎo=hao3', '"?"'])
      expect(parse('yī-èr')).toEqual(['yī=yi1', '"-"', 'èr=er4'])
    })

    it('preserves leading, trailing and inner whitespace including tabs and newlines', () => {
      expect(parse('  nǐ\thǎo\n')).toEqual(['"  "', 'nǐ=ni3', '"\\t"', 'hǎo=hao3', '"\\n"'])
    })

    it('treats a colon as ü only directly after u', () => {
      expect(parse('nu:')).toEqual(['nu:=nü'])
      expect(parse('ni: hao')).toEqual(['ni=ni', '": "', 'hao=hao'])
    })

    it('normalizes u:, v and ü spellings to ü', () => {
      expect(bare('nü nu: nv NV lüe lu:e lve')).toEqual(['nü', 'nü', 'nü', 'nü', 'lüe', 'lüe', 'lüe'])
    })
  })

  describe('invalid syllables and error positions', () => {
    it('reports an invalid word with its exact span and keeps parsing', () => {
      const r = parsePinyin('ni3 xx hao3')
      expect(r.ok).toBe(false)
      expect(r.errors).toEqual([
        { message: 'Invalid pinyin syllable "xx"', text: 'xx', start: 4, end: 6 },
      ])
      expect(parse('ni3 xx hao3')).toEqual(['ni3=ni3', '" "', '!xx', '" "', 'hao3=hao3'])
    })

    it('reports every invalid word in order', () => {
      const r = parsePinyin('bv ma qq. jv')
      expect(r.errors.map((e) => [e.text, e.start, e.end])).toEqual([
        ['bv', 0, 2],
        ['qq', 6, 8],
        ['jv', 10, 12],
      ])
    })

    it('includes a trailing tone digit in the invalid span', () => {
      expect(parsePinyin('xx3').errors).toEqual([
        { message: 'Invalid pinyin syllable "xx3"', text: 'xx3', start: 0, end: 3 },
      ])
    })

    it('rejects standard-orthography violations', () => {
      for (const s of ['jv', 'jü', 'xüe', 'bü', 'zhiang', 'gi', 'fai']) {
        const r = parsePinyin(s)
        expect(r.errors, s).toEqual([
          { message: `Invalid pinyin syllable "${s}"`, text: s, start: 0, end: s.length },
        ])
      }
    })

    it('rejects Chinese characters and other non-pinyin letters', () => {
      expect(parsePinyin('你好').errors).toEqual([
        { message: 'Invalid pinyin syllable "你好"', text: '你好', start: 0, end: 2 },
      ])
      expect(parsePinyin('hello').ok).toBe(false)
    })

    it('reports UTF-16 offsets for astral-plane characters', () => {
      const r = parsePinyin('𠀀 ni3')
      expect(r.errors).toEqual([
        { message: 'Invalid pinyin syllable "𠀀"', text: '𠀀', start: 0, end: 2 },
      ])
      expect(syllablesOf(r)[0]).toMatchObject({ text: 'ni3', start: 3, end: 6 })
    })

    it('reports offsets in the original (decomposed) input', () => {
      const r = parsePinyin('nǐ xx')
      expect(r.errors).toEqual([
        { message: 'Invalid pinyin syllable "xx"', text: 'xx', start: 4, end: 6 },
      ])
    })

    it('rejects out-of-range and multi-digit tone numbers', () => {
      expect(parsePinyin('ma6').errors).toEqual([
        { message: 'Invalid tone number "6"', text: '6', start: 2, end: 3 },
      ])
      expect(parsePinyin('ma12').errors).toEqual([
        { message: 'Invalid tone number "12"', text: '12', start: 2, end: 4 },
      ])
      expect(parse('ma6')).toEqual(['ma=ma', '!6'])
    })

    it('rejects stray digits that do not follow a syllable', () => {
      expect(parsePinyin('3 ma').errors).toEqual([
        { message: 'Invalid tone number "3"', text: '3', start: 0, end: 1 },
      ])
      expect(parsePinyin('ma 3').errors.map((e) => [e.start, e.end])).toEqual([[3, 4]])
    })
  })

  describe('mixed tone marks and tone numbers', () => {
    it('accepts marks and numbers on different syllables', () => {
      expect(parse('nǐ hao3')).toEqual(['nǐ=ni3', '" "', 'hao3=hao3'])
      expect(parse('nǐhao3')).toEqual(['nǐ=ni3', 'hao3=hao3'])
      expect(parse('ni3hǎo')).toEqual(['ni3=ni3', 'hǎo=hao3'])
    })

    it('reports a syllable with both a tone mark and a tone number', () => {
      const r = parsePinyin('wǒ nǐ3')
      expect(r.ok).toBe(false)
      expect(r.errors).toEqual([
        {
          message: 'Syllable "nǐ3" has both a tone mark and a tone number',
          text: 'nǐ3',
          start: 3,
          end: 6,
        },
      ])
      // The syllable is still returned, keeping the tone from the mark.
      expect(syllablesOf(r)[1]).toMatchObject({ text: 'nǐ3', syllable: 'ni', tone: 3 })
    })

    it('reports the conflict even when the tones agree or differ', () => {
      expect(parsePinyin('hǎo4').ok).toBe(false)
      expect(parsePinyin('hǎo3').ok).toBe(false)
    })
  })

  describe('special syllables', () => {
    it('accepts m, n, ng, hm, hng and ê as whole words', () => {
      expect(bare('m n ng hm hng ê')).toEqual(['m', 'n', 'ng', 'hm', 'hng', 'ê'])
      expect(parsePinyin('m n ng hm hng ê').ok).toBe(true)
    })

    it('reads tones on special syllables', () => {
      expect(parse('ḿ')).toEqual(['ḿ=m2'])
      expect(parse('ń')).toEqual(['ń=n2'])
      expect(parse('ňg')).toEqual(['ňg=ng3'])
      expect(parse('ế')).toEqual(['ế=ê2'])
      expect(parse('ê4')).toEqual(['ê4=ê4'])
      expect(parse('hm5')).toEqual(['hm5=hm5'])
      expect(parse('Ê')).toEqual(['Ê=ê'])
    })

    it('does not use special syllables inside longer words', () => {
      expect(parsePinyin('mma').ok).toBe(false)
      expect(parsePinyin('nma').ok).toBe(false)
      expect(parsePinyin('hmhao').ok).toBe(false)
      expect(bare('m ma')).toEqual(['m', 'ma'])
    })
  })

  describe('empty input and empty alternatives', () => {
    it('returns one empty reading for empty input', () => {
      expect(parsePinyin('')).toEqual({
        ok: true,
        readings: [{ text: '', start: 0, end: 0, tokens: [] }],
        errors: [],
      })
    })

    it('returns whitespace-only input as a text token', () => {
      const r = parsePinyin('  ')
      expect(r.ok).toBe(true)
      expect(describeReading(r.readings[0].tokens)).toEqual(['"  "'])
    })

    it('reports an empty alternative with its position', () => {
      expect(parsePinyin('hao/').errors).toEqual([
        { message: 'Empty alternative reading', text: '', start: 4, end: 4 },
      ])
      expect(parsePinyin('/hao').errors).toEqual([
        { message: 'Empty alternative reading', text: '', start: 0, end: 0 },
      ])
      expect(parsePinyin('hao//hào').errors).toEqual([
        { message: 'Empty alternative reading', text: '', start: 4, end: 4 },
      ])
    })

    it('treats a whitespace- or punctuation-only alternative as empty', () => {
      expect(parsePinyin('hao / ').errors).toEqual([
        { message: 'Empty alternative reading', text: ' ', start: 5, end: 6 },
      ])
      expect(parsePinyin('hao/,').errors.map((e) => e.message)).toEqual(['Empty alternative reading'])
    })

    it('reports both sides of a lone /', () => {
      const r = parsePinyin('/')
      expect(r.readings).toHaveLength(2)
      expect(r.errors.map((e) => [e.start, e.end])).toEqual([
        [0, 0],
        [1, 1],
      ])
    })

    it('does not report an alternative that only has invalid text as empty', () => {
      expect(parsePinyin('hao/xx').errors.map((e) => e.message)).toEqual([
        'Invalid pinyin syllable "xx"',
      ])
    })
  })
})
