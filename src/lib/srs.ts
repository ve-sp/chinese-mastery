import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs'

/** The four independent learning dimensions of every word. */
export const DIMS = ['meaning', 'pinyin', 'writing', 'audio'] as const
export type Dim = (typeof DIMS)[number]

export const DIM_LABEL: Record<Dim, string> = {
  meaning: 'Significado',
  pinyin: 'Pinyin',
  writing: 'Escritura',
  audio: 'Audio',
}

export { Rating, State }
export type { Grade }

/** FSRS card serialised for localStorage, plus simple accuracy counters. */
export interface StoredCard {
  due: string
  stability: number
  difficulty: number
  scheduled_days: number
  reps: number
  lapses: number
  learning_steps: number
  state: State
  last_review?: string
  /** Answers judged correct / total answers. */
  correct: number
  total: number
  /** Consecutive correct answers. */
  streak: number
}

const scheduler = fsrs({ enable_fuzz: true })

export function newStoredCard(now = new Date()): StoredCard {
  return { ...serialize(createEmptyCard(now)), correct: 0, total: 0, streak: 0 }
}

function serialize(c: Card) {
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    reps: c.reps,
    lapses: c.lapses,
    learning_steps: c.learning_steps,
    state: c.state,
    last_review: c.last_review ? c.last_review.toISOString() : undefined,
  }
}

function deserialize(s: StoredCard): Card {
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    scheduled_days: s.scheduled_days,
    reps: s.reps,
    lapses: s.lapses,
    learning_steps: s.learning_steps,
    state: s.state,
    last_review: s.last_review ? new Date(s.last_review) : undefined,
    elapsed_days: 0,
  } as Card
}

export function schedule(card: StoredCard, rating: Grade, now = new Date()): StoredCard {
  const { card: next } = scheduler.next(deserialize(card), now, rating)
  const ok = rating !== Rating.Again
  return {
    ...serialize(next),
    correct: card.correct + (ok ? 1 : 0),
    total: card.total + 1,
    streak: ok ? card.streak + 1 : 0,
  }
}

/** Interval preview text for each rating, e.g. "10 min", "3 d". */
export function previewIntervals(card: StoredCard, now = new Date()): Record<Grade, string> {
  const rec = scheduler.repeat(deserialize(card), now)
  const out = {} as Record<Grade, string>
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]) {
    out[g] = formatInterval(rec[g].card.due.getTime() - now.getTime())
  }
  return out
}

export function formatInterval(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000))
  if (min < 60) return `${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h`
  const d = Math.round(h / 24)
  if (d < 31) return `${d} d`
  const m = Math.round(d / 30)
  if (m < 12) return `${m} mes${m > 1 ? 'es' : ''}`
  return `${(d / 365).toFixed(1)} años`
}

export type Mastery = 'nuevo' | 'aprendiendo' | 'débil' | 'consolidando' | 'dominado'

/** Human label for a dimension's state. "Dominado" needs real stability, not one lucky answer. */
export function masteryOf(card: StoredCard | undefined): Mastery {
  if (!card || card.total === 0) return 'nuevo'
  if (card.state === State.Relearning || (card.lapses > 0 && card.streak === 0)) return 'débil'
  if (card.state === State.Learning) return 'aprendiendo'
  if (card.stability >= 21 && card.streak >= 3) return 'dominado'
  return 'consolidando'
}

export const MASTERY_COLOR: Record<Mastery, string> = {
  nuevo: 'bg-surface-2 text-muted',
  aprendiendo: 'bg-gold/20 text-gold-dark',
  débil: 'bg-bad/15 text-bad',
  consolidando: 'bg-sage/20 text-sage-dark',
  dominado: 'bg-ok/20 text-ok',
}

export function cardKey(wordId: string, dim: Dim) {
  return `${wordId}|${dim}`
}
export function parseCardKey(key: string): { wordId: string; dim: Dim } {
  const [wordId, dim] = key.split('|')
  return { wordId, dim: dim as Dim }
}
