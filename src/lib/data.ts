import { useEffect, useState } from 'react'
import type {
  CharInfo,
  CourseUnit,
  Dialogue,
  GrammarPoint,
  HskCharacters,
  PronunciationData,
  Story,
  Word,
  WritingData,
} from './types'

/** Advanced words only carry English glosses; used for lookup/segmentation. */
export type AdvancedWord = Pick<Word, 'id' | 'h' | 'p' | 'lvl' | 'en'>

interface DataMap {
  'hsk-core': Word[]
  'hsk-advanced': AdvancedWord[]
  characters: Record<string, CharInfo>
  course: { units: CourseUnit[] }
  grammar: GrammarPoint[]
  stories: Story[]
  dialogues: Dialogue[]
  writing: WritingData
  pronunciation: PronunciationData
  'hsk-characters': HskCharacters
}
export type DataName = keyof DataMap

const cache = new Map<DataName, Promise<unknown>>()
const resolved = new Map<DataName, unknown>()

export function loadData<K extends DataName>(name: K): Promise<DataMap[K]> {
  let p = cache.get(name)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}data/${name}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`No se pudo cargar ${name}.json (${r.status})`)
        return r.json()
      })
      .then((d) => {
        resolved.set(name, d)
        return d
      })
    p.catch(() => cache.delete(name))
    cache.set(name, p)
  }
  return p as Promise<DataMap[K]>
}

/** Returns the dataset once loaded (undefined while loading). Throws load errors to the nearest boundary. */
export function useData<K extends DataName>(name: K): DataMap[K] | undefined {
  const [data, setData] = useState<DataMap[K] | undefined>(() => resolved.get(name) as DataMap[K] | undefined)
  const [error, setError] = useState<Error | null>(null)
  useEffect(() => {
    if (data) return
    let alive = true
    loadData(name).then(
      (d) => alive && setData(d),
      (e) => alive && setError(e),
    )
    return () => {
      alive = false
    }
  }, [name, data])
  if (error) throw error
  return data
}

// ---------------------------------------------------------------------------
// Derived indexes (memoised per dataset object)
// ---------------------------------------------------------------------------

const wordIndexCache = new WeakMap<Word[], { byId: Map<string, Word>; bySeq: Map<number, Word>; byHanzi: Map<string, Word> }>()

export function wordIndex(words: Word[]) {
  let idx = wordIndexCache.get(words)
  if (!idx) {
    idx = { byId: new Map(), bySeq: new Map(), byHanzi: new Map() }
    for (const w of words) {
      idx.byId.set(w.id, w)
      idx.bySeq.set(w.seq, w)
      if (!idx.byHanzi.has(w.h)) idx.byHanzi.set(w.h, w)
    }
    wordIndexCache.set(words, idx)
  }
  return idx
}

export const LEVELS = ['1', '2', '3', '4'] as const

/** Unit number for each HSK 4 word seq. */
const unitOfCache = new WeakMap<CourseUnit[], Map<number, number>>()
export function unitOfWord(units: CourseUnit[]) {
  let m = unitOfCache.get(units)
  if (!m) {
    m = new Map()
    for (const u of units) for (const s of u.words) if (!m.has(s)) m.set(s, u.unit)
    unitOfCache.set(units, m)
  }
  return m
}
