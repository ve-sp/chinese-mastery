/** Answer checking helpers for free-text exercises (Spanish meanings and Chinese sentences). */

/** Lowercase, strip accents and punctuation, collapse spaces. */
export function normalizeEs(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[¡!¿?.,;:«»"'“”…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const STOP = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'a', 'al', 'se', 'algo', 'alguien', 'que', 'en', 'y', 'o', 'para', 'por', 'con'])

function contentWords(s: string): string[] {
  return normalizeEs(s)
    .split(' ')
    .filter((w) => w && !STOP.has(w))
}

/** Split a Spanish gloss like "amar; querer" into accepted meanings. */
export function meaningsOf(es: string, esAlt: string[] = []): string[] {
  return [...es.split(/[;,/]/), ...esAlt].map((m) => m.trim()).filter(Boolean)
}

/**
 * Lenient check of a typed Spanish meaning against accepted meanings.
 * Correct when the normalised answer equals a meaning, or all its content
 * words appear in it (and vice versa for short meanings), or it differs by a
 * small typo.
 */
export function checkMeaning(answer: string, accepted: string[]): boolean {
  const a = normalizeEs(answer)
  if (!a) return false
  for (const m of accepted) {
    const n = normalizeEs(m)
    if (!n) continue
    if (a === n) return true
    // verbs: "ir" vs "ir a"; allow missing articles
    const aw = contentWords(a)
    const nw = contentWords(n)
    if (aw.length && nw.length && nw.every((w) => aw.some((x) => close(x, w))) ) return true
    if (aw.length && nw.length && aw.length <= nw.length && aw.every((w) => nw.some((x) => close(x, w))) && aw.length >= Math.ceil(nw.length / 2)) return true
  }
  return false
}

/** Words equal, or equal modulo a 1-letter typo / plural / gender for longer words. */
function close(a: string, b: string): boolean {
  if (a === b) return true
  if (a.length >= 4 && b.length >= 4) {
    const stem = (w: string) => w.replace(/(es|s|a|o)$/, '')
    if (stem(a) === stem(b)) return true
    return levenshtein(a, b) <= 1
  }
  return false
}

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]
    dp[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j]
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return dp[b.length]
}

/** Remove punctuation and spaces from a Chinese sentence for comparison. */
export function normalizeZh(s: string): string {
  return s.replace(/[\s，。！？、；：,.!?;:"'“”‘’（）()《》…—\-·]/g, '').trim()
}

export function checkZh(answer: string, accepted: string[]): boolean {
  const a = normalizeZh(answer)
  return !!a && accepted.some((x) => normalizeZh(x) === a)
}

/** Which of the keywords appear in a free answer. */
export function keywordHits(text: string, keywords: string[]): { found: string[]; missing: string[] } {
  const found = keywords.filter((k) => text.includes(k))
  return { found, missing: keywords.filter((k) => !found.includes(k)) }
}

/** Count Chinese characters (Han script) in a text. */
export function countHanzi(text: string): number {
  return (text.match(/\p{Script=Han}/gu) ?? []).length
}

export function shuffle<T>(arr: readonly T[], seed?: number): T[] {
  const a = [...arr]
  let s = seed ?? Math.floor(Math.random() * 2 ** 31)
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
