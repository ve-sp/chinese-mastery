import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'
import type { Example } from '@/lib/types'
import { GrammarExercises } from '@/components/GrammarExercises'
import { AudioButton, Badge, Card, Empty, Loading } from '@/components/ui'

function Examples({ title, items }: { title: string; items: Example[] }) {
  if (!items?.length) return null
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{title}</h3>
      <ul className="space-y-2">
        {items.map((e, i) => (
          <li key={i} className="flex items-start gap-2">
            <AudioButton text={e.zh} size="sm" className="mt-0.5" />
            <div>
              <div className="hanzi-sans text-lg">{e.zh}</div>
              <div className="text-sm text-muted">{e.es}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function GrammarLesson() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const unit = params.get('unit')
  const grammar = useData('grammar')
  const course = useData('course')
  const result = useProgress((s) => (id ? s.grammar[id] : undefined))
  const saveResult = useProgress((s) => s.saveResult)
  const record = useProgress((s) => s.record)

  // prev/next: within the unit when coming from the course, otherwise within the level
  const { point, prev, next } = useMemo(() => {
    const all = (grammar ?? []).filter((g) => g.lesson)
    const point = all.find((g) => g.id === id)
    let seq = all.filter((g) => g.level === point?.level).map((g) => g.id)
    if (unit && course) {
      const u = course.units.find((x) => String(x.unit) === unit)
      if (u?.grammar.includes(id ?? '')) seq = u.grammar
    }
    const i = seq.indexOf(id ?? '')
    return { point, prev: i > 0 ? seq[i - 1] : undefined, next: i >= 0 && i < seq.length - 1 ? seq[i + 1] : undefined }
  }, [grammar, course, id, unit])

  if (!grammar) return <Loading />
  if (!point?.lesson)
    return (
      <Empty>
        Lección no encontrada. <Link to="/grammar" className="underline">Volver a gramática</Link>
      </Empty>
    )

  const l = point.lesson
  const q = unit ? `?unit=${unit}` : ''

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {unit ? (
          <Link to={`/course/${unit}`} className="inline-flex items-center gap-1 text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Volver a la unidad {unit}
          </Link>
        ) : (
          <Link to="/grammar" className="inline-flex items-center gap-1 text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Gramática
          </Link>
        )}
        <Badge>HSK {point.level}</Badge>
        <span className="text-muted">
          {point.category} › {point.subcategory}
        </span>
        {result && (
          <Badge className="bg-ok/15 text-ok">
            Mejor resultado: {result.correct}/{result.total}
          </Badge>
        )}
      </div>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{l.title}</h1>
        <div className="mt-3 rounded-lg bg-surface-2 px-4 py-3">
          <div className="hanzi-sans text-lg font-medium">{l.structure}</div>
          <div className="text-sm text-muted">{l.structurePinyin}</div>
        </div>
      </div>

      <Card>
        <h2 className="mb-3 font-semibold">Explicación</h2>
        <div className="space-y-3 leading-relaxed">
          {l.explanation.split(/\n\s*\n/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {l.whenToUse && (
          <div className="mt-4 rounded-lg border border-sage/40 bg-sage/10 px-4 py-3 text-sm">
            <span className="font-semibold">Cuándo usarlo: </span>
            {l.whenToUse}
          </div>
        )}
        {l.formula?.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Fórmulas</h3>
            <ul className="hanzi-sans space-y-1">
              {l.formula.map((f, i) => (
                <li key={i} className="rounded-md border border-line px-3 py-1.5">
                  {f}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card className="grid gap-6 md:grid-cols-3">
        <Examples title="Afirmativas" items={l.positive} />
        <Examples title="Negativas" items={l.negative} />
        <Examples title="Preguntas" items={l.questions} />
      </Card>

      {l.mistakes?.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">Errores frecuentes</h2>
          <ul className="space-y-4">
            {l.mistakes.map((m, i) => (
              <li key={i}>
                <div className="hanzi-sans text-bad line-through decoration-1">✗ {m.wrong}</div>
                <div className="hanzi-sans text-ok">✓ {m.right}</div>
                <div className="mt-1 text-sm text-muted">{m.why}</div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {l.compare?.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">Comparación</h2>
          <ul className="space-y-3">
            {l.compare.map((c, i) => (
              <li key={i}>
                <div className="hanzi-sans font-medium">{c.with}</div>
                <div className="text-sm text-muted">{c.difference}</div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div>
        <h2 className="mb-3 text-lg font-semibold">Ejercicios</h2>
        <GrammarExercises
          key={point.id}
          exercises={l.exercises}
          onAnswer={(ok) => record('grammar', ok ? 1 : 0, 1)}
          onFinish={(c, t) => saveResult('grammar', point.id, c, t)}
        />
      </div>

      <div className="flex justify-between border-t border-line pt-4">
        {prev ? (
          <Link to={`/grammar/${prev}${q}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            <ChevronLeft className="h-4 w-4" /> Lección anterior
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/grammar/${next}${q}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            Lección siguiente <ChevronRight className="h-4 w-4" />
          </Link>
        ) : (
          <span />
        )}
      </div>
    </div>
  )
}
