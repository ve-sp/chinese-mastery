import { ArrowRight, Flame, Target, Timer } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, Loading, ProgressBar, Stat, cn } from '@/components/ui'
import { unitProgress } from '@/lib/courseProgress'
import { useData, wordIndex } from '@/lib/data'
import { cardKey, DIMS, masteryOf } from '@/lib/srs'
import { dayKey, dueCardKeys, lastNDays, SKILL_LABEL, streak, useProgress, type Skill } from '@/lib/store'

export function fmtMinutes(sec: number) {
  const m = Math.round(sec / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}

export default function Dashboard() {
  const words = useData('hsk-core')
  const course = useData('course')
  const stories = useData('stories')
  const dialogues = useData('dialogues')
  const grammar = useData('grammar')
  const p = useProgress()

  const stats = useMemo(() => {
    if (!words) return null
    const learnedIds = Object.keys(p.learned)
    const byLevel: Record<string, { learned: number; total: number }> = {}
    for (const w of words) {
      byLevel[w.lvl] ??= { learned: 0, total: 0 }
      byLevel[w.lvl].total++
      if (p.learned[w.id]) byLevel[w.lvl].learned++
    }
    let mastered = 0
    let weak = 0
    for (const id of learnedIds) {
      const ms = DIMS.map((d) => masteryOf(p.cards[cardKey(id, d)]))
      if (ms.every((m) => m === 'dominado')) mastered++
      if (ms.some((m) => m === 'débil')) weak++
    }
    // Estimated level: highest HSK level whose words (and all lower levels) are ≥ 80 % mastered in meaning.
    let est = 0
    for (const lvl of ['1', '2', '3', '4']) {
      const ws = words.filter((w) => w.lvl === lvl)
      const known = ws.filter((w) => {
        const c = p.cards[cardKey(w.id, 'meaning')]
        const m = masteryOf(c)
        return m === 'consolidando' || m === 'dominado'
      }).length
      if (known / ws.length >= 0.8) est = Number(lvl)
      else break
    }
    return { learned: learnedIds.length, byLevel, mastered, weak, est }
  }, [words, p.learned, p.cards])

  if (!words || !course || !stories || !dialogues || !grammar || !stats) return <Loading />

  const today = p.days[dayKey()]
  const due = dueCardKeys(p.cards, new Date(), p.settings.audioCards)
  const xp = today?.xp ?? 0
  const week = lastNDays(7)
  const weekXp = week.reduce((a, d) => a + (p.days[d]?.xp ?? 0), 0)
  const weekSec = week.reduce((a, d) => a + (p.days[d]?.seconds ?? 0), 0)
  const st = streak(p.days)
  const newToday = today?.newWords ?? 0

  // HSK 4 course progress
  const unitsP = course.units.map((u) => ({ u, pr: unitProgress(u, words, stories, dialogues, p) }))
  const courseRatio = unitsP.reduce((a, x) => a + x.pr.ratio, 0) / unitsP.length
  const currentUnit = unitsP.find((x) => x.pr.ratio < 1) ?? unitsP[unitsP.length - 1]
  const g4 = grammar.filter((g) => g.level === '4')
  const g4done = g4.filter((g) => p.grammar[g.id]).length

  // accuracy per skill, last 30 days
  const acc: Partial<Record<Skill, { c: number; t: number }>> = {}
  for (const d of lastNDays(30)) {
    for (const [k, v] of Object.entries(p.days[d]?.skills ?? {})) {
      const a = (acc[k as Skill] ??= { c: 0, t: 0 })
      a.c += v.c
      a.t += v.t
    }
  }

  // upcoming review forecast (next 7 days)
  const idx = wordIndex(words)
  const forecast = Array.from({ length: 7 }, (_, i) => {
    const end = new Date()
    end.setHours(23, 59, 59, 999)
    end.setDate(end.getDate() + i)
    const start = new Date(end)
    start.setDate(start.getDate() - 1)
    const n = Object.entries(p.cards).filter(([k, c]) => {
      if (!p.settings.audioCards && k.endsWith('|audio')) return false
      const t = new Date(c.due).getTime()
      return i === 0 ? t <= end.getTime() : t > start.getTime() && t <= end.getTime()
    }).length
    return { label: i === 0 ? 'Hoy' : end.toLocaleDateString('es-ES', { weekday: 'short' }), n }
  })
  const maxF = Math.max(1, ...forecast.map((f) => f.n))

  // recommendation based on real state
  const unitNum = currentUnit.u.unit
  const nextGrammar = currentUnit.u.grammar.find((g) => !p.grammar[g])
  const rec =
    due.length > 0
      ? { to: '/review', title: `Repasa ${due.length} tarjetas pendientes`, why: 'Los repasos atrasados se olvidan antes; hazlos primero.' }
      : newToday < p.settings.newPerDay && currentUnit.pr.words.done < currentUnit.pr.words.total
        ? { to: `/learn?unit=${unitNum}`, title: `Aprende palabras de la unidad ${unitNum}`, why: `Llevas ${newToday} de ${p.settings.newPerDay} palabras nuevas hoy.` }
        : nextGrammar
          ? { to: `/grammar/${nextGrammar}?unit=${unitNum}`, title: `Lección de gramática de la unidad ${unitNum}`, why: grammar.find((g) => g.id === nextGrammar)?.lesson?.title ?? '' }
          : currentUnit.pr.reading.done < currentUnit.pr.reading.total || currentUnit.pr.listening.done < currentUnit.pr.listening.total
            ? { to: `/course/${unitNum}`, title: `Lectura y audio de la unidad ${unitNum}`, why: 'Completa los textos y el diálogo de la unidad.' }
            : { to: '/writing', title: 'Practica escritura de caracteres', why: 'Has completado lo principal de hoy. ¡Buen trabajo!' }

  const weakWords = Object.keys(p.learned)
    .filter((id) => DIMS.some((d) => masteryOf(p.cards[cardKey(id, d)]) === 'débil'))
    .slice(0, 12)
    .map((id) => idx.byId.get(id))
    .filter(Boolean)

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            你好！<span className="text-muted"> Tu panel de estudio</span>
          </h1>
          <p className="mt-1 text-muted">{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <Link to={p.lastPath || rec.to}>
          <Button variant="primary" size="lg">
            Continuar estudiando <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      <Link to={rec.to}>
        <Card className="mb-6 border-gold/50 bg-gold/10 hover:border-gold">
          <div className="text-xs font-semibold uppercase tracking-wide text-gold-dark">Recomendado ahora</div>
          <div className="mt-1 text-lg font-semibold">{rec.title}</div>
          <div className="text-sm text-muted">{rec.why}</div>
        </Card>
      </Link>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card>
          <div className="flex items-center gap-2 text-sm text-muted">
            <Target className="h-4 w-4" /> Objetivo diario
          </div>
          <div className="mt-1 text-2xl font-semibold">
            {xp} <span className="text-base font-normal text-muted">/ {p.settings.dailyGoal} ejercicios</span>
          </div>
          <ProgressBar className="mt-2" value={xp} max={p.settings.dailyGoal} />
          {xp >= p.settings.dailyGoal && <div className="mt-1 text-xs text-ok">¡Objetivo cumplido!</div>}
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-sm text-muted">
            <Flame className="h-4 w-4" /> Racha
          </div>
          <div className="mt-1 text-2xl font-semibold">
            {st} <span className="text-base font-normal text-muted">día{st === 1 ? '' : 's'}</span>
          </div>
          <div className="mt-1 text-xs text-muted">
            Semana: {weekXp} / {p.settings.dailyGoal * 7} ejercicios
          </div>
          <ProgressBar className="mt-1" value={weekXp} max={p.settings.dailyGoal * 7} />
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-sm text-muted">
            <Timer className="h-4 w-4" /> Tiempo de estudio
          </div>
          <div className="mt-1 text-2xl font-semibold">{fmtMinutes(today?.seconds ?? 0)}</div>
          <div className="mt-1 text-xs text-muted">Esta semana: {fmtMinutes(weekSec)} (tiempo activo en la web)</div>
        </Card>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Nivel estimado" value={stats.est ? `HSK ${stats.est}` : '—'} hint={stats.est ? 'según el vocabulario consolidado' : 'consolida el 80 % del HSK 1 para estimarlo'} />
        <Stat label="Palabras en estudio" value={stats.learned} hint={`${newToday}/${p.settings.newPerDay} nuevas hoy`} />
        <Stat label="Dominadas (4/4)" value={stats.mastered} hint={`${stats.weak} débiles`} />
        <Stat label="Repasos pendientes" value={due.length} hint={`${today?.reviews ?? 0} hechos hoy`} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Curso HSK 4</h2>
            <Link to="/course" className="text-sm text-muted underline">
              Ver unidades
            </Link>
          </div>
          <div className="text-3xl font-semibold">{Math.round(courseRatio * 100)} %</div>
          <ProgressBar className="mt-2" value={courseRatio} />
          <div className="mt-3 space-y-1 text-sm text-muted">
            <div>
              Vocabulario HSK 4: {stats.byLevel['4']?.learned ?? 0} / {stats.byLevel['4']?.total ?? 0}
            </div>
            <div>
              Gramática HSK 4: {g4done} / {g4.length} lecciones
            </div>
            <div>
              Unidad actual:{' '}
              <Link to={`/course/${unitNum}`} className="underline">
                {unitNum}. {currentUnit.u.titleEs}
              </Link>{' '}
              ({Math.round(currentUnit.pr.ratio * 100)} %)
            </div>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Vocabulario por nivel</h2>
          <div className="space-y-3">
            {['1', '2', '3', '4'].map((l) => {
              const b = stats.byLevel[l]
              return (
                <div key={l}>
                  <div className="flex justify-between text-sm">
                    <span>HSK {l}</span>
                    <span className="text-muted">
                      {b.learned} / {b.total}
                    </span>
                  </div>
                  <ProgressBar value={b.learned} max={b.total} />
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Próximos repasos</h2>
          <div className="flex h-32 items-end gap-2">
            {forecast.map((f, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs text-muted">{f.n}</span>
                <div className={cn('w-full rounded-t', i === 0 ? 'bg-gold' : 'bg-sage')} style={{ height: `${(f.n / maxF) * 80}px`, minHeight: 2 }} />
                <span className="text-xs text-muted">{f.label}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Precisión por habilidad (30 días)</h2>
          {Object.keys(acc).length === 0 ? (
            <p className="text-sm text-muted">Aún no hay ejercicios registrados.</p>
          ) : (
            <div className="space-y-2">
              {(Object.keys(SKILL_LABEL) as Skill[])
                .filter((k) => acc[k]?.t)
                .map((k) => {
                  const a = acc[k]!
                  return (
                    <div key={k}>
                      <div className="flex justify-between text-sm">
                        <span>{SKILL_LABEL[k]}</span>
                        <span className="text-muted">
                          {Math.round((a.c / a.t) * 100)} % · {a.t} ejercicios
                        </span>
                      </div>
                      <ProgressBar value={a.c} max={a.t} />
                    </div>
                  )
                })}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Actividad de la semana</h2>
          <div className="grid grid-cols-7 gap-2">
            {week.map((d) => {
              const v = p.days[d]?.xp ?? 0
              const pct = Math.min(1, v / p.settings.dailyGoal)
              return (
                <div key={d} className="text-center">
                  <div
                    className="mx-auto h-10 w-10 rounded-lg border border-line"
                    style={{ background: v ? `color-mix(in srgb, var(--color-sage) ${20 + pct * 80}%, transparent)` : undefined }}
                    title={`${v} ejercicios`}
                  />
                  <div className="mt-1 text-xs text-muted">{new Date(d + 'T12:00').toLocaleDateString('es-ES', { weekday: 'narrow' })}</div>
                </div>
              )
            })}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Palabras débiles</h2>
          {weakWords.length === 0 ? (
            <p className="text-sm text-muted">Ninguna por ahora.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {weakWords.map((w) => (
                <Link key={w!.id} to={`/vocab/${w!.id}`} className="rounded-lg bg-bad/10 px-3 py-1 hover:bg-bad/20">
                  <span className="hanzi text-lg">{w!.h}</span> <span className="text-xs text-muted">{w!.es}</span>
                </Link>
              ))}
            </div>
          )}
          {weakWords.length > 0 && (
            <Link to="/flashcards?deck=weak" className="mt-3 inline-block text-sm underline">
              Practicar palabras débiles
            </Link>
          )}
        </Card>
      </div>
    </div>
  )
}
