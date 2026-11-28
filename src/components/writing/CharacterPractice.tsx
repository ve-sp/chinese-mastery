import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { HanziCanvas, strokeCount, type HanziMode } from '@/components/HanziCanvas'
import { AudioButton, Badge, Button, Card, Feedback, Loading, Select, cn } from '@/components/ui'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'

type ListId = 'w-1-2' | 'w-3' | 'w-4' | 'r-1' | 'r-2' | 'r-3' | 'r-4'

const LISTS: { value: ListId; label: string }[] = [
  { value: 'w-1-2', label: 'Escritura HSK 1–2' },
  { value: 'w-3', label: 'Escritura HSK 3' },
  { value: 'w-4', label: 'Escritura HSK 4' },
  { value: 'r-1', label: 'Reconocimiento HSK 1' },
  { value: 'r-2', label: 'Reconocimiento HSK 2' },
  { value: 'r-3', label: 'Reconocimiento HSK 3' },
  { value: 'r-4', label: 'Reconocimiento HSK 4' },
]

const MODE_LABEL: Record<HanziMode, string> = {
  view: 'Carácter',
  animate: 'Animación',
  guided: 'Práctica guiada',
  quiz: 'De memoria',
}

export function CharacterPractice() {
  const hc = useData('hsk-characters')
  const chars = useData('characters')
  const words = useData('hsk-core')
  const practiced = useProgress((s) => s.chars)
  const practiceChar = useProgress((s) => s.practiceChar)

  const [params] = useSearchParams()
  const initialChar = params.get('char')
  const [list, setList] = useState<ListId>('w-4')
  const [onlyNew, setOnlyNew] = useState(false)
  const [current, setCurrent] = useState<string | null>(initialChar)

  // Opened from a link like /writing?tab=chars&char=敢: show the list that contains it.
  useEffect(() => {
    if (!hc || !initialChar) return
    const found = LISTS.find(({ value }) => {
      const [kind, ...lv] = value.split('-')
      return ((kind === 'w' ? hc.writing : hc.recognition)[lv.join('-')] ?? []).includes(initialChar)
    })
    if (found) setList(found.value)
  }, [hc, initialChar])
  const [mode, setMode] = useState<HanziMode>('animate')
  const [runId, setRunId] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [result, setResult] = useState<number | null>(null)
  const [strokes, setStrokes] = useState(0)

  const all = useMemo(() => {
    if (!hc) return []
    const [kind, ...lv] = list.split('-')
    const level = lv.join('-')
    return (kind === 'w' ? hc.writing[level] : hc.recognition[level]) ?? []
  }, [hc, list])
  const visible = onlyNew ? all.filter((c) => !practiced[c]) : all

  useEffect(() => {
    if (!current) return
    let alive = true
    strokeCount(current).then((n) => alive && setStrokes(n))
    return () => {
      alive = false
    }
  }, [current])

  const select = (c: string, m: HanziMode = 'animate') => {
    setCurrent(c)
    setMode(m)
    setRunId((x) => x + 1)
    setMistakes(0)
    setResult(null)
  }

  const changeMode = (m: HanziMode) => {
    setMode(m)
    setRunId((x) => x + 1)
    setMistakes(0)
    setResult(null)
  }

  const next = () => {
    if (!current) return
    const src = visible.length ? visible : all
    const i = src.indexOf(current)
    const n = src[(i + 1) % src.length] ?? src[0]
    if (n) select(n, mode === 'view' ? 'animate' : mode)
  }

  const practiceUnpracticed = () => {
    const first = all.find((c) => !practiced[c] && c !== current)
    if (first) {
      setOnlyNew(true)
      select(first, 'guided')
    }
  }

  if (!hc || !chars || !words) return <Loading />

  const info = current ? chars[current] : undefined
  const related = current ? words.filter((w) => w.h.includes(current)).slice(0, 12) : []
  const doneCount = all.filter((c) => practiced[c]).length
  const remaining = all.length - doneCount

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={list} onChange={(v) => setList(v)} options={LISTS} />
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />
          Solo no practicados
        </label>
        <span className="text-sm text-muted">
          {doneCount} / {all.length} practicados
        </span>
        <Button size="sm" onClick={practiceUnpracticed} disabled={remaining === 0}>
          Practicar no practicados
        </Button>
      </div>

      {current && (
        <Card className="grid gap-6 md:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-3">
            <HanziCanvas
              key={current}
              char={current}
              mode={mode}
              size={260}
              runId={runId}
              onMistake={(t) => setMistakes(t)}
              onComplete={(m) => {
                setResult(m)
                practiceChar(current, m)
              }}
            />
            <div className="text-sm text-muted">
              {MODE_LABEL[mode]}
              {(mode === 'guided' || mode === 'quiz') && result === null && ` · errores: ${mistakes}`}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" variant={mode === 'animate' ? 'primary' : 'secondary'} onClick={() => changeMode('animate')}>
                Animación
              </Button>
              <Button size="sm" onClick={() => setRunId((x) => x + 1)} disabled={mode !== 'animate'}>
                Repetir
              </Button>
              <Button size="sm" variant={mode === 'guided' ? 'primary' : 'secondary'} onClick={() => changeMode('guided')}>
                Práctica guiada
              </Button>
              <Button size="sm" variant={mode === 'quiz' ? 'primary' : 'secondary'} onClick={() => changeMode('quiz')}>
                De memoria
              </Button>
              <Button size="sm" onClick={() => changeMode(mode === 'animate' || mode === 'view' ? 'guided' : mode)}>
                Reintentar
              </Button>
            </div>
            {result !== null && (
              <Feedback ok={result <= 2} title={result === 0 ? '¡Perfecto!' : result <= 2 ? '¡Bien hecho!' : 'Completado con errores'}>
                Has cometido {result} {result === 1 ? 'error' : 'errores'}.{' '}
                {result > 2 && 'Vuelve a mirar la animación y repite la práctica.'}
              </Feedback>
            )}
            <Button variant="primary" onClick={next}>
              Siguiente carácter
            </Button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="hanzi text-5xl">{current}</span>
              <AudioButton text={current} />
              {practiced[current] && <Badge className="bg-ok/20 text-ok">Practicado ×{practiced[current].practiced}</Badge>}
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted">Pinyin</dt>
              <dd>{info?.py.join(', ') || '—'}</dd>
              <dt className="text-muted">Trazos</dt>
              <dd>{strokes || info?.sc || '—'}</dd>
              <dt className="text-muted">Radical</dt>
              <dd className="hanzi">{info?.rad || '—'}</dd>
              <dt className="text-muted">Descomposición</dt>
              <dd className="hanzi">{info?.dec && info.dec !== '？' ? info.dec : '—'}</dd>
              <dt className="text-muted">Definición (inglés)</dt>
              <dd>{info?.def || '—'}</dd>
              {info?.ety && (
                <>
                  <dt className="text-muted">Pista etimológica (inglés)</dt>
                  <dd>{info.ety}</dd>
                </>
              )}
            </dl>
            {related.length > 0 && (
              <div>
                <div className="mb-1 text-sm font-medium">Palabras HSK con este carácter</div>
                <ul className="grid gap-1 text-sm sm:grid-cols-2">
                  {related.map((w) => (
                    <li key={w.id}>
                      <Link to={`/vocab/${w.id}`} className="hover:underline">
                        <span className="hanzi-sans mr-1.5">{w.h}</span>
                        <span className="text-muted">{w.p}</span> · {w.es} <span className="text-xs text-muted">(HSK {w.lvl})</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>
      )}

      {!current && <p className="text-sm text-muted">Elige un carácter para ver su orden de trazos y practicarlo.</p>}

      <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-12 md:grid-cols-16">
        {visible.map((c) => (
          <button
            key={c}
            onClick={() => select(c)}
            className={cn(
              'hanzi relative aspect-square rounded-lg border text-xl hover:border-muted',
              c === current ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface',
            )}
          >
            {c}
            {practiced[c] && c !== current && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-ok" />}
          </button>
        ))}
      </div>
      {visible.length === 0 && <p className="text-sm text-muted">Has practicado todos los caracteres de esta lista.</p>}
    </div>
  )
}
