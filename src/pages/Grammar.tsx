import { CheckCircle2, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { normalizeEs } from '@/lib/answers'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'
import { Badge, Empty, Loading, PageHeader, Tabs, TextInput } from '@/components/ui'

type LevelTab = 'all' | '1' | '2' | '3' | '4'

export default function Grammar() {
  const grammar = useData('grammar')
  const done = useProgress((s) => s.grammar)
  const [level, setLevel] = useState<LevelTab>('4')
  const [q, setQ] = useState('')

  const points = useMemo(() => (grammar ?? []).filter((g) => g.lesson && ['1', '2', '3', '4'].includes(g.level)), [grammar])

  const filtered = useMemo(() => {
    const nq = normalizeEs(q)
    return points.filter((g) => {
      if (level !== 'all' && g.level !== level) return false
      if (!q.trim()) return true
      const l = g.lesson!
      return g.official.includes(q.trim()) || g.item.includes(q.trim()) || normalizeEs(l.title).includes(nq) || normalizeEs(l.structure).includes(nq)
    })
  }, [points, level, q])

  if (!grammar) return <Loading />

  const byLevel = new Map<string, typeof filtered>()
  for (const g of filtered) {
    if (!byLevel.has(g.level)) byLevel.set(g.level, [])
    byLevel.get(g.level)!.push(g)
  }
  const countDone = (lvl: string) => points.filter((g) => g.level === lvl && done[g.id]).length

  return (
    <div>
      <PageHeader
        title="Gramática"
        subtitle="Lecciones de los puntos gramaticales oficiales HSK 1–4, con explicaciones en español y ejercicios interactivos. Los niveles 5 en adelante no están incluidos."
      />
      <Tabs
        value={level}
        onChange={setLevel}
        tabs={[
          { id: '4', label: `HSK 4 (${countDone('4')}/${points.filter((g) => g.level === '4').length})` },
          { id: '3', label: `HSK 3 (${countDone('3')}/${points.filter((g) => g.level === '3').length})` },
          { id: '2', label: `HSK 2 (${countDone('2')}/${points.filter((g) => g.level === '2').length})` },
          { id: '1', label: `HSK 1 (${countDone('1')}/${points.filter((g) => g.level === '1').length})` },
          { id: 'all', label: 'Todos' },
        ]}
      />
      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar: 把, comparación, resultado…" className="pl-9" />
      </div>
      {filtered.length === 0 && <Empty>No hay lecciones que coincidan con la búsqueda.</Empty>}
      {[...byLevel.entries()].map(([lvl, list]) => (
        <section key={lvl} className="mb-8">
          {level === 'all' && <h2 className="mb-3 text-lg font-semibold">HSK {lvl}</h2>}
          <div className="grid gap-2 sm:grid-cols-2">
            {list.map((g) => {
              const r = done[g.id]
              return (
                <Link key={g.id} to={`/grammar/${g.id}`} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4 hover:border-muted">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{g.lesson!.title}</div>
                    <div className="mt-1 truncate text-sm text-muted">
                      {g.category} › {g.subcategory}
                    </div>
                  </div>
                  {r ? (
                    <Badge className="bg-ok/15 text-ok">
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      {r.correct}/{r.total}
                    </Badge>
                  ) : (
                    <Badge>Pendiente</Badge>
                  )}
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
