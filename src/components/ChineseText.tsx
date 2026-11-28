import { pinyin } from 'pinyin-pro'
import { Check, Plus, X } from 'lucide-react'
import { useEffect, useId, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { create } from 'zustand'
import { useData, wordIndex, type AdvancedWord } from '@/lib/data'
import { segment, toPinyin } from '@/lib/segment'
import { useProgress } from '@/lib/store'
import type { CharInfo, Word } from '@/lib/types'
import { AudioButton, Button, cn } from './ui'

/** Which word popover is open (only one on the page at a time). */
const useLookup = create<{ owner: string | null; index: number; set: (owner: string | null, index?: number) => void }>((set) => ({
  owner: null,
  index: -1,
  set: (owner, index = -1) => set({ owner, index }),
}))

const advCache = new WeakMap<AdvancedWord[], Map<string, AdvancedWord>>()
function advIndex(adv: AdvancedWord[]) {
  let m = advCache.get(adv)
  if (!m) {
    m = new Map()
    for (const w of adv) if (!m.has(w.h)) m.set(w.h, w)
    advCache.set(adv, m)
  }
  return m
}

/** Load the dictionaries used for segmentation/lookup. Returns undefined until the core list is ready. */
function useDicts() {
  const core = useData('hsk-core')
  const adv = useData('hsk-advanced')
  const chars = useData('characters')
  return useMemo(() => {
    if (!core) return undefined
    const byHanzi = wordIndex(core).byHanzi
    const advMap = adv ? advIndex(adv) : undefined
    return {
      byHanzi,
      advMap,
      chars,
      has: (w: string) => byHanzi.has(w) || !!advMap?.has(w),
    }
  }, [core, adv, chars])
}

/** Per-character pinyin for a whole sentence (context-aware), falling back per segment. */
function charPinyin(text: string): string[] | null {
  const chars = [...text]
  const arr = pinyin(text, { type: 'array', toneType: 'symbol' })
  return arr.length === chars.length ? arr : null
}

/**
 * Chinese text split into words; click a word to see its meaning.
 * With `showPinyin`, each word gets ruby pinyin above it.
 */
export function ChineseText({ text, showPinyin = false, className }: { text: string; showPinyin?: boolean; className?: string }) {
  const id = useId()
  const dicts = useDicts()
  const { owner, index, set } = useLookup()
  const segs = useMemo(() => (dicts ? segment(text, dicts.has) : [{ text, han: true }]), [text, dicts])
  const py = useMemo(() => (showPinyin ? charPinyin(text) : null), [text, showPinyin])

  // close on Escape
  useEffect(() => {
    if (owner !== id) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && set(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [owner, id, set])

  let offset = 0
  return (
    <span className={cn('hanzi-sans', className)}>
      {segs.map((s, i) => {
        const start = offset
        const len = [...s.text].length
        offset += len
        if (!s.han || !dicts) return <span key={i}>{s.text}</span>
        const reading = py ? py.slice(start, start + len).join('') : showPinyin ? toPinyin(s.text).replace(/\s+/g, '') : ''
        const active = owner === id && index === i
        return (
          <span key={i} className="relative inline-block">
            <button
              type="button"
              onClick={() => set(active ? null : id, i)}
              className={cn('rounded px-[1px] hover:bg-gold/25', active && 'bg-gold/35')}
            >
              {showPinyin ? (
                <ruby>
                  {s.text}
                  <rt>{reading}</rt>
                </ruby>
              ) : (
                s.text
              )}
            </button>
            {active && <WordPopover word={s.text} dicts={dicts} onClose={() => set(null)} />}
          </span>
        )
      })}
    </span>
  )
}

function WordPopover({
  word,
  dicts,
  onClose,
}: {
  word: string
  dicts: NonNullable<ReturnType<typeof useDicts>>
  onClose: () => void
}) {
  const core: Word | undefined = dicts.byHanzi.get(word)
  const adv = core ? undefined : dicts.advMap?.get(word)
  const charInfo: CharInfo | undefined = !core && !adv && [...word].length === 1 ? dicts.chars?.[word] : undefined
  const learned = useProgress((s) => (core ? !!s.learned[core.id] : false))
  const introduceWord = useProgress((s) => s.introduceWord)

  const reading = core?.p ?? adv?.p ?? charInfo?.py.join(', ') ?? toPinyin(word)

  return (
    <span
      className="absolute left-0 top-full z-40 mt-1 block w-72 rounded-xl border border-line bg-surface p-4 text-left font-sans text-base font-normal shadow-lg animate-fade-in"
      onClick={(e) => e.stopPropagation()}
    >
      <span className="flex items-start justify-between gap-2">
        <span>
          <span className="hanzi block text-3xl">{word}</span>
          <span className="block text-sm text-muted">{reading}</span>
        </span>
        <span className="flex items-center">
          <AudioButton text={word} size="sm" />
          <button onClick={onClose} className="rounded p-1 text-muted hover:bg-surface-2" aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </span>
      </span>
      {core && (
        <>
          <span className="mt-2 block text-sm">{core.es}</span>
          <span className="mt-1 block text-xs text-muted">HSK {core.lvl}</span>
          <span className="mt-3 flex flex-wrap gap-2">
            {learned ? (
              <span className="inline-flex items-center gap-1 text-sm text-ok">
                <Check className="h-4 w-4" /> En tu estudio
              </span>
            ) : (
              <Button size="sm" variant="primary" onClick={() => introduceWord(core.id)}>
                <Plus className="h-4 w-4" /> Añadir a mi estudio
              </Button>
            )}
            <Link to={`/vocab/${core.id}`} className="self-center text-sm underline">
              Ver ficha
            </Link>
          </span>
        </>
      )}
      {adv && (
        <>
          <span className="mt-2 block text-sm">{adv.en}</span>
          <span className="mt-1 block text-xs text-muted">HSK {adv.lvl} · definición en inglés (fuera de HSK 1–4)</span>
        </>
      )}
      {charInfo && (
        <>
          <span className="mt-2 block text-sm">{charInfo.def}</span>
          <span className="mt-1 block text-xs text-muted">Carácter · definición en inglés</span>
        </>
      )}
      {!core && !adv && !charInfo && <span className="mt-2 block text-sm text-muted">No hay definición disponible para esta palabra.</span>}
    </span>
  )
}

/** Shows `{n} palabras` summary row of a vocab list with add-to-study buttons. */
export function VocabList({ words }: { words: string[] }) {
  const core = useData('hsk-core')
  const learned = useProgress((s) => s.learned)
  const introduceWord = useProgress((s) => s.introduceWord)
  if (!core) return null
  const idx = wordIndex(core).byHanzi
  const items = words.map((h) => ({ h, w: idx.get(h) }))
  const pending = items.filter((x) => x.w && !learned[x.w.id])
  return (
    <div>
      <div className="divide-y divide-line rounded-xl border border-line bg-surface">
        {items.map(({ h, w }) => (
          <div key={h} className="flex items-center gap-3 px-4 py-2">
            <span className="hanzi w-20 shrink-0 text-xl">{h}</span>
            <span className="flex-1 text-sm">
              {w ? (
                <>
                  <span className="text-muted">{w.p}</span> · {w.es}
                  <span className="ml-2 text-xs text-muted">HSK {w.lvl}</span>
                </>
              ) : (
                <span className="text-muted">{toPinyin(h)} · fuera de la lista HSK 1–4</span>
              )}
            </span>
            <AudioButton text={h} size="sm" />
            {w &&
              (learned[w.id] ? (
                <Check className="h-4 w-4 text-ok" aria-label="En tu estudio" />
              ) : (
                <Button size="sm" onClick={() => introduceWord(w.id)} title="Añadir a mi estudio">
                  <Plus className="h-4 w-4" />
                </Button>
              ))}
          </div>
        ))}
      </div>
      {pending.length > 1 && (
        <Button className="mt-3" size="sm" onClick={() => pending.forEach((x) => introduceWord(x.w!.id))}>
          <Plus className="h-4 w-4" /> Añadir las {pending.length} palabras pendientes a mi estudio
        </Button>
      )}
    </div>
  )
}

export function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('rounded-full border px-3 py-1 text-sm', on ? 'border-accent bg-accent text-accent-ink' : 'border-line text-muted hover:text-ink')}
    >
      {label}
    </button>
  )
}
