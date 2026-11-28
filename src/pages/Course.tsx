import { CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { unitProgress } from '@/lib/courseProgress'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'
import { Badge, Loading, PageHeader, ProgressBar, Stat } from '@/components/ui'

export default function Course() {
  const course = useData('course')
  const words = useData('hsk-core')
  const stories = useData('stories')
  const dialogues = useData('dialogues')
  const learned = useProgress((s) => s.learned)
  const grammar = useProgress((s) => s.grammar)
  const reading = useProgress((s) => s.reading)
  const listening = useProgress((s) => s.listening)
  const writing = useProgress((s) => s.writing)

  if (!course || !words || !stories || !dialogues) return <Loading />

  const p = { learned, grammar, reading, listening, writing }
  const rows = course.units.map((u) => ({ u, pr: unitProgress(u, words, stories, dialogues, p) }))
  const sum = (k: 'words' | 'grammar' | 'reading' | 'listening') => ({
    done: rows.reduce((a, r) => a + r.pr[k].done, 0),
    total: rows.reduce((a, r) => a + r.pr[k].total, 0),
  })
  const w = sum('words')
  const g = sum('grammar')
  const rd = sum('reading')
  const ls = sum('listening')
  const overall = rows.reduce((a, r) => a + r.pr.ratio, 0) / rows.length
  const completed = rows.filter((r) => r.pr.ratio >= 1).length
  const nextUnit = rows.find((r) => r.pr.ratio < 1)?.u

  return (
    <div>
      <PageHeader
        title="Curso HSK 4"
        subtitle="20 unidades temáticas basadas en los temas y tareas oficiales del HSK 3.0. Cada unidad reúne vocabulario, gramática, lectura, comprensión auditiva, expresión oral y escritura."
      >
        {nextUnit && (
          <Link to={`/course/${nextUnit.unit}`} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:opacity-90">
            Continuar con la unidad {nextUnit.unit}
          </Link>
        )}
      </PageHeader>

      <div className="mb-6 rounded-xl border border-line bg-surface p-5">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="font-semibold">Progreso total del curso</span>
          <span className="text-sm text-muted">
            {Math.round(overall * 100)}% · {completed}/20 unidades completas
          </span>
        </div>
        <ProgressBar value={overall} />
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Palabras HSK 4" value={`${w.done}/${w.total}`} hint="introducidas en tu repaso" />
        <Stat label="Gramática" value={`${g.done}/${g.total}`} hint="lecciones con ejercicios hechos" />
        <Stat label="Lecturas" value={`${rd.done}/${rd.total}`} hint="textos de unidad" />
        <Stat label="Diálogos" value={`${ls.done}/${ls.total}`} hint="comprensión auditiva" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map(({ u, pr }) => (
          <Link key={u.unit} to={`/course/${u.unit}`} className="rounded-xl border border-line bg-surface p-4 hover:border-muted">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-muted">Unidad {u.unit}</div>
                <div className="mt-0.5 font-semibold">{u.titleEs}</div>
                <div className="hanzi-sans text-sm text-muted">{u.titleZh}</div>
              </div>
              {pr.ratio >= 1 ? (
                <Badge className="bg-ok/15 text-ok">
                  <CheckCircle2 className="mr-1 h-3 w-3" /> Completa
                </Badge>
              ) : (
                <Badge>{Math.round(pr.ratio * 100)}%</Badge>
              )}
            </div>
            <ProgressBar value={pr.ratio} className="mt-3" />
            <div className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
              <span>
                Palabras {pr.words.done}/{pr.words.total}
              </span>
              <span>
                Gramática {pr.grammar.done}/{pr.grammar.total}
              </span>
              <span>
                Lectura {pr.reading.done}/{pr.reading.total}
              </span>
              <span>
                Diálogo {pr.listening.done}/{pr.listening.total}
              </span>
              <span>Escritura {pr.writing.done ? '✓' : '—'}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
