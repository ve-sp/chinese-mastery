import { describe, it, expect } from 'vitest'
import { checkPinyinAnswer, type PinyinFeedback, type PinyinFeedbackStatus } from './pinyin-feedback'

const status = (expected: string, answer: string, opts?: Parameters<typeof checkPinyinAnswer>[2]) =>
  checkPinyinAnswer(expected, answer, opts).status

/** Shape invariants every result must satisfy. */
function expectConsistent(r: PinyinFeedback) {
  expect(r.isCorrect).toBe(r.status === 'correct')
  expect(r.title.length).toBeGreaterThan(0)
  expect(r.message.length).toBeGreaterThan(0)
  if (r.status === 'invalid-input') expect(r.invalidInput.length).toBeGreaterThan(0)
  else expect(r.invalidInput).toEqual([])
  if (r.status.startsWith('incorrect-') || r.status === 'multiple-errors') {
    expect(r.errors.length).toBeGreaterThan(0)
  }
  if (r.status === 'correct') expect(r.errors).toEqual([])
  // errors are listed in syllable order and agree with the per-syllable summaries
  expect(r.errors.map((e) => [e.syllableIndex, e.kind])).toEqual(
    r.syllables.flatMap((s) => s.errors.map((k) => [s.index, k])),
  )
  for (const e of r.errors) expect(e.explanation.length).toBeGreaterThan(0)
}

