import { useMemo, useRef, useState } from 'react'
import { Button, Card, Loading, PageHeader, Select, Stat, cn } from '@/components/ui'
import { useData } from '@/lib/data'
import { DIMS, DIM_LABEL, masteryOf, MASTERY_COLOR, parseCardKey, type Mastery } from '@/lib/srs'
import { dayKey, exportState, lastNDays, SKILL_LABEL, streak, useProgress, type Skill } from '@/lib/store'
import { speak, useChineseVoices } from '@/lib/tts'
import { fmtMinutes } from './Dashboard'

const MASTERIES: Mastery[] = ['aprendiendo', 'débil', 'consolidando', 'dominado']

export default function Progress() {
  const p = useProgress()
  const grammar = useData('grammar')
  const stories = useData('stories')
  const dialogues = useData('dialogues')

  const dimStats = useMemo(() => {
    const m: Record<string, Record<Mastery, number>> = {}
    for (const d of DIMS) m[d] = { nuevo: 0, aprendiendo: 0, débil: 0, consolidando: 0, dominado: 0 }
    for (const [k, c] of Object.entries(p.cards)) m[parseCardKey(k).dim][masteryOf(c)]++
    return m
  }, [p.cards])

  const forecast = useMemo(() => {
    const out: { label: string; n: number }[] = []
    for (let i = 0; i < 14; i++) {
      const end = new Date()
      end.setHours(23, 59, 59, 999)
      end.setDate(end.getDate() + i)
      const start = new Date(end)
      start.setDate(start.getDate() - 1)
      const n = Object.values(p.cards).filter((c) => {
        const t = new Date(c.due).getTime()
        return i === 0 ? t <= end.getTime() : t > start.getTime() && t <= end.getTime()
      }).length
      out.push({ label: end.toLocaleDateString('es-ES', { day: 'numeric', month: 'numeric' }), n })
    }
    return out
  }, [p.cards])

  if (!grammar || !stories || !dialogues) return <Loading />

  const days84 = lastNDays(84)
  const totals = Object.values(p.days).reduce(
    (a, d) => {
      a.xp += d.xp
      a.sec += d.seconds
      a.reviews += d.reviews
      for (const [k, v] of Object.entries(d.skills)) {
        const s = (a.skills[k as Skill] ??= { c: 0, t: 0 })
        s.c += v.c
        s.t += v.t
      }
      return a
    },
    { xp: 0, sec: 0, reviews: 0, skills: {} as Partial<Record<Skill, { c: number; t: number }>> },
  )
  const maxF = Math.max(1, ...forecast.map((f) => f.n))
  const gl = grammar.filter((g) => g.lesson)

  return (
    <div>
      <PageHeader title="Progreso y ajustes" subtitle="Todos los datos se guardan solo en este navegador (localStorage). Haz copias de seguridad de vez en cuando." />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Ejercicios totales" value={totals.xp} />
        <Stat label="Tiempo total" value={fmtMinutes(totals.sec)} />
        <Stat label="Repasos SRS" value={totals.reviews} />
        <Stat label="Racha actual" value={`${streak(p.days)} d`} />
      </div>

      <Card className="mb-4">
        <h2 className="mb-3 font-semibold">Estado de las tarjetas por dimensión</h2>
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-xs sm:text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-1 font-medium">Dimensión</th>
                {MASTERIES.map((m) => (
                  <th key={m} className="py-1 font-medium">
                    <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] sm:px-2 sm:text-xs', MASTERY_COLOR[m])}>{m}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DIMS.map((d) => (
                <tr key={d} className="border-t border-line">
                  <td className="py-2">{DIM_LABEL[d]}</td>
                  {MASTERIES.map((m) => (
                    <td key={m} className="py-2">
                      {dimStats[d][m] + (m === 'aprendiendo' ? dimStats[d].nuevo : 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">«Dominado» exige estabilidad FSRS ≥ 21 días y 3 aciertos seguidos; cada dimensión progresa por separado.</p>
      </Card>

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Previsión de repasos (14 días)</h2>
          <div className="flex h-36 items-end gap-1">
            {forecast.map((f, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-muted">{f.n || ''}</span>
                <div className={cn('w-full rounded-t', i === 0 ? 'bg-gold' : 'bg-sage')} style={{ height: `${(f.n / maxF) * 90}px`, minHeight: 2 }} />
                <span className="text-[10px] text-muted">{f.label}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Actividad (12 semanas)</h2>
          <div className="grid grid-flow-col grid-rows-7 gap-1" style={{ gridTemplateColumns: 'repeat(12, minmax(0, 1fr))' }}>
            {days84.map((d) => {
              const v = p.days[d]?.xp ?? 0
              const pct = Math.min(1, v / p.settings.dailyGoal)
              return (
                <div
                  key={d}
                  title={`${d}: ${v} ejercicios`}
                  className="aspect-square rounded-sm border border-line"
                  style={{ background: v ? `color-mix(in srgb, var(--color-sage) ${20 + pct * 80}%, transparent)` : undefined }}
                />
              )
            })}
          </div>
        </Card>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Precisión total por habilidad</h2>
          {(Object.keys(SKILL_LABEL) as Skill[]).map((k) => {
            const a = totals.skills[k]
            return (
              <div key={k} className="flex justify-between border-b border-line py-1.5 text-sm last:border-0">
                <span>{SKILL_LABEL[k]}</span>
                <span className="text-muted">{a?.t ? `${Math.round((a.c / a.t) * 100)} % de ${a.t}` : 'sin datos'}</span>
              </div>
            )
          })}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Contenido completado</h2>
          <div className="space-y-1.5 text-sm">
            <Row label="Lecciones de gramática" v={`${gl.filter((g) => p.grammar[g.id]).length} / ${gl.length}`} />
            <Row label="Lecturas" v={`${stories.filter((s) => p.reading[s.id]).length} / ${stories.length}`} />
            <Row label="Diálogos" v={`${dialogues.filter((d) => p.listening[d.id]).length} / ${dialogues.length}`} />
            <Row label="Tareas de escritura" v={String(Object.keys(p.writing).length)} />
            <Row label="Caracteres practicados" v={String(Object.keys(p.chars).length)} />
            <Row label="Ejercicios hoy" v={String(p.days[dayKey()]?.xp ?? 0)} />
          </div>
        </Card>
      </div>

      <SettingsCard />
    </div>
  )
}

function Row({ label, v }: { label: string; v: string }) {
  return (
    <div className="flex justify-between border-b border-line py-1 last:border-0">
      <span>{label}</span>
      <span className="text-muted">{v}</span>
    </div>
  )
}

function SettingsCard() {
  const settings = useProgress((s) => s.settings)
  const setSettings = useProgress((s) => s.setSettings)
  const importState = useProgress((s) => s.importState)
  const reset = useProgress((s) => s.reset)
  const voices = useChineseVoices()
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  const num = (k: 'newPerDay' | 'reviewLimit' | 'dailyGoal', label: string, min: number, max: number) => (
    <label className="flex items-center justify-between gap-3 text-sm">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={settings[k]}
        onChange={(e) => setSettings({ [k]: Math.max(min, Math.min(max, Number(e.target.value) || min)) })}
        className="w-24 rounded-lg border border-line bg-surface px-2 py-1 text-right"
      />
    </label>
  )

  return (
    <Card>
      <h2 className="mb-4 font-semibold">Ajustes</h2>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {num('newPerDay', 'Palabras nuevas por día', 1, 100)}
          {num('reviewLimit', 'Máximo de repasos por sesión', 10, 1000)}
          {num('dailyGoal', 'Objetivo diario (ejercicios)', 5, 500)}
          <label className="flex items-center justify-between gap-3 text-sm">
            Tarjetas de audio en el repaso
            <input type="checkbox" checked={settings.audioCards} onChange={(e) => setSettings({ audioCards: e.target.checked })} className="h-4 w-4" />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            Tema
            <Select
              value={settings.theme}
              onChange={(v) => setSettings({ theme: v })}
              options={[
                { value: 'system', label: 'Según el sistema' },
                { value: 'light', label: 'Claro' },
                { value: 'dark', label: 'Oscuro' },
              ]}
            />
          </label>
        </div>
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-3 text-sm">
            Voz china
            {voices.length ? (
              <Select
                value={settings.voiceURI}
                onChange={(v) => setSettings({ voiceURI: v })}
                options={[{ value: '', label: 'Automática' }, ...voices.map((v) => ({ value: v.voiceURI, label: `${v.name} (${v.lang})` }))]}
                className="max-w-56"
              />
            ) : (
              <span className="text-warn">No hay voces chinas en este navegador</span>
            )}
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            Velocidad de voz: {settings.ttsRate.toFixed(2)}
            <input type="range" min={0.5} max={1.2} step={0.05} value={settings.ttsRate} onChange={(e) => setSettings({ ttsRate: Number(e.target.value) })} />
          </label>
          <Button size="sm" onClick={() => speak('你好，欢迎使用这个网站。我们一起学习汉语吧！')} disabled={!voices.length}>
            Probar voz
          </Button>
        </div>
      </div>

      <div className="mt-6 border-t border-line pt-4">
        <h3 className="mb-2 text-sm font-semibold">Copia de seguridad</h3>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              const blob = new Blob([exportState()], { type: 'application/json' })
              const a = document.createElement('a')
              a.href = URL.createObjectURL(blob)
              a.download = `chinese-mastery-${dayKey()}.json`
              a.click()
              URL.revokeObjectURL(a.href)
            }}
          >
            Exportar progreso
          </Button>
          <Button onClick={() => file.current?.click()}>Importar progreso</Button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try {
                importState(JSON.parse(await f.text()))
                setMsg('Progreso importado correctamente.')
              } catch (err) {
                setMsg(`Error al importar: ${(err as Error).message}`)
              }
              e.target.value = ''
            }}
          />
          <Button
            variant="ghost"
            className="text-bad"
            onClick={() => {
              if (confirm('¿Borrar TODO tu progreso? Esta acción no se puede deshacer. Exporta una copia antes si la quieres conservar.')) {
                reset()
                setMsg('Progreso borrado.')
              }
            }}
          >
            Borrar todo el progreso
          </Button>
        </div>
        {msg && <p className="mt-2 text-sm text-muted">{msg}</p>}
      </div>
    </Card>
  )
}
