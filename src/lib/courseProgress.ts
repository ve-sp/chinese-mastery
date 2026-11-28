import { wordIndex } from './data'
import type { ProgressState } from './store'
import type { CourseUnit, Dialogue, Story, Word } from './types'

export interface UnitProgress {
  words: { done: number; total: number }
  grammar: { done: number; total: number }
  reading: { done: number; total: number }
  listening: { done: number; total: number }
  writing: { done: number; total: number }
  /** Completed items / all items, 0–1. */
  ratio: number
}

type P = Pick<ProgressState, 'learned' | 'grammar' | 'reading' | 'listening' | 'writing'>

/** Honest unit progress computed only from saved learning records. */
export function unitProgress(unit: CourseUnit, words: Word[], stories: Story[], dialogues: Dialogue[], p: P): UnitProgress {
  const idx = wordIndex(words)
  const wordIds = unit.words.map((s) => idx.bySeq.get(s)?.id).filter(Boolean) as string[]
  const unitStories = stories.filter((s) => s.level === '4' && s.unit === unit.unit)
  const unitDialogues = dialogues.filter((d) => d.unit === unit.unit)
  const r = {
    words: { done: wordIds.filter((id) => p.learned[id]).length, total: wordIds.length },
    grammar: { done: unit.grammar.filter((g) => p.grammar[g]).length, total: unit.grammar.length },
    reading: { done: unitStories.filter((s) => p.reading[s.id]).length, total: unitStories.length },
    listening: { done: unitDialogues.filter((d) => p.listening[d.id]).length, total: unitDialogues.length },
    writing: { done: p.writing[`unit-${unit.unit}`] ? 1 : 0, total: 1 },
  }
  const parts = [r.words, r.grammar, r.reading, r.listening, r.writing]
  const done = parts.reduce((a, x) => a + x.done, 0)
  const total = parts.reduce((a, x) => a + x.total, 0)
  return { ...r, ratio: total ? done / total : 0 }
}