describe('checkPinyinAnswer', () => {
  describe('result structure', () => {
    it('returns every field for a single-syllable error', () => {
      const r = checkPinyinAnswer('zhōng', 'zōng') // 中
      expect(r).toMatchObject({
        status: 'incorrect-initial',
        isCorrect: false,
        title: 'Inicial incorrecta',
        expected: 'zhōng',
        answer: 'zōng',
        invalidInput: [],
        syllableCount: { expected: 1, actual: 1 },
        tonesChecked: true,
        notes: [],
      })
      expect(r.errors).toEqual([
        {
          kind: 'initial',
          syllableIndex: 0,
          explanation:
            'La consonante inicial es «zh», no «z»: se escribe «zhōng». zh, ch y sh se pronuncian con la punta de la lengua curvada hacia atrás; z, c y s, con la lengua detrás de los dientes.',
        },
      ])
      expect(r.message).toBe(r.errors[0].explanation)
      expect(r.syllables).toHaveLength(1)
      expect(r.syllables[0]).toMatchObject({ index: 0, expected: 'zhōng', actual: 'zōng', errors: ['initial'] })
      expect(r.syllables[0].comparison.initial).toEqual({ expected: 'zh', actual: 'z', matches: false })
    })

    it('keeps the learner answer unchanged', () => {
      expect(checkPinyinAnswer('nǐ hǎo', '  NI3   hao3! ').answer).toBe('  NI3   hao3! ')
    })

    it.each<[string, string, PinyinFeedbackStatus]>([
      ['mā', 'mā', 'correct'],
      ['mā', 'pā', 'incorrect-initial'],
      ['mā', 'mō', 'incorrect-final'],
      ['mā', 'má', 'incorrect-tone'],
      ['huār', 'huā', 'incorrect-erhua'],
      ['mā', 'pá', 'multiple-errors'],
      ['nǐ hǎo', 'nǐ', 'wrong-syllable-count'],
      ['mā', 'xx', 'invalid-input'],
      ['mā', '', 'missing-answer'],
    ])('%s vs %j → %s, with a consistent shape', (e, a, s) => {
      const r = checkPinyinAnswer(e, a)
      expect(r.status).toBe(s)
      expectConsistent(r)
    })

    it('uses Spanish titles for every status', () => {
      const titles = {
        correct: checkPinyinAnswer('mā', 'mā').title,
        initial: checkPinyinAnswer('mā', 'pā').title,
        final: checkPinyinAnswer('mā', 'mō').title,
        tone: checkPinyinAnswer('mā', 'má').title,
        erhua: checkPinyinAnswer('huār', 'huā').title,
        multiple: checkPinyinAnswer('mā', 'pá').title,
        count: checkPinyinAnswer('nǐ hǎo', 'nǐ').title,
        invalid: checkPinyinAnswer('mā', 'xx').title,
        missing: checkPinyinAnswer('mā', '').title,
      }
      expect(titles).toEqual({
        correct: '¡Correcto!',
        initial: 'Inicial incorrecta',
        final: 'Final incorrecta',
        tone: 'Tono incorrecto',
        erhua: 'Erhua incorrecto',
        multiple: 'Varios errores',
        count: 'Número de sílabas incorrecto',
        invalid: 'Pinyin no válido',
        missing: 'Falta la respuesta',
      })
    })

    it('does not depend on any UI (plain serializable data)', () => {
      const r = checkPinyinAnswer('nǐ hǎo', 'ní hǎo')
      expect(JSON.parse(JSON.stringify(r))).toEqual(r)
    })
  })

  describe('correct answers', () => {
    it.each([
      ['nǐ hǎo', 'nǐ hǎo'], // 你好 HSK1
      ['nǐ hǎo', 'ni3 hao3'],
      ['nǐ hǎo', 'ni3hao3'],
      ['nǐ hǎo', 'nǐhǎo'],
      ['nǐ hǎo', 'NǏ HǍO'],
      ['nǐ hǎo', '  nǐ   hǎo! '],
      ['xièxie', 'xie4xie5'], // 谢谢 HSK1
      ['xièxie', 'xie4xie0'],
      ['xièxie', 'xièxie'],
      ['lǜsè', 'lv4se4'], // 绿色 HSK3
      ['lǜsè', 'lu:4 se4'],
      ["Xī'ān", "xi1'an1"],
      ['yìdiǎnr', 'yi4dian3r'], // 一点儿 HSK1
      ['yìdiǎnr', 'yi4dianr3'],
      ['péngyou', 'peng2you5'], // 朋友 HSK1
      ['Zhōngguó', 'zhong1guo2'], // 中国 HSK1
    ])('%s ← %s', (e, a) => {
      const r = checkPinyinAnswer(e, a)
      expect(r.status).toBe('correct')
      expect(r.isCorrect).toBe(true)
      expect(r.message).toBe('¡Muy bien! Tu respuesta es correcta.')
      expect(r.tonesChecked).toBe(true)
      expect(r.notes).toEqual([])
    })
  })

  describe('incorrect initial', () => {
    it('explains a wrong initial and shows the correct spelling', () => {
      const r = checkPinyinAnswer('shì', 'sì') // 是 HSK1
      expect(r.status).toBe('incorrect-initial')
      expect(r.message).toContain('La consonante inicial es «sh», no «s»: se escribe «shì».')
      expect(r.message).toContain('lengua curvada hacia atrás')
    })

    it('explains aspiration pairs, naming the aspirated initial', () => {
      expect(checkPinyinAnswer('kāi', 'gāi').message).toContain('«k» se pronuncia con un soplo de aire (aspirada); «g», sin él.') // 开
      expect(checkPinyinAnswer('bà', 'pà').message).toContain('«p» se pronuncia con un soplo de aire (aspirada); «b», sin él.') // 爸
      expect(checkPinyinAnswer('duō', 'tuō').message).toContain('«t» se pronuncia con un soplo de aire')
    })

    it('explains j/q/x vs zh/ch/sh', () => {
      expect(checkPinyinAnswer('qī', 'chī').message).toContain('j, q y x solo van delante de i o ü') // 七
    })

    it('explains n/l, r/l and f/h', () => {
      expect(checkPinyinAnswer('nǐ', 'lǐ').message).toContain('Con «n» el aire sale por la nariz') // 你
      expect(checkPinyinAnswer('rè', 'lè').message).toContain('no es una «l»') // 热
      expect(checkPinyinAnswer('fēi', 'hēi').message).toContain('como una «j» española suave') // 飞
    })

    it('gives no extra hint for unrelated initials', () => {
      expect(checkPinyinAnswer('mā', 'tā').message).toBe('La consonante inicial es «m», no «t»: se escribe «mā».')
    })

    it('explains a missing or extra initial', () => {
      expect(checkPinyinAnswer('hǎo', 'ǎo').message).toBe('Falta la consonante inicial «h»: se escribe «hǎo».') // 好
      expect(checkPinyinAnswer('ài', 'hài').message).toBe('«ài» no lleva consonante inicial; sobra «h».') // 爱
    })
  })

  describe('incorrect final', () => {
    it('explains -n vs -ng', () => {
      const r = checkPinyinAnswer('xīng', 'xīn') // 星 HSK1
      expect(r.status).toBe('incorrect-final')
      expect(r.message).toContain('se escribe «xīng», no «xīn»')
      expect(r.message).toContain('«-ng», más atrás')
      expect(checkPinyinAnswer('fàn', 'fàng').message).toContain('«-n» se pronuncia con la lengua delante') // 饭
    })

    it('explains ü vs u after n and l', () => {
      const r = checkPinyinAnswer('lǜ', 'lu4') // 绿 HSK3
      expect(r.status).toBe('incorrect-final')
      expect(r.message).toContain('se escribe «lǜ», no «lù»')
      expect(r.message).toContain('Después de n y l hay que distinguir u y ü')
      expect(checkPinyinAnswer('nǚ', 'nǔ').message).toContain('escribe ü (o v, o u:)') // 女
    })

    it('explains other finals without a hint', () => {
      expect(checkPinyinAnswer('duō', 'dōu').message).toBe(
        'Revisa la final (la parte de la sílaba después de la inicial): se escribe «duō», no «dōu».',
      ) // 多 / 都
    })

    it('accepts contracted finals as written in standard pinyin', () => {
      expect(status('liù', 'liu4')).toBe('correct') // 六
      expect(status('guì', 'gui4')).toBe('correct') // 贵
      expect(status('chūn', 'chun1')).toBe('correct') // 春
      expect(status('liú', 'lóu')).toBe('incorrect-final')
    })
  })

  describe('incorrect tone', () => {
    it('names both tones in Spanish', () => {
      const r = checkPinyinAnswer('mǎi', 'mài') // 买 / 卖 HSK1
      expect(r.status).toBe('incorrect-tone')
      expect(r.message).toBe('«mǎi» lleva tercer tono (bajo, ǎ), pero escribiste cuarto tono.')
    })

    it.each([
      ['mā', 'má', 'primer tono (alto y sostenido, ā)', 'segundo tono'],
      ['má', 'mǎ', 'segundo tono (ascendente, á)', 'tercer tono'],
      ['mǎ', 'mà', 'tercer tono (bajo, ǎ)', 'cuarto tono'],
      ['mà', 'mā', 'cuarto tono (descendente, à)', 'primer tono'],
      ['ma5', 'ma1', 'tono neutro (corto y suave, sin marca)', 'primer tono'],
      ['mā', 'ma5', 'primer tono', 'tono neutro'],
    ])('%s vs %s', (e, a, expectedName, actualName) => {
      const msg = checkPinyinAnswer(e, a).message
      expect(msg).toContain(`lleva ${expectedName}`)
      expect(msg).toContain(`escribiste ${actualName}`)
    })

    it('shows the expected syllable with its tone mark even if given with numbers', () => {
      expect(checkPinyinAnswer('lv4', 'lü2').message).toContain('«lǜ» lleva cuarto tono')
    })

    it('summarizes tone errors in several syllables', () => {
      const r = checkPinyinAnswer('xuéshēng', 'xuésheng4') // 学生: second is shēng
      expect(r.status).toBe('incorrect-tone')
      const r2 = checkPinyinAnswer('Zhōngguó', 'zhòngguǒ')
      expect(r2.status).toBe('incorrect-tone')
      expect(r2.message).toBe('Revisa el tono de 2 sílabas.')
      expect(r2.errors.map((e) => e.syllableIndex)).toEqual([0, 1])
    })
  })

  describe('neutral tone', () => {
    it('treats 0 and 5 as the same neutral tone', () => {
      expect(status('ma5', 'ma0')).toBe('correct')
      expect(status('xièxie', 'xie4xie0')).toBe('correct')
    })

    it('rejects a full tone on a neutral syllable', () => {
      const r = checkPinyinAnswer('péngyou', 'peng2you3') // 朋友
      expect(r.status).toBe('incorrect-tone')
      expect(r.message).toBe('«you» lleva tono neutro (corto y suave, sin marca), pero escribiste tercer tono.')
      expect(r.errors[0].syllableIndex).toBe(1)
    })

    it('rejects a neutral tone on a full-tone syllable', () => {
      expect(status('bàba', 'ba5ba5')).toBe('incorrect-tone') // 爸爸: first syllable is bà
    })
  })

  describe('unmarked tones', () => {
    describe("unmarkedTone: 'neutral' (default)", () => {
      it('does not silently accept a missing tone', () => {
        const r = checkPinyinAnswer('mǎi', 'mai')
        expect(r.status).toBe('incorrect-tone')
        expect(r.message).toBe('Falta el tono: «mǎi» lleva tercer tono (bajo, ǎ). Escribe «mǎi» o «mai3».')
        expect(r.tonesChecked).toBe(true)
        expect(checkPinyinAnswer('mǎi', 'mai', { unmarkedTone: 'neutral' })).toEqual(r)
      })

      it('accepts an unmarked syllable where a neutral tone is expected', () => {
        expect(status('xièxie', 'xie4xie')).toBe('correct')
        expect(status('péngyou', 'péngyou')).toBe('correct')
      })

      it('reports every syllable with a missing tone', () => {
        const r = checkPinyinAnswer('nǐ hǎo', 'ni hao')
        expect(r.status).toBe('incorrect-tone')
        expect(r.errors.map((e) => e.explanation)).toEqual([
          'Falta el tono: «nǐ» lleva tercer tono (bajo, ǎ). Escribe «nǐ» o «ni3».',
          'Falta el tono: «hǎo» lleva tercer tono (bajo, ǎ). Escribe «hǎo» o «hao3».',
        ])
      })

      it('formats missing-tone hints for ü and erhua', () => {
        expect(checkPinyinAnswer('lǜ', 'lv').message).toContain('Escribe «lǜ» o «lü4».')
        expect(checkPinyinAnswer('huār', 'huar').message).toContain('Escribe «huār» o «huar1».')
      })
    })

    describe("unmarkedTone: 'ignore'", () => {
      const opts = { unmarkedTone: 'ignore' as const }

      it('accepts an unmarked answer but says tones were not checked', () => {
        const r = checkPinyinAnswer('nǐ hǎo', 'ni hao', opts)
        expect(r.status).toBe('correct')
        expect(r.isCorrect).toBe(true)
        expect(r.tonesChecked).toBe(false)
        expect(r.message).toBe('Correcto, pero no se han comprobado los tonos.')
        expect(r.notes).toEqual(['No se han comprobado los tonos de las sílabas escritas sin tono.'])
      })

      it('flags partially checked tones', () => {
        const r = checkPinyinAnswer('nǐ hǎo', 'nǐ hao', opts)
        expect(r.status).toBe('correct')
        expect(r.tonesChecked).toBe(false)
        expect(r.syllables.map((s) => s.comparison.tone.compared)).toEqual([true, false])
      })

      it('still reports wrong tones that are written', () => {
        const r = checkPinyinAnswer('nǐ hǎo', 'ní hao', opts)
        expect(r.status).toBe('incorrect-tone')
        expect(r.errors).toHaveLength(1)
        expect(r.notes).toEqual(['No se han comprobado los tonos de las sílabas escritas sin tono.'])
      })

      it('still reports other errors', () => {
        expect(status('zhōng', 'zong', opts)).toBe('incorrect-initial')
        expect(status('huār', 'hua', opts)).toBe('incorrect-erhua')
      })

      it('has tonesChecked true when everything is marked', () => {
        const r = checkPinyinAnswer('mā', 'ma1', opts)
        expect(r.tonesChecked).toBe(true)
        expect(r.notes).toEqual([])
      })
    })
  })

  describe('ü and standard spelling', () => {
    it('accepts every ü spelling', () => {
      for (const a of ['lǜ', 'lv4', 'lu:4', 'lü4', 'LV4']) expect(status('lǜ', a), a).toBe('correct')
      expect(status('nǚ', 'nv3')).toBe('correct')
    })

    it('accepts ju/qu/xu/yu as written in standard pinyin', () => {
      expect(status('qù', 'qu4')).toBe('correct') // 去 HSK1
      expect(status('xuéxí', 'xue2xi2')).toBe('correct') // 学习 HSK1
      expect(status('yǔ', 'yu3')).toBe('correct') // 雨
    })

    it('explains that ü is written u after j, q, x and y', () => {
      for (const a of ['qü4', 'qv4', 'xüe2', 'jü2', 'yü3']) {
        const r = checkPinyinAnswer('qù', a)
        expect(r.status, a).toBe('invalid-input')
        expect(r.invalidInput[0].reason).toBe('unknown-syllable')
        expect(r.invalidInput[0].explanation, a).toContain('después de j, q, x e y, la ü se escribe u')
      }
    })
  })

  describe('erhua', () => {
    it('explains a missing erhua', () => {
      const r = checkPinyinAnswer('yìdiǎnr', 'yi4dian3') // 一点儿 HSK1
      expect(r.status).toBe('incorrect-erhua')
      expect(r.message).toBe('Falta la r final del erhua (儿): se escribe «diǎnr».')
      expect(r.errors[0].syllableIndex).toBe(1)
    })

    it('explains an extra erhua', () => {
      const r = checkPinyinAnswer('nǎ', 'nǎr') // 哪
      expect(r.status).toBe('incorrect-erhua')
      expect(r.message).toBe('Esta sílaba no lleva erhua (儿): se escribe «nǎ», sin la r final.')
    })

    it('accepts all erhua spellings', () => {
      for (const a of ['huār', 'huar1', 'hua1r', 'HUĀR']) expect(status('huār', a), a).toBe('correct')
      expect(status('zhèr', 'zher4')).toBe('correct') // 这儿
    })
  })

  describe('multiple errors', () => {
    it('reports different kinds in one syllable', () => {
      const r = checkPinyinAnswer('zhù', 'jù') // 住 HSK1
      expect(r.status).toBe('multiple-errors')
      expect(r.message).toBe('Hay varios errores. Revísalos uno a uno.')
      expect(r.errors.map((e) => e.kind)).toEqual(['initial', 'final'])
      expect(r.syllables[0].errors).toEqual(['initial', 'final'])
    })

    it('reports different kinds across syllables', () => {
      const r = checkPinyinAnswer('xuéshēng', 'xuéseng4') // 学生
      expect(r.status).toBe('multiple-errors')
      expect(r.errors.map((e) => [e.syllableIndex, e.kind])).toEqual([
        [1, 'initial'],
        [1, 'tone'],
      ])
      const r2 = checkPinyinAnswer('lǎoshī', 'nǎoshí') // 老师
      expect(r2.errors.map((e) => [e.syllableIndex, e.kind])).toEqual([
        [0, 'initial'],
        [1, 'tone'],
      ])
    })

    it('reports all four kinds', () => {
      const r = checkPinyinAnswer('huār', 'kuǒ')
      expect(r.errors.map((e) => e.kind)).toEqual(['initial', 'final', 'tone', 'erhua'])
      expect(r.status).toBe('multiple-errors')
    })

    it('uses one kind (not multiple-errors) when the same error repeats', () => {
      expect(status('Zhōngguó', 'zhòngguǒ')).toBe('incorrect-tone')
      expect(status('zhīshi', 'zīsi')).toBe('incorrect-initial') // 知识
    })
  })

  describe('wrong number of syllables', () => {
    it('reports the counts in Spanish', () => {
      const r = checkPinyinAnswer('nǐ hǎo', 'nǐ')
      expect(r.status).toBe('wrong-syllable-count')
      expect(r.message).toBe('La palabra tiene 2 sílabas, pero tu respuesta tiene 1.')
      expect(r.syllableCount).toEqual({ expected: 2, actual: 1 })
      expect(r.syllables).toEqual([])
      expect(r.errors).toEqual([])
    })

    it('uses the singular for one expected syllable', () => {
      expect(checkPinyinAnswer('hǎo', 'hǎo hǎo').message).toBe('La palabra tiene 1 sílaba, pero tu respuesta tiene 2.')
    })

    it("suggests an apostrophe when the letters match (Xi'an)", () => {
      const r = checkPinyinAnswer("Xī'ān", 'xian1')
      expect(r.status).toBe('wrong-syllable-count')
      expect(r.message).toContain("Usa el apóstrofo para separar las sílabas: «Xī'ān».")
      expect(checkPinyinAnswer('nǐ hǎo', 'nǐ').message).not.toContain('apóstrofo')
    })
  })

  describe('invalid input', () => {
    it('reports an invalid syllable with its position', () => {
      const r = checkPinyinAnswer('nǐ hǎo', 'nǐ xx')
      expect(r.status).toBe('invalid-input')
      expect(r.invalidInput).toEqual([
        {
          reason: 'unknown-syllable',
          text: 'xx',
          start: 3,
          end: 5,
          explanation: '«xx» no es una sílaba válida en pinyin.',
        },
      ])
      expect(r.message).toBe('«xx» no es una sílaba válida en pinyin.')
      expect(r.syllables).toEqual([])
    })

    it('summarizes several invalid parts', () => {
      const r = checkPinyinAnswer('nǐ hǎo', 'xx yy')
      expect(r.message).toBe('Tu respuesta tiene partes que no son pinyin válido.')
      expect(r.invalidInput.map((d) => [d.text, d.start, d.end])).toEqual([
        ['xx', 0, 2],
        ['yy', 3, 5],
      ])
    })

    it('recognizes Chinese characters', () => {
      const r = checkPinyinAnswer('nǐ hǎo', '你好')
      expect(r.invalidInput).toEqual([
        {
          reason: 'chinese-characters',
          text: '你好',
          start: 0,
          end: 2,
          explanation: 'Escribe la respuesta en pinyin, no en caracteres chinos.',
        },
      ])
    })

    it('recognizes invalid tone numbers', () => {
      for (const [a, text] of [['ma6', '6'], ['ma12', '12'], ['3ma', '3']]) {
        const r = checkPinyinAnswer('mā', a)
        expect(r.invalidInput, a).toMatchObject([{ reason: 'invalid-tone-number', text }])
        expect(r.invalidInput[0].explanation).toContain('no es un número de tono válido')
      }
    })

    it('recognizes a tone mark combined with a tone number', () => {
      const r = checkPinyinAnswer('mā', 'mā1')
      expect(r.invalidInput).toEqual([
        {
          reason: 'tone-mark-and-number',
          text: 'mā1',
          start: 0,
          end: 3,
          explanation: '«mā1» tiene a la vez marca de tono y número de tono. Usa solo uno de los dos.',
        },
      ])
    })

    it('rejects alternative readings in the answer', () => {
      const r = checkPinyinAnswer('hǎo', 'hǎo/hào')
      expect(r.invalidInput).toEqual([
        {
          reason: 'multiple-readings',
          text: '/',
          start: 3,
          end: 4,
          explanation: 'Escribe una sola pronunciación, sin «/».',
        },
      ])
    })

    it('rejects a missing apostrophe that makes the input invalid', () => {
      expect(status("kě'ài", 'keai')).toBe('invalid-input') // 可爱 HSK2
      expect(status("kě'ài", "ke3'ai4")).toBe('correct')
    })

    it('rejects plain non-pinyin words', () => {
      expect(status('nǐ hǎo', 'hello')).toBe('invalid-input')
    })
  })

  describe('missing answer', () => {
    it.each(['', ' ', '   \n', '...', '!?', "'"])('treats %j as missing', (a) => {
      const r = checkPinyinAnswer('nǐ hǎo', a)
      expect(r.status).toBe('missing-answer')
      expect(r.title).toBe('Falta la respuesta')
      expect(r.message).toBe('Escribe el pinyin de la palabra.')
      expect(r.syllableCount).toEqual({ expected: 2, actual: 0 })
      expect(r.tonesChecked).toBe(false)
    })
  })

  describe('tone sandhi is never applied', () => {
    it('expects 你好 as nǐ hǎo, not ní hǎo', () => {
      const r = checkPinyinAnswer('nǐ hǎo', 'ní hǎo')
      expect(r.status).toBe('incorrect-tone')
      expect(r.message).toBe('«nǐ» lleva tercer tono (bajo, ǎ), pero escribiste segundo tono.')
    })

    it('expects 不 as bù even before a fourth tone', () => {
      expect(status('bù shì', 'bú shì')).toBe('incorrect-tone') // 不是
      expect(status('bù shì', 'bu4 shi4')).toBe('correct')
    })

    it('expects 一 as yī in every context', () => {
      expect(status('yī gè', 'yí gè')).toBe('incorrect-tone') // 一个
      expect(status('yīqǐ', 'yìqǐ')).toBe('incorrect-tone') // 一起
    })

    it('compares third-tone sequences as written', () => {
      expect(status('kěyǐ', 'kéyǐ')).toBe('incorrect-tone') // 可以 HSK2
      expect(status('hěn hǎo', 'hén hǎo')).toBe('incorrect-tone') // 很好
      expect(status('kěyǐ', 'ke3yi3')).toBe('correct')
    })

    it('accepts sandhi-written forms only when the expected answer is written that way', () => {
      expect(status('yídìng', 'yi2ding4')).toBe('correct') // dictionary forms sometimes write 一定 as yídìng
    })
  })

  describe('alternative expected readings', () => {
    it('accepts any of the readings', () => {
      expect(status('hǎo/hào', 'hǎo')).toBe('correct') // 好
      expect(status('hǎo/hào', 'hao4')).toBe('correct')
      expect(checkPinyinAnswer('hǎo/hào', 'hao4').expected).toBe('hào')
    })

    it('gives feedback against the closest reading', () => {
      const r = checkPinyinAnswer('hǎo/hào', 'hou3')
      expect(r.status).toBe('incorrect-final')
      expect(r.expected).toBe('hǎo')
      const r2 = checkPinyinAnswer('dōu / dū', 'du2') // 都
      expect(r2.status).toBe('incorrect-tone')
      expect(r2.expected).toBe('dū')
    })

    it('prefers a reading with the right syllable count', () => {
      const r = checkPinyinAnswer('yīdìng/dìng', 'dǐng')
      expect(r.status).toBe('incorrect-tone')
      expect(r.expected).toBe('dìng')
    })
  })

  describe('invalid expected answer', () => {
    it.each(['', '   ', 'xx', 'nǐ3', 'hǎo/', '你好'])('throws for %j', (e) => {
      expect(() => checkPinyinAnswer(e, 'nǐ')).toThrow('Invalid expected pinyin')
    })
  })

  describe('HSK 1–4 vocabulary', () => {
    it.each<[string, string, PinyinFeedbackStatus]>([
      ['māma', 'ma1ma', 'correct'], // 妈妈 HSK1
      ['shuìjiào', 'shui4jiao4', 'correct'], // 睡觉 HSK1
      ['shuìjiào', 'shuijiao', 'incorrect-tone'],
      ['qǐng', 'qing3', 'correct'], // 请 HSK1
      ['qǐng', 'qin3', 'incorrect-final'],
      ['diànnǎo', 'dian4lao3', 'incorrect-initial'], // 电脑 HSK1
      ['chūzūchē', 'chu1zu1che1', 'correct'], // 出租车 HSK1
      ['chūzūchē', 'chu1zhu1che1', 'incorrect-initial'],
      ['yīnwèi', 'yin1wei4', 'correct'], // 因为 HSK2
      ['yīnwèi', 'ying1wei4', 'incorrect-final'],
      ['juéde', 'jue2de5', 'correct'], // 觉得 HSK2
      ['juéde', 'jüe2de5', 'invalid-input'],
      ['lǚyóu', 'lv3you2', 'correct'], // 旅游 HSK2
      ['lǚyóu', 'lu3you2', 'incorrect-final'],
      ['huánjìng', 'huan2jing4', 'correct'], // 环境 HSK3
      ['huánjìng', 'huang2jin4', 'incorrect-final'],
      ['kě’ài', 'ke3ai4', 'correct'], // 可爱 HSK3: ke3 + ai4 split by the tone number
      ['nǚ’ér', 'nü3er2', 'correct'], // 女儿 HSK1
      ['zhīdào', 'zhidao', 'incorrect-tone'], // 知道 HSK2
      ['cānjiā', 'can1jia1', 'correct'], // 参加 HSK3
      ['cānjiā', 'chan1jia1', 'incorrect-initial'],
      ['rènwéi', 'len4wei2', 'invalid-input'], // 认为 HSK3: "len" is not a syllable
      ['rènwéi', 'ren4wei4', 'incorrect-tone'],
      ['yǒuqù', 'you3qv4', 'invalid-input'], // 有趣 HSK4
      ['yǒuqù', 'you3qu4', 'correct'],
      ['xìngfú', 'xin4fu2', 'incorrect-final'], // 幸福 HSK4
      ['zhèr', 'zhe4', 'incorrect-erhua'], // 这儿 HSK1
      ['shìjiè', 'si4jie4', 'incorrect-initial'], // 世界 HSK3
      ['lìshǐ', 'li4si2', 'multiple-errors'], // 历史 HSK3
    ])('%s ← %s → %s', (e, a, s) => {
      const r = checkPinyinAnswer(e, a)
      expect(r.status).toBe(s)
      expectConsistent(r)
    })
  })
})
