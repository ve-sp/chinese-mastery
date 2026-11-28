import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { WordExercise } from '@/components/WordExercise'
import { Button, Card, useMountGuard, Empty, Loading, PageHeader, Stat, TtsWarning } from '@/components/ui'
import { useData, wordIndex } from '@/lib/data'
import { DIM_LABEL, formatInterval, parseCardKey, previewIntervals, Rating, type Grade } from '@/lib/srs'
import { dueCardKeys, useProgress } from '@/lib/store'
import { SessionHeader } from './Learn'

export default function Review() {
  const words = useData('hsk-core')
  const cards = useProgress((s) => s.cards)
  const settings = useProgress((s) => s.settings)
  const reviewCard = useProgress((s) => s.reviewCard)

  const [queue, setQueue] = useState<string[] | null>(null)
  const [pos, setPos] = useState(0)
  const [pending, setPending] = useState<null | { key: string; correct: boolean }>(null)
  const [stats, setStats] = useState({ c: 0, t: 0 })
  const [requeued, setRequeued] = useState<Record<string, number>>({})

  const due = useMemo(() => dueCardKeys(cards, new Date(), settings.audioCards), [cards, settings.audioCards])
  const byDim = useMemo(() => {
    const m: Record<string, number> = {}
    for (const k of due) {
      const d = parseCardKey(k).dim
      m[d] = (m[d] ?? 0) + 1
    }
    return m
  }, [due])

  if (!words) return <Loading />
  const idx = wordIndex(words)

  if (!queue) {
    const next = Object.values(cards)
      .map((c) => new Date(c.due).getTime())
      .filter((t) => t > Date.now())
      .sort((a, b) => a - b)[0]
    return (
      <div>
        <PageHeader title="Repaso diario" subtitle="Repetición espaciada (FSRS): cada palabra tiene cuatro tarjetas independientes — significado, pinyin, escritura y audio." />
        {settings.audioCards && <TtsWarning />}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Pendientes" value={due.length} />
          {(['meaning', 'pinyin', 'writing', 'audio'] as const).map((d) => (
            <Stat key={d} label={DIM_LABEL[d]} value={byDim[d] ?? 0} />
          ))}
        </div>
        {due.length === 0 ? (
          <Empty>
            No tienes repasos pendientes.
            {next && <> El próximo vence dentro de {formatInterval(next - Date.now())}.</>}{' '}
            {Object.keys(cards).length === 0 ? (
              <>
                Empieza por <Link to="/learn" className="underline">aprender palabras nuevas</Link>.
              </>
            ) : (
              <>
                Puedes <Link to="/learn" className="underline">aprender palabras nuevas</Link> o practicar con <Link to="/flashcards" className="underline">tarjetas</Link>.
              </>
            )}
          </Empty>
        ) : (
          <Card>
            <p className="text-sm text-muted">
              Las tarjetas más atrasadas y difíciles van primero. Límite por sesión: {settings.reviewLimit}.
            </p>
            <Button
              variant="primary"
              size="lg"
              className="mt-4"
              onClick={() => {
                setQueue(interleave(due.slice(0, settings.reviewLimit)))
                setPos(0)
                setStats({ c: 0, t: 0 })
                setRequeued({})
              }}
            >
              Empezar repaso ({Math.min(due.length, settings.reviewLimit)})
            </Button>
          </Card>
        )}
      </div>
    )
  }

  if (pos >= queue.length)
    return (
      <div>
        <PageHeader title="¡Repaso completado!" />
        <Card>
          <p>
            {stats.t} respuestas · {stats.c} correctas ({stats.t ? Math.round((stats.c / stats.t) * 100) : 0} %).
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="primary" onClick={() => setQueue(null)}>
              Volver
            </Button>
            <Link to="/learn">
              <Button>Aprender palabras nuevas</Button>
            </Link>
          </div>
        </Card>
      </div>
    )

  const key = queue[pos]
  const { wordId, dim } = parseCardKey(key)
  const word = idx.byId.get(wordId)
  const next = () => {
    setPending(null)
    setPos((p) => p + 1)
  }
  if (!word) {
    // card for a word no longer in the dataset
    setTimeout(next)
    return null
  }

  const rate = (g: Grade, correct: boolean) => {
    reviewCard(wordId, dim, g, correct)
    setStats((s) => ({ c: s.c + (correct ? 1 : 0), t: s.t + 1 }))
    // failed cards come back later in the same session (max twice)
    if (g === Rating.Again && (requeued[key] ?? 0) < 2) {
      setRequeued((r) => ({ ...r, [key]: (r[key] ?? 0) + 1 }))
      setQueue((q) => {
        const copy = [...q!]
        copy.splice(Math.min(copy.length, pos + 6), 0, key)
        return copy
      })
    }
    next()
  }

  return (
    <div>
      <SessionHeader label={`Tarjeta ${pos + 1} de ${queue.length} · ${stats.c}/${stats.t} correctas`} value={pos} max={queue.length} onExit={() => setQueue(null)} />
      <Card className="p-6">
        {!pending ? (
          <WordExercise
            key={key + pos}
            word={word}
            dim={dim}
            words={words}
            onAnswer={(r) => {
              if (r.skipped) return next()
              if (!r.correct) return rate(Rating.Again, false)
              setPending({ key, correct: true })
            }}
          />
        ) : (
          <RatingButtons cardKey={key} onRate={(g) => rate(g, true)} />
        )}
      </Card>
    </div>
  )
}

function RatingButtons({ cardKey, onRate }: { cardKey: string; onRate: (g: Grade) => void }) {
  const card = useProgress((s) => s.cards[cardKey])
  const guard = useMountGuard(true)
  const prev = card ? previewIntervals(card) : null
  const opts: { g: Grade; label: string; cls: string }[] = [
    { g: Rating.Hard, label: 'Difícil', cls: 'border-warn text-warn' },
    { g: Rating.Good, label: 'Bien', cls: 'border-ok text-ok' },
    { g: Rating.Easy, label: 'Fácil', cls: 'border-sage-dark text-sage-dark' },
  ]
  return (
    <div className="py-6 text-center">
      <p className="mb-1 font-medium">¡Correcto! ¿Cuánto te ha costado?</p>
      <p className="mb-5 text-sm text-muted">Esto decide cuándo vuelve la tarjeta.</p>
      <div className="flex justify-center gap-3">
        {opts.map((o, i) => (
          <button key={o.g} autoFocus={i === 1} onClick={(e) => !guard(e) && onRate(o.g)} className={`min-w-24 rounded-xl border-2 px-4 py-3 hover:bg-surface-2 ${o.cls}`}>
            <div className="font-semibold">{o.label}</div>
            {prev && <div className="text-xs opacity-80">{prev[o.g]}</div>}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Avoid showing two dimensions of the same word back to back. */
function interleave(keys: string[]): string[] {
  const out: string[] = []
  const rest = [...keys]
  while (rest.length) {
    const last = out.length ? parseCardKey(out[out.length - 1]).wordId : null
    const i = rest.findIndex((k) => parseCardKey(k).wordId !== last)
    out.push(rest.splice(i === -1 ? 0 : i, 1)[0])
  }
  return out
}
