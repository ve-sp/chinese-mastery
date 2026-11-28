import { ArrowLeft, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChineseText, Toggle } from '@/components/ChineseText'
import { Comprehension } from '@/components/Comprehension'
import { Badge, Button, Card, Empty, Loading, PageHeader, TtsWarning, cn } from '@/components/ui'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'
import { enqueue, speak, stopSpeaking, useTtsAvailable } from '@/lib/tts'

const SPEEDS = [0.6, 0.8, 1.0]

export default function ListeningDialogue() {
  const { id } = useParams()
  const dialogues = useData('dialogues')
  const saveResult = useProgress((s) => s.saveResult)
  const record = useProgress((s) => s.record)
  const best = useProgress((s) => (id ? s.listening[id] : undefined))
  const tts = useTtsAvailable()

  const [rate, setRate] = useState(0.8)
  const [playing, setPlaying] = useState<number | null>(null)
  const [plays, setPlays] = useState(0)
  const [showText, setShowText] = useState(false)
  const [showPinyin, setShowPinyin] = useState(false)
  const [showEs, setShowEs] = useState(false)
  const run = useRef(0)

  useEffect(() => () => stopSpeaking(), [])

  if (!dialogues) return <Loading />
  const d = dialogues.find((x) => x.id === id)
  if (!d)
    return (
      <Empty>
        No se ha encontrado este diálogo.{' '}
        <Link to="/listening" className="underline">
          Volver
        </Link>
      </Empty>
    )

  const speakers = Object.keys(d.speakers)
  const isAlt = (sp: string) => speakers.indexOf(sp) % 2 === 1

  const playFrom = (start: number) => {
    stopSpeaking()
    const token = ++run.current
    d.lines.slice(start).forEach((l, k) => {
      const i = start + k
      enqueue(l.zh, { rate, alt: isAlt(l.speaker), onEnd: () => token === run.current && setPlaying(i + 1 < d.lines.length ? i + 1 : null) })
    })
    setPlaying(start)
    setPlays((p) => p + 1)
  }
  const stop = () => {
    run.current++
    stopSpeaking()
    setPlaying(null)
  }
  const playLine = (i: number) => {
    run.current++
    setPlaying(null)
    speak(d.lines[i].zh, { rate, alt: isAlt(d.lines[i].speaker) })
  }

  return (
    <div>
      <Link to="/listening" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Comprensión auditiva
      </Link>
      <PageHeader title={d.titleEs} subtitle="Escucha el diálogo sin mirar el texto y responde a las preguntas.">
        <Badge>HSK {d.level}</Badge>
        <Link to={`/course/${d.unit}`}>
          <Badge className="bg-sage/20 text-sage-dark">Unidad {d.unit}</Badge>
        </Link>
        {best && (
          <Badge className="bg-ok/15 text-ok">
            Mejor resultado: {best.correct}/{best.total}
          </Badge>
        )}
      </PageHeader>

      <TtsWarning />

      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          {playing === null ? (
            <Button variant="primary" size="lg" onClick={() => playFrom(0)} disabled={!tts}>
              <Play className="h-5 w-5" /> {plays ? 'Escuchar otra vez' : 'Escuchar diálogo'}
            </Button>
          ) : (
            <Button variant="primary" size="lg" onClick={stop}>
              <Pause className="h-5 w-5" /> Detener
            </Button>
          )}
          <div className="flex items-center gap-1 text-sm">
            <span className="mr-1 text-muted">Velocidad:</span>
            {SPEEDS.map((s) => (
              <button
                key={s}
                onClick={() => setRate(s)}
                className={cn('rounded-md border px-2 py-1', rate === s ? 'border-accent bg-accent text-accent-ink' : 'border-line text-muted hover:text-ink')}
              >
                {s.toFixed(1)}×
              </button>
            ))}
          </div>
          {playing !== null && (
            <span className="text-sm text-muted">
              Frase {playing + 1} de {d.lines.length}
            </span>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">
          Audio generado con la voz del navegador. Hablantes: {speakers.map((s) => `${s} (${d.speakers[s]})`).join(', ')} — el hablante {speakers[1] ?? 'B'} usa
          otra voz o un tono distinto.
        </p>
      </Card>

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-lg font-semibold">Transcripción</h2>
          <Toggle on={showText} onClick={() => setShowText((v) => !v)} label={showText ? 'Ocultar texto' : 'Mostrar texto'} />
          {showText && (
            <>
              <Toggle on={showPinyin} onClick={() => setShowPinyin((v) => !v)} label="Pinyin" />
              <Toggle on={showEs} onClick={() => setShowEs((v) => !v)} label="Traducción" />
            </>
          )}
        </div>
        <Card>
          <div className="space-y-2">
            {d.lines.map((l, i) => (
              <div key={i} className={cn('flex items-start gap-3 rounded-lg px-2 py-1', playing === i && 'bg-gold/15')}>
                <span className={cn('mt-1 w-6 shrink-0 text-center text-xs font-semibold', isAlt(l.speaker) ? 'text-gold-dark' : 'text-sage-dark')}>{l.speaker}</span>
                <div className="flex-1">
                  {showText ? (
                    <>
                      <ChineseText text={l.zh} showPinyin={showPinyin} className={cn('text-lg', showPinyin ? 'leading-[2.6]' : 'leading-relaxed')} />
                      {showEs && <p className="text-sm text-muted">{l.es}</p>}
                    </>
                  ) : (
                    <span className="text-sm text-muted">Frase {i + 1} (texto oculto)</span>
                  )}
                </div>
                <button
                  onClick={() => playLine(i)}
                  disabled={!tts}
                  className="rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-40"
                  title="Escuchar esta frase"
                >
                  <Play className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Preguntas</h2>
        <Comprehension
          key={d.id}
          questions={d.questions}
          onFinish={(c, t) => {
            saveResult('listening', d.id, c, t)
            record('listening', c, t)
          }}
        />
      </section>
    </div>
  )
}
