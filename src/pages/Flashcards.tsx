import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AudioButton, Button, Card, Empty, Loading, PageHeader, Select } from '@/components/ui'
import { meaningsOf, shuffle } from '@/lib/answers'
import { unitOfWord, useData } from '@/lib/data'
import { cardKey, DIMS, masteryOf } from '@/lib/srs'
import { useProgress } from '@/lib/store'
import type { Word } from '@/lib/types'

type Direction = 'zh-es' | 'es-zh'

export default function Flashcards() {
  const words = useData('hsk-core')
  const course = useData('course')
  const cards = useProgress((s) => s.cards)
  const learned = useProgress((s) => s.learned)
  const record = useProgress((s) => s.record)
  const introduceWord = useProgress((s) => s.introduceWord)
  const [params, setParams] = useSearchParams()
  const deck = params.get('unit') ? `u${params.get('unit')}` : (params.get('deck') ?? 'learned')
  const [dir, setDir] = useState<Direction>('zh-es')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [score, setScore] = useState({ known: 0, unknown: 0, missed: [] as Word[] })

  const list = useMemo(() => {
    if (!words || !course) return []
    const unitOf = unitOfWord(course.units)
    let l: Word[]
    if (deck === 'learned') l = words.filter((w) => learned[w.id])
    else if (deck === 'weak') l = words.filter((w) => DIMS.some((d) => masteryOf(cards[cardKey(w.id, d)]) === 'débil'))
    else if (deck.startsWith('u')) l = words.filter((w) => String(unitOf.get(w.seq)) === deck.slice(1))
    else l = words.filter((w) => w.lvl === deck.replace('l', ''))
    return shuffle(l, seed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, course, deck, seed])

  if (!words || !course) return <Loading />

  const restart = (missedOnly = false) => {
    setSeed(Math.floor(Math.random() * 1e9))
    setI(0)
    setFlipped(false)
    if (!missedOnly) setScore({ known: 0, unknown: 0, missed: [] })
  }
  const changeDeck = (v: string) => {
    setParams(v.startsWith('u') ? { unit: v.slice(1) } : { deck: v })
    setI(0)
    setFlipped(false)
    setScore({ known: 0, unknown: 0, missed: [] })
  }
  const answer = (known: boolean) => {
    record('vocab', known ? 1 : 0)
    setScore((s) => ({ known: s.known + (known ? 1 : 0), unknown: s.unknown + (known ? 0 : 1), missed: known ? s.missed : [...s.missed, w] }))
    setFlipped(false)
    setI(i + 1)
  }

  const w = list[i]
  const header = (
    <PageHeader title="Tarjetas" subtitle="Práctica libre con autoevaluación. No modifica el calendario de repaso; cuenta para tu objetivo diario.">
      <Select
        value={deck}
        onChange={changeDeck}
        options={[
          { value: 'learned', label: 'Mis palabras en estudio' },
          { value: 'weak', label: 'Palabras débiles' },
          ...['4', '3', '2', '1'].map((l) => ({ value: `l${l}`, label: `HSK ${l} completo` })),
          ...course.units.map((u) => ({ value: `u${u.unit}`, label: `Unidad ${u.unit} · ${u.titleEs}` })),
        ]}
      />
      <Select
        value={dir}
        onChange={(v) => setDir(v)}
        options={[
          { value: 'zh-es', label: 'Chino → español' },
          { value: 'es-zh', label: 'Español → chino' },
        ]}
      />
    </PageHeader>
  )

  if (list.length === 0)
    return (
      <div>
        {header}
        <Empty>{deck === 'learned' ? 'Aún no tienes palabras en estudio. Elige un nivel o una unidad arriba.' : 'Este mazo está vacío.'}</Empty>
      </div>
    )

  if (!w)
    return (
      <div>
        {header}
        <Card>
          <p className="text-lg font-semibold">Mazo terminado</p>
          <p className="mt-1 text-muted">
            Lo sabías: {score.known} · No lo sabías: {score.unknown}
          </p>
          {score.missed.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-sm text-muted">Para repasar:</p>
              <div className="flex flex-wrap gap-2">
                {score.missed.map((m) => (
                  <span key={m.id} className="rounded-lg bg-surface-2 px-3 py-1">
                    <span className="hanzi text-lg">{m.h}</span> <span className="text-sm text-muted">{m.es}</span>
                    {!learned[m.id] && (
                      <button className="ml-2 text-xs underline" onClick={() => introduceWord(m.id)}>
                        + estudiar
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
          <Button variant="primary" className="mt-5" onClick={() => restart()}>
            Barajar y empezar de nuevo
          </Button>
        </Card>
      </div>
    )

  const front =
    dir === 'zh-es' ? (
      <span className="hanzi text-7xl">{w.h}</span>
    ) : (
      <span className="text-3xl font-medium">{meaningsOf(w.es, w.esAlt).slice(0, 3).join(' · ')}</span>
    )

  return (
    <div>
      {header}
      <div className="mb-3 text-center text-sm text-muted">
        {i + 1} / {list.length} · ✓ {score.known} · ✗ {score.unknown}
      </div>
      <Card className="flex min-h-80 cursor-pointer flex-col items-center justify-center p-8 text-center" onClick={() => setFlipped(true)}>
        {front}
        {!flipped ? (
          <p className="mt-8 text-sm text-muted">Haz clic (o pulsa Espacio) para dar la vuelta</p>
        ) : (
          <div className="mt-6 animate-fade-in">
            {dir === 'es-zh' && <div className="hanzi text-6xl">{w.h}</div>}
            <div className="mt-2 flex items-center justify-center gap-2 text-2xl">
              {w.p} <AudioButton text={w.h} />
            </div>
            {dir === 'zh-es' && <div className="mt-2 text-xl">{meaningsOf(w.es, w.esAlt).join(' · ')}</div>}
            {w.ex[0] && (
              <div className="mt-4 text-sm text-muted">
                <span className="hanzi-sans text-base text-ink">{w.ex[0].zh}</span>
                <br />
                {w.ex[0].es}
              </div>
            )}
          </div>
        )}
      </Card>
      <KeyHandler onSpace={() => setFlipped(true)} on1={() => flipped && answer(false)} on2={() => flipped && answer(true)} />
      {flipped && (
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="bad" size="lg" onClick={() => answer(false)}>
            No lo sabía (1)
          </Button>
          <Button variant="ok" size="lg" onClick={() => answer(true)}>
            Lo sabía (2)
          </Button>
        </div>
      )}
    </div>
  )
}

function KeyHandler({ onSpace, on1, on2 }: { onSpace: () => void; on1: () => void; on2: () => void }) {
  const ref = useMemo(() => ({ onSpace, on1, on2 }), [onSpace, on1, on2])
  useKey(ref)
  return null
}

function useKey(h: { onSpace: () => void; on1: () => void; on2: () => void }) {
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'SELECT') return
      if (e.key === ' ') {
        e.preventDefault()
        h.onSpace()
      } else if (e.key === '1') h.on1()
      else if (e.key === '2') h.on2()
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [h])
}
