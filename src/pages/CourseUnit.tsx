import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Circle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { countHanzi, keywordHits } from '@/lib/answers'
import { unitProgress } from '@/lib/courseProgress'
import { useData, wordIndex } from '@/lib/data'
import { useProgress } from '@/lib/store'
import type { Word } from '@/lib/types'
import { AudioButton, Badge, Button, Card, Empty, Loading, ProgressBar, Tabs, TtsWarning, cn } from '@/components/ui'

type Tab = 'vocab' | 'grammar' | 'reading' | 'listening' | 'speaking' | 'writing'

function Done({ ok }: { ok: boolean }) {
  return ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-ok" /> : <Circle className="h-5 w-5 shrink-0 text-line" />
}

export default function CourseUnit() {
  const { unit: unitParam } = useParams()
  const n = Number(unitParam)
  const course = useData('course')
  const words = useData('hsk-core')
  const grammarData = useData('grammar')
  const stories = useData('stories')
  const dialogues = useData('dialogues')
  const learned = useProgress((s) => s.learned)
  const grammar = useProgress((s) => s.grammar)
  const reading = useProgress((s) => s.reading)
  const listening = useProgress((s) => s.listening)
  const writing = useProgress((s) => s.writing)
  const [tab, setTab] = useState<Tab>('vocab')

  const unit = course?.units.find((u) => u.unit === n)
  const unitWords = useMemo(() => {
    if (!unit || !words) return []
    const idx = wordIndex(words)
    return unit.words.map((s) => idx.bySeq.get(s)).filter(Boolean) as Word[]
  }, [unit, words])

  if (!course || !words || !grammarData || !stories || !dialogues) return <Loading />
  if (!unit)
    return (
      <Empty>
        Unidad no encontrada. <Link to="/course" className="underline">Volver al curso</Link>
      </Empty>
    )

  const pr = unitProgress(unit, words, stories, dialogues, { learned, grammar, reading, listening, writing })
  const unitStories = stories.filter((s) => s.level === '4' && s.unit === n)
  const unitDialogues = dialogues.filter((d) => d.unit === n)
  const grammarPoints = unit.grammar.map((id) => grammarData.find((g) => g.id === id)).filter(Boolean)
  const pending = unitWords.filter((w) => !learned[w.id]).length

  return (
    <div>
      <Link to="/course" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Curso HSK 4
      </Link>
      <div className="mb-5">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">Unidad {unit.unit} de 20</div>
        <h1 className="text-2xl font-semibold tracking-tight">{unit.titleEs}</h1>
        <div className="hanzi-sans text-lg text-muted">{unit.titleZh}</div>
        <div className="mt-3 flex items-center gap-3">
          <ProgressBar value={pr.ratio} className="max-w-sm" />
          <span className="text-sm text-muted">{Math.round(pr.ratio * 100)}%</span>
        </div>
      </div>

      <Card className="mb-6">
        <h2 className="mb-2 font-semibold">Objetivos</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {unit.goalsEs.map((g, i) => (
            <li key={i}>{g.replace(/^Al final de la unidad podrás /, 'Podrás ')}</li>
          ))}
        </ul>
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'vocab', label: `Vocabulario (${pr.words.done}/${pr.words.total})` },
          { id: 'grammar', label: `Gramática (${pr.grammar.done}/${pr.grammar.total})` },
          { id: 'reading', label: `Lectura (${pr.reading.done}/${pr.reading.total})` },
          { id: 'listening', label: `Comprensión auditiva (${pr.listening.done}/${pr.listening.total})` },
          { id: 'speaking', label: 'Expresión oral' },
          { id: 'writing', label: `Escritura${pr.writing.done ? ' ✓' : ''}` },
        ]}
      />

      {tab === 'vocab' && (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {pending > 0 ? `${pending} palabras de esta unidad aún no están en tu repaso.` : 'Ya has introducido todas las palabras de esta unidad.'}
            </p>
            <div className="flex gap-2">
              {pending > 0 && (
                <Link to={`/learn?unit=${n}`} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:opacity-90">
                  Aprender palabras de esta unidad
                </Link>
              )}
              <Link to={`/flashcards?unit=${n}`} className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium hover:bg-surface-2">
                Tarjetas
              </Link>
            </div>
          </div>
          <div className="divide-y divide-line rounded-xl border border-line bg-surface">
            {unitWords.map((w) => (
              <div key={w.id} className="flex items-center gap-3 px-4 py-2.5">
                <AudioButton text={w.h} size="sm" />
                <Link to={`/vocab/${w.id}`} className="flex min-w-0 flex-1 items-baseline gap-3 hover:underline">
                  <span className="hanzi-sans text-lg">{w.h}</span>
                  <span className="text-sm text-muted">{w.p}</span>
                  <span className="truncate text-sm">{w.es}</span>
                </Link>
                {learned[w.id] ? <Badge className="bg-ok/15 text-ok">En repaso</Badge> : <Badge>Nueva</Badge>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'grammar' && (
        <div className="space-y-2">
          {grammarPoints.map((g) => (
            <Link key={g!.id} to={`/grammar/${g!.id}?unit=${n}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted">
              <Done ok={!!grammar[g!.id]} />
              <div className="flex-1">
                <div className="font-medium">{g!.lesson?.title ?? g!.official}</div>
                <div className="hanzi-sans text-sm text-muted">{g!.lesson?.structure}</div>
              </div>
              {grammar[g!.id] && (
                <span className="text-sm text-muted">
                  {grammar[g!.id].correct}/{grammar[g!.id].total}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}

      {tab === 'reading' && (
        <div className="space-y-2">
          {unitStories.length === 0 && <Empty>Esta unidad no tiene lecturas propias. Encontrarás más textos en la sección Lectura.</Empty>}
          {unitStories.map((s) => (
            <Link key={s.id} to={`/reading/${s.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted">
              <Done ok={!!reading[s.id]} />
              <div className="flex-1">
                <div className="hanzi-sans font-medium">{s.titleZh}</div>
                <div className="text-sm text-muted">{s.titleEs}</div>
              </div>
              {reading[s.id] && (
                <span className="text-sm text-muted">
                  {reading[s.id].correct}/{reading[s.id].total}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}

      {tab === 'listening' && (
        <div className="space-y-2">
          {unitDialogues.length === 0 && <Empty>Esta unidad no tiene diálogo.</Empty>}
          {unitDialogues.map((d) => (
            <Link key={d.id} to={`/listening/${d.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted">
              <Done ok={!!listening[d.id]} />
              <div className="flex-1">
                <div className="font-medium">{d.titleEs}</div>
                <div className="text-sm text-muted">
                  Diálogo de {d.lines.length} intervenciones · {d.questions.length} preguntas
                </div>
              </div>
              {listening[d.id] && (
                <span className="text-sm text-muted">
                  {listening[d.id].correct}/{listening[d.id].total}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}

      {tab === 'speaking' && (
        <div>
          <TtsWarning />
          <Card className="mb-4">
            <h2 className="font-semibold">{unit.speaking.titleEs}</h2>
            <p className="mt-2 text-sm">{unit.speaking.instructionsEs}</p>
            <p className="mt-3 text-xs text-muted">
              El reconocimiento de voz no está disponible. Escucha cada frase modelo, repítela en voz alta imitando la entonación y después prepara tu
              propia intervención usando estas estructuras.
            </p>
          </Card>
          <div className="divide-y divide-line rounded-xl border border-line bg-surface">
            {unit.speaking.phrases.map((p, i) => (
              <div key={i} className="flex items-start gap-3 px-4 py-3">
                <AudioButton text={p.zh} size="sm" className="mt-1" />
                <div>
                  <div className="hanzi-sans text-lg">{p.zh}</div>
                  <div className="text-sm text-muted">{p.es}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'writing' && <UnitWriting unitNumber={n} prompt={unit.writing} />}

      <div className="mt-8 flex justify-between border-t border-line pt-4">
        {n > 1 ? (
          <Link to={`/course/${n - 1}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            <ChevronLeft className="h-4 w-4" /> Unidad {n - 1}
          </Link>
        ) : (
          <span />
        )}
        {n < course.units.length ? (
          <Link to={`/course/${n + 1}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            Unidad {n + 1} <ChevronRight className="h-4 w-4" />
          </Link>
        ) : (
          <span />
        )}
      </div>
    </div>
  )
}

function UnitWriting({ unitNumber, prompt }: { unitNumber: number; prompt: { promptEs: string; promptZh: string; minChars: number; keywords: string[] } }) {
  const id = `unit-${unitNumber}`
  const draft = useProgress((s) => s.drafts[id] ?? '')
  const setDraft = useProgress((s) => s.setDraft)
  const done = useProgress((s) => s.writing[id])
  const saveResult = useProgress((s) => s.saveResult)
  const record = useProgress((s) => s.record)
  const count = countHanzi(draft)
  const hits = keywordHits(draft, prompt.keywords)
  const enough = count >= prompt.minChars

  return (
    <Card>
      <p>{prompt.promptEs}</p>
      <div className="mt-2 flex items-start gap-2">
        <AudioButton text={prompt.promptZh} size="sm" />
        <p className="hanzi-sans text-muted">{prompt.promptZh}</p>
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(id, e.target.value)}
        rows={8}
        lang="zh-CN"
        placeholder="Escribe aquí tu texto en chino. Se guarda automáticamente."
        className="hanzi-sans mt-4 w-full rounded-lg border border-line bg-surface px-3 py-2 text-lg leading-relaxed text-ink outline-none focus:border-accent"
      />
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className={cn(enough ? 'text-ok' : 'text-muted')}>
          {count} / {prompt.minChars} caracteres
        </span>
        <span>
          Palabras clave:{' '}
          {prompt.keywords.map((k) => (
            <span key={k} className={cn('hanzi-sans mr-2', hits.found.includes(k) ? 'text-ok' : 'text-muted')}>
              {hits.found.includes(k) ? '✓' : '○'} {k}
            </span>
          ))}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          disabled={!enough}
          onClick={() => {
            saveResult('writing', id, hits.found.length, prompt.keywords.length)
            record('writing', hits.found.length, prompt.keywords.length)
          }}
        >
          Marcar como completada
        </Button>
        {!enough && <span className="text-xs text-muted">Escribe al menos {prompt.minChars} caracteres para completarla.</span>}
        {done && (
          <span className="text-sm text-ok">
            Completada · {done.correct}/{done.total} palabras clave
          </span>
        )}
      </div>
      <p className="mt-3 text-xs text-muted">
        La corrección automática solo comprueba la longitud y las palabras clave; no evalúa la gramática de tu texto. Revisa tus frases con las lecciones de
        gramática de la unidad.
      </p>
    </Card>
  )
}
