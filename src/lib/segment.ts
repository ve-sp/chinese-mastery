import { pinyin } from 'pinyin-pro'

export interface Segment {
  text: string
  /** True when the segment is Chinese (Han) text. */
  han: boolean
}

/** Greedy longest-match segmentation of Chinese text against a word set (max 4 chars). */
export function segment(text: string, has: (w: string) => boolean): Segment[] {
  const chars = [...text]
  const out: Segment[] = []
  let i = 0
  while (i < chars.length) {
    const c = chars[i]
    if (!/\p{Script=Han}/u.test(c)) {
      let j = i
      let s = ''
      while (j < chars.length && !/\p{Script=Han}/u.test(chars[j])) s += chars[j++]
      out.push({ text: s, han: false })
      i = j
      continue
    }
    let len = 1
    for (let l = Math.min(4, chars.length - i); l > 1; l--) {
      const w = chars.slice(i, i + l).join('')
      if (has(w)) {
        len = l
        break
      }
    }
    out.push({ text: chars.slice(i, i + len).join(''), han: true })
    i += len
  }
  return out
}

/** Tone-marked pinyin for a Chinese string (pinyin-pro; context-aware for common polyphones). */
export function toPinyin(text: string): string {
  return pinyin(text, { toneType: 'symbol', type: 'string' })
}
