import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { HanziCanvas } from '@/components/HanziCanvas'
import { WordExercise } from '@/components/WordExercise'
import { AudioButton, Badge, Button, Card, Empty, Loading, PageHeader, ProgressBar, Select } from '@/components/ui'
import { meaningsOf } from '@/lib/answers'
import { useData, wordIndex } from '@/lib/data'
import { Rating, type Dim } from '@/lib/srs'
import { dayKey, useProgress } from '@/lib/store'
import type { Word } from '@/lib/types'

type Phase = { kind: 'present'; i: number } | { kind: 'quiz'; i: number } | { kind: 'done' }

const SOURCES = [
  { value: 'course', label: 'Curso HSK 4 (por unidades)' },
  { value: '4', label: 'HSK 4 (orden alfabético)' },
  { value: '3', label: 'HSK 3' },
  { value: '2', label: 'HSK 2' },
  { value: '1', label: 'HSK 1' },
]

export default function Learn() {
  const words = useData('hsk-core')
  const course = useData('course')
  const [params, setParams] = useSearchParams()
  const learned = useProgress((s) => s.learned)
  const settings = useProgress((s) => s.settings)
  const today = useProgress((s) => s.days[dayKey()])
  const introduceWord = useProgress((s) => s.introduceWord)
  const reviewCard = useProgress((s) => s.reviewCard)

  const unitParam = params.get('unit')
  const source = unitParam ? 'unit' : (params.get('src') ?? 'course')
  const [session, setSession] = useState<Word[] | null>(null)
  const [phase, setPhase] = useState<Phase>({ kind: 'present', i: 0 })
  const [quizQueue, setQuizQueue] = useState<{ w: Word; dim: Dim }[]>([])
  const [score, setScore] = useState({ c: 0, t: 0 })

  const candidates = useMemo(() => {
    if (!words || !course) return []
    const idx = wordIndex(words)
    let list: Word[]
    if (source === 'unit') {
      const u = course.units.find((x) => String(x.unit) === unitParam)
      list = (u?.words ?? []).map((s) => idx.bySeq.get(s)!).filter(Boolean)
    } else if (source === 'course') {
      list = course.units.flatMap((u) => u.words.map((s) => idx.bySeq.get(s)!)).filter(Boolean)
      // words of level 4 not assigned to a unit come after
      const inCourse = new Set(list.map((w) => w.id))
      list = [...list, ...words.filter((w) => w.lvl === '4' && !inCourse.has(w.id))]
    } else {
      list = words.filter((w) => w.lvl === source)
    }
    return list.filter((w) => !learned[w.id])
  }, [words, course, source, unitParam, learned])

  if (!words || !course) return <Loading />

  const doneToday = today?.newWords ?? 0
  const remainingToday = Math.max(0, settings.newPerDay - doneToday)

  const start = (n: number) => {
    const list = candidates.slice(0, n)
    setSession(list)
    setPhase({ kind: 'present', i: 0 })
    setScore({ c: 0, t: 0 })
  }

  // ---------------------------------------------------------------- setup
  if (!session) {
    const unit = source === 'unit' ? course.units.find((x) => String(x.unit) === unitParam) : null
    return (
      <div>
        <PageHeader title="Aprender palabras nuevas" subtitle="Cada palabra se presenta y después se comprueba su significado y su pinyin. La escritura y el audio aparecerán en el repaso." />
        <Card className="mb-6">
          <div className="flex flex-wrap items-center gap-3">
            {unit ? (
              <div>
                <div className="text-sm text-muted">Unidad {unit.unit}</div>
                <div className="font-semibold">
                  {unit.titleEs} <span className="hanzi ml-1 text-muted">{unit.titleZh}</span>
                </div>
                <button className="mt-1 text-xs text-muted underline" onClick={() => setParams({})}>
                  Elegir otra fuente
                </button>
              </div>
            ) : (
              <label className="flex items-center gap-2 text-sm">
                Fuente:
                <Select value={source} onChange={(v) => setParams({ src: v })} options={SOURCES} />
              </label>
            )}
            <div className="ml-auto text-sm text-muted">
              Hoy: {doneToday} / {settings.newPerDay} palabras nuevas
            </div>
          </div>
          <ProgressBar className="mt-4" value={doneToday} max={settings.newPerDay} />
        </Card>
        {candidates.length === 0 ? (
          <Empty>
            ¡Has introducido todas las palabras de esta fuente! <Link to="/review" className="underline">Ve al repaso</Link>.
          </Empty>
        ) : (
          <Card>
            <p className="mb-3 text-sm text-muted">Próximas palabras ({candidates.length} pendientes en esta fuente):</p>
            <div className="mb-5 flex flex-wrap gap-2">
              {candidates.slice(0, Math.max(remainingToday, 5)).map((w) => (
                <span key={w.id} className="hanzi rounded-lg bg-surface-2 px-3 py-1 text-lg">
                  {w.h}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {remainingToday > 0 ? (
                <Button variant="primary" size="lg" onClick={() => start(Math.min(remainingToday, 5))}>
                  Empezar ({Math.min(remainingToday, 5, candidates.length)} palabras)
                </Button>
              ) : (
                <span className="self-center text-sm text-ok">Objetivo diario de palabras nuevas cumplido.</span>
              )}
              <Button size="lg" onClick={() => start(5)}>
                {remainingToday > 0 ? 'Otras 5' : 'Aprender 5 más igualmente'}
              </Button>
            </div>
          </Card>
        )}
      </div>
    )
  }

  // ---------------------------------------------------------------- session
  const total = session.length
  if (phase.kind === 'done' || total === 0)
    return (
      <div>
        <PageHeader title="¡Sesión terminada!" />
        <Card>
          <p>
            Has aprendido <b>{total}</b> palabras nuevas. Comprobación: {score.c} / {score.t} correctas.
          </p>
          <p className="mt-2 text-sm text-muted">Las tarjetas de escritura y audio de estas palabras ya están en tu repaso diario.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setSession(null)}>
              Aprender más
            </Button>
            <Link to="/review">
              <Button>Ir al repaso</Button>
            </Link>
          </div>
        </Card>
      </div>
    )

  if (phase.kind === 'present') {
    const w = session[phase.i]
    return (
      <div>
        <SessionHeader label={`Palabra ${phase.i + 1} de ${total}`} value={phase.i} max={total * 3} onExit={() => setSession(null)} />
        <PresentCard word={w} />
        <div className="mt-6 flex justify-end">
          <Button
            variant="primary"
            size="lg"
            autoFocus
            onClick={() => {
              introduceWord(w.id)
              if (phase.i + 1 < total) setPhase({ kind: 'present', i: phase.i + 1 })
              else {
                const q = session.flatMap((x) => [{ w: x, dim: 'meaning' as Dim }, { w: x, dim: 'pinyin' as Dim }])
                // meaning of all words first, then pinyin, to space them a bit
                setQuizQueue([...q.filter((x) => x.dim === 'meaning'), ...q.filter((x) => x.dim === 'pinyin')])
                setPhase({ kind: 'quiz', i: 0 })
              }
            }}
          >
            {phase.i + 1 < total ? 'Siguiente palabra' : 'Comprobar lo aprendido'}
          </Button>
        </div>
      </div>
    )
  }

  const item = quizQueue[phase.i]
  return (
    <div>
      <SessionHeader label={`Comprobación ${phase.i + 1} de ${quizQueue.length}`} value={total + phase.i} max={total * 3} onExit={() => setSession(null)} />
      <Card className="p-6">
        <WordExercise
          key={phase.i}
          word={item.w}
          dim={item.dim}
          words={words}
          onAnswer={({ correct }) => {
            reviewCard(item.w.id, item.dim, correct ? Rating.Good : Rating.Again, correct)
            setScore((s) => ({ c: s.c + (correct ? 1 : 0), t: s.t + 1 }))
            if (phase.i + 1 < quizQueue.length) setPhase({ kind: 'quiz', i: phase.i + 1 })
            else setPhase({ kind: 'done' })
          }}
        />
      </Card>
    </div>
  )
}

export function SessionHeader({ label, value, max, onExit }: { label: string; value: number; max: number; onExit: () => void }) {
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between text-sm text-muted">
        <span>{label}</span>
        <button onClick={onExit} className="underline">
          Salir
        </button>
      </div>
      <ProgressBar value={value} max={max} />
    </div>
  )
}

export function PresentCard({ word }: { word: Word }) {
  const chars = [...word.h].filter((c) => /\p{Script=Han}/u.test(c))
  return (
    <Card className="p-6 animate-fade-in" key={word.id}>
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <span className="hanzi text-6xl">{word.h}</span>
            <AudioButton text={word.h} />
          </div>
          <div className="mt-2 text-2xl">{word.p}</div>
          <div className="mt-3 text-lg font-medium">{meaningsOf(word.es, word.esAlt).join(' · ')}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge>HSK {word.lvl}</Badge>
            {word.pos.map((p) => (
              <Badge key={p}>{p}</Badge>
            ))}
          </div>
          {word.mn && (
            <p className="mt-4 rounded-lg bg-gold/10 px-3 py-2 text-sm">
              <b>Truco:</b> {word.mn}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {chars.map((c, i) => (
            <HanziCanvas key={word.id + i} char={c} mode="animate" size={chars.length > 2 ? 90 : 130} />
          ))}
        </div>
      </div>
      {word.ex.length > 0 && (
        <div className="mt-5 space-y-2 border-t border-line pt-4">
          {word.ex.map((e, i) => (
            <div key={i} className="flex items-start gap-2">
              <AudioButton text={e.zh} size="sm" />
              <div>
                <div className="hanzi-sans text-lg">{e.zh}</div>
                <div className="text-sm text-muted">{e.es}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
