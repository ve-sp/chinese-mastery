// Shapes of the generated JSON files in public/data (see scripts/build-app-data.mjs).

export interface Example {
  zh: string
  es: string
}

export interface Word {
  id: string
  seq: number
  /** Hanzi (simplified). */
  h: string
  /** Pinyin with tone marks. */
  p: string
  /** Pinyin with tone numbers. */
  pn: string
  pos: string[]
  lvl: string
  xl: string[]
  sense: number | null
  en: string
  es: string
  esAlt: string[]
  th: string
  ex: Example[]
  mn: string
  fr: number
  z: number
}

export interface CharInfo {
  c: string
  def: string
  py: string[]
  dec: string
  rad: string
  ety: string
  etyType: string
  fr: number
  sc: number
  rl: string
  wl: string
}

export interface CourseUnit {
  unit: number
  titleZh: string
  titleEs: string
  theme: string
  officialTopics: string[]
  officialTasks: string[]
  goalsEs: string[]
  words: number[]
  grammar: string[]
  speaking: { titleEs: string; instructionsEs: string; phrases: Example[] }
  writing: { promptEs: string; promptZh: string; minChars: number; keywords: string[] }
}

export type GrammarExercise =
  | { type: 'completion'; prompt: string; answer: string; accept?: string[]; hint?: string; explanation?: string }
  | { type: 'ordering'; tokens: string[]; answer: string; explanation?: string }
  | { type: 'translation'; prompt: string; answer: string; accept?: string[]; explanation?: string }
  | { type: 'choice'; prompt: string; options: string[]; answer: string; explanation?: string }
  | { type: 'correction'; prompt: string; answer: string; accept?: string[]; explanation?: string }
  | { type: 'construction'; prompt: string; keywords: string[]; sample: string; explanation?: string }

export interface GrammarLesson {
  id: string
  level: string
  official: string
  title: string
  structure: string
  structurePinyin: string
  explanation: string
  whenToUse: string
  formula: string[]
  positive: Example[]
  negative: Example[]
  questions: Example[]
  mistakes: { wrong: string; right: string; why: string }[]
  compare: { with: string; difference: string }[]
  exercises: GrammarExercise[]
}

export interface GrammarPoint {
  id: string
  level: string
  category: string
  subcategory: string
  item: string
  official: string
  lesson?: GrammarLesson
}

export type ComprehensionQuestion =
  | { type: 'choice'; q: string; options: string[]; answer: number; explanation?: string }
  | { type: 'truefalse'; q: string; answer: boolean; explanation?: string }
  | { type: 'ordering'; q: string; items: string[]; explanation?: string }
  | { type: 'blank'; q: string; answer: string; accept?: string[]; explanation?: string }
  | { type: 'short'; q: string; keywords: string[]; sample: string; explanation?: string }

export interface Story {
  id: string
  level: string
  unit: number | null
  titleZh: string
  titleEs: string
  summaryEs: string
  sentences: Example[]
  vocab: string[]
  grammar: string[]
  questions: ComprehensionQuestion[]
}

export interface Dialogue {
  id: string
  level: string
  unit: number
  titleEs: string
  speakers: Record<string, string>
  lines: { speaker: string; zh: string; es: string }[]
  questions: ComprehensionQuestion[]
}

export interface WritingData {
  dictation: { id: string; level: string; zh: string; es: string }[]
  translation: { id: string; level: string; es: string; answer: string; accept: string[]; keywords: string[] }[]
  correction: { id: string; level: string; wrong: string; answer: string; explanation: string }[]
  compositions: {
    id: string
    level: string
    titleEs: string
    promptEs: string
    promptZh: string
    minChars: number
    keywords: string[]
    usefulGrammar: string[]
  }[]
}

export interface PronunciationData {
  tones: { tone: number; nameEs: string; contour: string; descriptionEs: string; examples: { zh: string; pinyin: string; es: string }[] }[]
  sandhi: { id: string; titleEs: string; ruleEs: string; examples: { zh: string; written: string; spoken: string; es: string }[] }[]
  minimalPairs: { a: { zh: string; pinyin: string; es: string }; b: { zh: string; pinyin: string; es: string }; contrast: string }[]
  shadowing: { id: string; level: string; zh: string; es: string }[]
}

export interface HskCharacters {
  recognition: Record<string, string[]>
  writing: Record<string, string[]>
}
