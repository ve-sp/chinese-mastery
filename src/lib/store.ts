import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { cardKey, DIMS, newStoredCard, schedule, type Dim, type Grade, type StoredCard } from './srs'

export type Skill = 'vocab' | 'pinyin' | 'grammar' | 'reading' | 'listening' | 'writing'

export const SKILL_LABEL: Record<Skill, string> = {
  vocab: 'Vocabulario',
  pinyin: 'Pinyin',
  grammar: 'Gramática',
  reading: 'Lectura',
  listening: 'Comprensión auditiva',
  writing: 'Escritura',
}

export interface DayStats {
  /** One point per answered exercise. */
  xp: number
  seconds: number
  newWords: number
  reviews: number
  skills: Partial<Record<Skill, { c: number; t: number }>>
}

export interface Result {
  correct: number
  total: number
  date: string
}

export interface Settings {
  newPerDay: number
  reviewLimit: number
  /** Daily goal in exercises answered. */
  dailyGoal: number
  theme: 'system' | 'light' | 'dark'
  ttsRate: number
  voiceURI: string
  /** Include audio cards in reviews. */
  audioCards: boolean
}

export interface ProgressState {
  settings: Settings
  /** SRS cards keyed by `${wordId}|${dim}`. */
  cards: Record<string, StoredCard>
  /** wordId -> ISO date when the word was introduced. */
  learned: Record<string, string>
  days: Record<string, DayStats>
  grammar: Record<string, Result>
  reading: Record<string, Result>
  listening: Record<string, Result>
  writing: Record<string, Result>
  /** Hanzi practised in the stroke-order quiz. */
  chars: Record<string, { practiced: number; mistakes: number; date: string }>
  /** Free-text drafts (compositions, unit writing tasks). */
  drafts: Record<string, string>
  /** Last place visited, for "Continuar". */
  lastPath: string

  introduceWord: (wordId: string) => void
  reviewCard: (wordId: string, dim: Dim, rating: Grade, correct: boolean) => void
  record: (skill: Skill, correct: number, total?: number) => void
  saveResult: (kind: 'grammar' | 'reading' | 'listening' | 'writing', id: string, correct: number, total: number) => void
  practiceChar: (ch: string, mistakes: number) => void
  addSeconds: (s: number) => void
  setDraft: (id: string, text: string) => void
  setSettings: (s: Partial<Settings>) => void
  setLastPath: (p: string) => void
  importState: (data: unknown) => void
  reset: () => void
}

export function dayKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const emptyDay = (): DayStats => ({ xp: 0, seconds: 0, newWords: 0, reviews: 0, skills: {} })

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 10,
  reviewLimit: 150,
  dailyGoal: 40,
  theme: 'system',
  ttsRate: 0.85,
  voiceURI: '',
  audioCards: true,
}

const initial = {
  settings: DEFAULT_SETTINGS,
  cards: {},
  learned: {},
  days: {},
  grammar: {},
  reading: {},
  listening: {},
  writing: {},
  chars: {},
  drafts: {},
  lastPath: '',
}

function bumpDay(days: Record<string, DayStats>, fn: (d: DayStats) => DayStats) {
  const k = dayKey()
  return { ...days, [k]: fn(days[k] ?? emptyDay()) }
}

function addSkill(d: DayStats, skill: Skill, c: number, t: number): DayStats {
  const prev = d.skills[skill] ?? { c: 0, t: 0 }
  return { ...d, xp: d.xp + t, skills: { ...d.skills, [skill]: { c: prev.c + c, t: prev.t + t } } }
}

