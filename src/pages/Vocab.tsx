import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AudioButton, Badge, Button, Card, Empty, Loading, PageHeader, Select, TextInput, cn } from '@/components/ui'
import { normalizeEs } from '@/lib/answers'
import { unitOfWord, useData } from '@/lib/data'
import { cardKey, DIMS, DIM_LABEL, masteryOf, MASTERY_COLOR } from '@/lib/srs'
import { useProgress } from '@/lib/store'
import type { Word } from '@/lib/types'

const PAGE = 60

function barePinyin(p: string) {
  return p
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z]/gi, '')
    .toLowerCase()
    .replace(/v/g, 'u')
}

export function matchWord(w: Word, q: string): boolean {
  if (!q) return true
  if (/\p{Script=Han}/u.test(q)) return w.h.includes(q)
  const nq = normalizeEs(q)
  const pq = barePinyin(q.replace(/[1-5]/g, ''))
  return (
    (pq.length > 0 && barePinyin(w.p).startsWith(pq)) ||
    normalizeEs(w.es).includes(nq) ||
    w.esAlt.some((a) => normalizeEs(a).includes(nq))
  )
}

export default function Vocab() {
  const words = useData('hsk-core')
  const course = useData('course')
  const cards = useProgress((s) => s.cards)
  const learned = useProgress((s) => s.learned)
  const introduceWord = useProgress((s) => s.introduceWord)
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const level = params.get('lvl') ?? 'all'
  const unit = params.get('unit') ?? 'all'
  const status = params.get('st') ?? 'all'
  const [page, setPage] = useState(0)

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (!v || v === 'all') p.delete(k)
    else p.set(k, v)
    if (k === 'lvl' && v !== '4') p.delete('unit')
    setParams(p, { replace: true })
    setPage(0)
  }

  const filtered = useMemo(() => {
    if (!words || !course) return []
    const unitOf = unitOfWord(course.units)
    return words.filter((w) => {
      if (level !== 'all' && w.lvl !== level) return false
      if (unit !== 'all' && String(unitOf.get(w.seq)) !== unit) return false
      if (status === 'new' && learned[w.id]) return false
      if (status === 'learned' && !learned[w.id]) return false
      if (status === 'weak' && !DIMS.some((d) => masteryOf(cards[cardKey(w.id, d)]) === 'débil')) return false
      if (status === 'mastered' && !DIMS.every((d) => masteryOf(cards[cardKey(w.id, d)]) === 'dominado')) return false
      return matchWord(w, q.trim())
    })
  }, [words, course, level, unit, status, q, learned, cards])

  if (!words || !course) return <Loading />
  const shown = filtered.slice(page * PAGE, (page + 1) * PAGE)
  const pages = Math.ceil(filtered.length / PAGE)

  return (
    <div>
      <PageHeader title="Vocabulario HSK 1–4" subtitle={`${words.length} palabras del programa oficial HSK 3.0 con traducción al español.`}>
        <Link to="/flashcards">
          <Button>Tarjetas</Button>
        </Link>
      </PageHeader>
      <Card className="mb-4">
        <div className="flex flex-wrap gap-2">
          <TextInput className="min-w-56 flex-1" placeholder="Buscar por hanzi, pinyin (hao, nihao) o español…" value={q} onChange={(e) => set('q', e.target.value)} />
          <Select
            value={level}
            onChange={(v) => set('lvl', v)}
            options={[{ value: 'all', label: 'Todos los niveles' }, ...['1', '2', '3', '4'].map((l) => ({ value: l, label: `HSK ${l}` }))]}
          />
          {level === '4' && (
            <Select
              value={unit}
              onChange={(v) => set('unit', v)}
              options={[{ value: 'all', label: 'Todas las unidades' }, ...course.units.map((u) => ({ value: String(u.unit), label: `U${u.unit} · ${u.titleEs}` }))]}
            />
          )}
          <Select
            value={status}
            onChange={(v) => set('st', v)}
            options={[
              { value: 'all', label: 'Todas' },
              { value: 'new', label: 'No estudiadas' },
              { value: 'learned', label: 'En estudio' },
              { value: 'weak', label: 'Débiles' },
              { value: 'mastered', label: 'Dominadas (4/4)' },
            ]}
          />
        </div>
        <div className="mt-2 text-sm text-muted">{filtered.length} resultados</div>
      </Card>

      {filtered.length === 0 ? (
        <Empty>Ninguna palabra coincide con la búsqueda.</Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {shown.map((w) => (
            <div key={w.id} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0 hover:bg-surface-2">
              <Link to={`/vocab/${w.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                <span className="hanzi w-24 shrink-0 text-2xl">{w.h}</span>
                <span className="w-28 shrink-0 text-sm">{w.p}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted">{w.es}</span>
              </Link>
              <Badge>HSK {w.lvl}</Badge>
              <div className="hidden gap-1 sm:flex" title="Significado · Pinyin · Escritura · Audio">
                {DIMS.map((d) => {
                  const m = masteryOf(cards[cardKey(w.id, d)])
                  return <span key={d} title={`${DIM_LABEL[d]}: ${m}`} className={cn('h-2.5 w-2.5 rounded-full', MASTERY_COLOR[m].split(' ')[0])} />
                })}
              </div>
              <AudioButton text={w.h} size="sm" />
              {!learned[w.id] ? (
                <Button size="sm" variant="ghost" title="Añadir al repaso" onClick={() => introduceWord(w.id)}>
                  + Estudiar
                </Button>
              ) : (
                <span className="w-[74px] text-center text-xs text-ok">en estudio</span>
              )}
            </div>
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Anterior
          </Button>
          <span className="text-muted">
            Página {page + 1} de {pages}
          </span>
          <Button size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
            Siguiente
          </Button>
        </div>
      )}
    </div>
  )
}
