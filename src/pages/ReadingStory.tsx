import { ArrowLeft, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChineseText, Toggle, VocabList } from '@/components/ChineseText'
import { Comprehension } from '@/components/Comprehension'
import { AudioButton, Badge, Button, Card, Empty, Loading, PageHeader, TtsWarning, cn } from '@/components/ui'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'
import { enqueue, stopSpeaking, useTtsAvailable } from '@/lib/tts'

export default function ReadingStory() {
  const { id } = useParams()
  const stories = useData('stories')
  const grammar = useData('grammar')
  const saveResult = useProgress((s) => s.saveResult)
  const record = useProgress((s) => s.record)
  const best = useProgress((s) => (id ? s.reading[id] : undefined))
  const tts = useTtsAvailable()

  const [showPinyin, setShowPinyin] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [revealed, setRevealed] = useState<Set<number>>(new Set())
  const [playing, setPlaying] = useState<number | null>(null)
  const run = useRef(0)

  useEffect(() => () => stopSpeaking(), [])

  if (!stories) return <Loading />
  const story = stories.find((s) => s.id === id)
  if (!story) return <Empty>No se ha encontrado este texto. <Link to="/reading" className="underline">Volver a Lectura</Link></Empty>

  const playAll = () => {
    stopSpeaking()
    const token = ++run.current
    story.sentences.forEach((s, i) => {
      enqueue(s.zh, {
        onEnd: () => token === run.current && setPlaying(i + 1 < story.sentences.length ? i + 1 : null),
      })
    })
    setPlaying(0)
  }
  const stop = () => {
    run.current++
    stopSpeaking()
    setPlaying(null)
  }

  const toggleReveal = (i: number) =>
    setRevealed((prev) => {
      const n = new Set(prev)
      if (n.has(i)) n.delete(i)
      else n.add(i)
      return n
    })

  const grammarPoints = grammar ? story.grammar.map((g) => grammar.find((x) => x.id === g)).filter((g) => g?.lesson) : []

  return (
    <div>
      <Link to="/reading" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Lectura
      </Link>
      <PageHeader title={story.titleEs} subtitle={story.summaryEs}>
        <Badge>HSK {story.level}</Badge>
        {story.unit && (
          <Link to={`/course/${story.unit}`}>
            <Badge className="bg-sage/20 text-sage-dark">Unidad {story.unit}</Badge>
          </Link>
        )}
        {best && (
          <Badge className="bg-ok/15 text-ok">
            Mejor resultado: {best.correct}/{best.total}
          </Badge>
        )}
      </PageHeader>

      <TtsWarning />

      <div className="sticky top-14 z-10 mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface/95 px-4 py-2 backdrop-blur lg:top-0">
        <Toggle on={showPinyin} onClick={() => setShowPinyin((v) => !v)} label="Mostrar pinyin" />
        <Toggle on={showAll} onClick={() => setShowAll((v) => !v)} label="Mostrar traducción" />
        <div className="flex-1" />
        {playing === null ? (
          <Button size="sm" onClick={playAll} disabled={!tts}>
            <Play className="h-4 w-4" /> Escuchar texto
          </Button>
        ) : (
          <Button size="sm" onClick={stop}>
            <Pause className="h-4 w-4" /> Detener
          </Button>
        )}
      </div>

      <Card className="mb-8">
        <h2 className="hanzi mb-4 text-2xl">{story.titleZh}</h2>
        <p className="mb-4 text-xs text-muted">Pulsa una palabra para ver su significado. Pulsa «ES» para ver la traducción de una frase.</p>
        <div className="space-y-3">
          {story.sentences.map((s, i) => (
            <div key={i} className={cn('rounded-lg px-2 py-1', playing === i && 'bg-gold/15')}>
              <div className="flex items-start gap-1">
                <ChineseText text={s.zh} showPinyin={showPinyin} className={cn('flex-1 text-xl', showPinyin ? 'leading-[2.6]' : 'leading-loose')} />
                <AudioButton text={s.zh} size="sm" />
                <button
                  onClick={() => toggleReveal(i)}
                  className="mt-1 rounded px-1.5 text-xs font-medium text-muted hover:bg-surface-2 hover:text-ink"
                  title="Ver traducción"
                >
                  ES
                </button>
              </div>
              {(showAll || revealed.has(i)) && <p className="mt-0.5 text-sm text-muted">{s.es}</p>}
            </div>
          ))}
        </div>
      </Card>

      {story.vocab.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">Vocabulario del texto</h2>
          <VocabList words={story.vocab} />
        </section>
      )}

      {grammarPoints.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">Gramática del texto</h2>
          <div className="flex flex-wrap gap-2">
            {grammarPoints.map((g) => (
              <Link key={g!.id} to={`/grammar/${g!.id}`} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm hover:bg-surface-2">
                {g!.lesson!.title}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Preguntas de comprensión</h2>
        <Comprehension
          key={story.id}
          questions={story.questions}
          onFinish={(c, t) => {
            saveResult('reading', story.id, c, t)
            record('reading', c, t)
          }}
        />
      </section>
    </div>
  )
}
