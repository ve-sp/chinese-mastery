import { segment, toPinyin } from './segment'

it('segments greedily with a dictionary', () => {
  const dict = new Set(['今天', '天气', '很好', '我们'])
  const s = segment('今天天气很好！', (w) => dict.has(w))
  expect(s.map((x) => x.text)).toEqual(['今天', '天气', '很好', '！'])
  expect(s[3].han).toBe(false)
})
it('produces tone-marked pinyin', () => {
  expect(toPinyin('你好')).toBe('nǐ hǎo')
})
