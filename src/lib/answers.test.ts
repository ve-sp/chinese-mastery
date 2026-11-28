import { checkMeaning, checkZh, countHanzi, keywordHits, meaningsOf, normalizeZh } from './answers'

describe('checkMeaning', () => {
  const acc = meaningsOf('amar; querer', ['gustar mucho'])
  it('accepts exact meanings ignoring case/accents', () => {
    expect(checkMeaning('Amar', acc)).toBe(true)
    expect(checkMeaning('querer', acc)).toBe(true)
    expect(checkMeaning('gustar mucho', acc)).toBe(true)
  })
  it('accepts small typos and articles', () => {
    expect(checkMeaning('qerer', acc)).toBe(true)
    expect(checkMeaning('compasion', meaningsOf('compasión; bondad'))).toBe(true)
    expect(checkMeaning('el amor', meaningsOf('amor (romántico)'))).toBe(true)
  })
  it('rejects wrong or empty answers', () => {
    expect(checkMeaning('odiar', acc)).toBe(false)
    expect(checkMeaning('', acc)).toBe(false)
    expect(checkMeaning('casa', meaningsOf('coche'))).toBe(false)
  })
})

describe('Chinese answers', () => {
  it('ignores punctuation and spaces', () => {
    expect(normalizeZh('我不敢 去。')).toBe('我不敢去')
    expect(checkZh('他没敢问老师', ['他没敢问老师。'])).toBe(true)
    expect(checkZh('他敢问老师', ['他没敢问老师。'])).toBe(false)
  })
  it('counts hanzi and keywords', () => {
    expect(countHanzi('我是 Vera，你好！')).toBe(4)
    expect(keywordHits('他的性格很好', ['性格', '优点'])).toEqual({ found: ['性格'], missing: ['优点'] })
  })
})