const DATA_KEYS = Object.keys(initial) as (keyof typeof initial)[]

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      ...initial,

      introduceWord: (wordId) =>
        set((s) => {
          if (s.learned[wordId]) return s
          const now = new Date()
          const cards = { ...s.cards }
          for (const dim of DIMS) cards[cardKey(wordId, dim)] = newStoredCard(now)
          return {
            learned: { ...s.learned, [wordId]: now.toISOString() },
            cards,
            days: bumpDay(s.days, (d) => ({ ...d, newWords: d.newWords + 1 })),
          }
        }),

      reviewCard: (wordId, dim, rating, correct) =>
        set((s) => {
          const key = cardKey(wordId, dim)
          const card = s.cards[key] ?? newStoredCard()
          const skill: Skill = dim === 'pinyin' ? 'pinyin' : dim === 'audio' ? 'listening' : dim === 'writing' ? 'writing' : 'vocab'
          return {
            cards: { ...s.cards, [key]: schedule(card, rating) },
            days: bumpDay(s.days, (d) => addSkill({ ...d, reviews: d.reviews + 1 }, skill, correct ? 1 : 0, 1)),
          }
        }),

      record: (skill, correct, total = 1) => set((s) => ({ days: bumpDay(s.days, (d) => addSkill(d, skill, correct, total)) })),

      saveResult: (kind, id, correct, total) =>
        set((s) => {
          const prev = s[kind][id]
          // keep the best score, but always refresh the date
          const best = !prev || correct / total >= prev.correct / prev.total ? { correct, total } : prev
          return { [kind]: { ...s[kind], [id]: { ...best, date: new Date().toISOString() } } } as Partial<ProgressState>
        }),

      practiceChar: (ch, mistakes) =>
        set((s) => {
          const prev = s.chars[ch] ?? { practiced: 0, mistakes: 0, date: '' }
          return {
            chars: { ...s.chars, [ch]: { practiced: prev.practiced + 1, mistakes: prev.mistakes + mistakes, date: new Date().toISOString() } },
            days: bumpDay(s.days, (d) => addSkill(d, 'writing', mistakes <= 2 ? 1 : 0, 1)),
          }
        }),

      addSeconds: (sec) => set((s) => ({ days: bumpDay(s.days, (d) => ({ ...d, seconds: d.seconds + sec })) })),
      setDraft: (id, text) => set((s) => ({ drafts: { ...s.drafts, [id]: text } })),
      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      setLastPath: (p) => set({ lastPath: p }),

      importState: (data) => {
        if (!data || typeof data !== 'object') throw new Error('Archivo no válido')
        const d = data as Record<string, unknown>
        const patch: Record<string, unknown> = {}
        for (const k of DATA_KEYS) if (k in d) patch[k] = d[k]
        if (!('cards' in patch) || !('learned' in patch)) throw new Error('El archivo no parece una copia de Chinese Mastery')
        patch.settings = { ...DEFAULT_SETTINGS, ...(patch.settings as object) }
        set(patch as Partial<ProgressState>)
      },
      reset: () => set({ ...initial }),
    }),
    {
      name: 'cm-progress',
      version: 1,
      partialize: (s) => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as typeof initial,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<typeof initial>
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } }
      },
    },
  ),
)

/** Export data for backup. */
export function exportState(): string {
  const s = useProgress.getState()
  return JSON.stringify(Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])), null, 2)
}

// ---------------------------------------------------------------------------
// Selectors / derived stats
// ---------------------------------------------------------------------------

export function dueCardKeys(cards: Record<string, StoredCard>, now = new Date(), includeAudio = true): string[] {
  const t = now.getTime()
  return Object.entries(cards)
    .filter(([k, c]) => new Date(c.due).getTime() <= t && (includeAudio || !k.endsWith('|audio')))
    .sort(([, a], [, b]) => {
      // most overdue first, then hardest
      const da = new Date(a.due).getTime()
      const db = new Date(b.due).getTime()
      if (Math.abs(da - db) > 3600_000) return da - db
      return b.difficulty - a.difficulty
    })
    .map(([k]) => k)
}

export function streak(days: Record<string, DayStats>): number {
  let n = 0
  const d = new Date()
  // today counts if active; otherwise start from yesterday
  if (!(days[dayKey(d)]?.xp > 0)) d.setDate(d.getDate() - 1)
  while (days[dayKey(d)]?.xp > 0) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export function lastNDays(n: number): string[] {
  const out: string[] = []
  const d = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d)
    x.setDate(d.getDate() - i)
    out.push(dayKey(x))
  }
  return out
}
