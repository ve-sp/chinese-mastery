import { CheckCircle2, Eye, Play, RefreshCw, SkipForward } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Toggle } from '@/components/ChineseText'
import { AudioButton, Badge, Button, Card, Feedback, Loading, PageHeader, Select, TextInput, TtsWarning, cn } from '@/components/ui'
import { normalizeZh, shuffle } from '@/lib/answers'
import { useData } from '@/lib/data'
import { toPinyin } from '@/lib/segment'
import { useProgress } from '@/lib/store'
import { speak, useTtsAvailable } from '@/lib/tts'
import type { PronunciationData, WritingData } from '@/lib/types'

type Tab = 'dialogues' | 'dictation' | 'pairs' | 'shadowing'

export default function Listening() {
  const [tab, setTab] = useState<Tab>('dialogues')
  const tts = useTtsAvailable()
  return (
    <div>
      <PageHeader title="Comprensión auditiva" subtitle="Diálogos HSK 4, dictados, pares mínimos y práctica en sombra con la voz del navegador." />
      <TtsWarning />
      <div className="mb-5 flex flex-wrap gap-1 border-b border-line">
        {(
          [
            ['dialogues', 'Diálogos'],
            ['dictation', 'Dictado'],
            ['pairs', 'Pares mínimos'],
            ['shadowing', 'Práctica en sombra'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn('-mb-px border-b-2 px-3 py-2 text-sm font-medium', tab === id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink')}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'dialogues' && <Dialogues />}
      {tab !== 'dialogues' && !tts && (
        <Card>
          <p className="font-medium">Ejercicio no disponible</p>
          <p className="mt-1 text-sm text-muted">Este ejercicio necesita una voz en chino mandarín en el navegador, y no se ha encontrado ninguna.</p>
        </Card>
      )}
      {tab === 'dictation' && tts && <Dictation />}
      {tab === 'pairs' && tts && <MinimalPairs />}
      {tab === 'shadowing' && tts && <Shadowing />}
    </div>
  )
}

function Dialogues() {
  const dialogues = useData('dialogues')
  const results = useProgress((s) => s.listening)
  const navigate = useNavigate()
  if (!dialogues) return <Loading />
  const done = dialogues.filter((d) => results[d.id]).length
  return (
    <div>
      <p className="mb-4 text-sm text-muted">
        {done} de {dialogues.length} diálogos completados. Cada diálogo corresponde a una unidad del curso HSK 4.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {dialogues.map((d) => {
          const r = results[d.id]
          return (
            <Card key={d.id} onClick={() => navigate(`/listening/${d.id}`)}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-muted">Unidad {d.unit}</div>
                  <div className="font-medium">{d.titleEs}</div>
                </div>
                {r && <CheckCircle2 className="h-5 w-5 shrink-0 text-ok" aria-label="Completado" />}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge>HSK {d.level}</Badge>
                <Badge>{d.lines.length} frases</Badge>
                <Badge>{d.questions.length} preguntas</Badge>
                {r && (
                  <Badge className="bg-ok/15 text-ok">
                    Mejor: {r.correct}/{r.total}
                  </Badge>
                )}
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Dictation
// ---------------------------------------------------------------------------

/** Marks which characters of `expected` appear (in order) in `actual`, via LCS. */
function lcsMatch(expected: string[], actual: string[]): boolean[] {
  const n = expected.length
  const m = actual.length
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) dp[i][j] = expected[i] === actual[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const ok = new Array<boolean>(n).fill(false)
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (expected[i] === actual[j]) {
      ok[i] = true
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++
    else j++
  }
  return ok
}

function Dictation() {
  const writing = useData('writing')
  if (!writing) return <Loading />
  return <DictationInner items={writing.dictation} />
}

function DictationInner({ items }: { items: WritingData['dictation'] }) {
  const record = useProgress((s) => s.record)
  const [level, setLevel] = useState<'all' | '3' | '4'>('4')
  const pool = useMemo(() => shuffle(items.filter((d) => level === 'all' || d.level === level)), [items, level])
  const [pos, setPos] = useState(0)
  const [value, setValue] = useState('')
  const [checked, setChecked] = useState<null | { ok: boolean; marks: boolean[]; score: number }>(null)
  const [stats, setStats] = useState({ c: 0, t: 0 })
  const item = pool[pos % pool.length]
  if (!item) return null

  const target = [...normalizeZh(item.zh)]
  const check = () => {
    if (!value.trim() || checked) return
    const actual = [...normalizeZh(value)]
    const marks = lcsMatch(target, actual)
    const hits = marks.filter(Boolean).length
    const ok = hits === target.length && actual.length === target.length
    setChecked({ ok, marks, score: Math.round((hits / target.length) * 100) })
    setStats((s) => ({ c: s.c + (ok ? 1 : 0), t: s.t + 1 }))
    record('listening', ok ? 1 : 0, 1)
  }
  const next = () => {
    setPos((p) => p + 1)
    setValue('')
    setChecked(null)
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select
          value={level}
          onChange={(v) => {
            setLevel(v)
            setPos(0)
            setValue('')
            setChecked(null)
          }}
          options={[
            { value: '4', label: 'HSK 4' },
            { value: '3', label: 'HSK 3' },
            { value: 'all', label: 'HSK 3 y 4' },
          ]}
        />
        <span className="text-sm text-muted">
          Frase {(pos % pool.length) + 1} de {pool.length} · sesión: {stats.c}/{stats.t} correctas
        </span>
      </div>
      <Card>
        <p className="mb-3 text-sm text-muted">Escucha la frase y escríbela en caracteres chinos (puedes usar el teclado chino de tu sistema). La puntuación no cuenta.</p>
        <div className="mb-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => speak(item.zh)}>
            <Play className="h-4 w-4" /> Escuchar
          </Button>
          <Button onClick={() => speak(item.zh, { rate: 0.6 })}>
            <Play className="h-4 w-4" /> Lento
          </Button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            check()
          }}
          className="flex gap-2"
        >
          <TextInput value={value} onChange={(e) => setValue(e.target.value)} disabled={!!checked} placeholder="Escribe lo que oyes…" className="hanzi-sans text-lg" />
          <Button type="submit" variant="primary" disabled={!!checked || !value.trim()}>
            Comprobar
          </Button>
        </form>
        {checked && (
          <Feedback ok={checked.ok} title={checked.ok ? '¡Correcto!' : `Casi: ${checked.score} % de los caracteres`}>
            <p className="hanzi-sans mt-1 text-xl tracking-wide">
              {target.map((c, i) => (
                <span key={i} className={checked.marks[i] ? 'text-ok' : 'rounded bg-bad/20 text-bad'}>
                  {c}
                </span>
              ))}
            </p>
            <p className="mt-1 text-muted">{toPinyin(item.zh)}</p>
            <p className="mt-1">{item.es}</p>
            {!checked.ok && <p className="mt-1 text-xs text-muted">En rojo, los caracteres que faltan o no coinciden.</p>}
          </Feedback>
        )}
        <div className="mt-4 flex gap-2">
          {checked ? (
            <Button variant="primary" onClick={next}>
              Siguiente <SkipForward className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="ghost" onClick={next}>
              Saltar
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Minimal pairs
// ---------------------------------------------------------------------------

const CONTRAST_LABEL: Record<string, string> = {
  initial: 'inicial',
  final: 'final',
  tone: 'tono',
}

function MinimalPairs() {
  const pron = useData('pronunciation')
  if (!pron) return <Loading />
  return <MinimalPairsInner pairs={pron.minimalPairs} />
}

function MinimalPairsInner({ pairs }: { pairs: PronunciationData['minimalPairs'] }) {
  const record = useProgress((s) => s.record)
  const [contrast, setContrast] = useState<string>('all')
  const contrasts = useMemo(() => [...new Set(pairs.map((p) => p.contrast))], [pairs])
  const pool = useMemo(() => shuffle(pairs.filter((p) => contrast === 'all' || p.contrast === contrast)), [pairs, contrast])
  const [pos, setPos] = useState(0)
  const [target, setTarget] = useState<'a' | 'b'>(() => (Math.random() < 0.5 ? 'a' : 'b'))
  const [picked, setPicked] = useState<'a' | 'b' | null>(null)
  const [stats, setStats] = useState({ c: 0, t: 0 })
  const pair = pool[pos % pool.length]
  if (!pair) return null

  const next = () => {
    setPos((p) => p + 1)
    setTarget(Math.random() < 0.5 ? 'a' : 'b')
    setPicked(null)
  }
  const pick = (k: 'a' | 'b') => {
    if (picked) return
    setPicked(k)
    const ok = k === target
    setStats((s) => ({ c: s.c + (ok ? 1 : 0), t: s.t + 1 }))
    record('listening', ok ? 1 : 0, 1)
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select
          value={contrast}
          onChange={(v) => {
            setContrast(v)
            setPos(0)
            setPicked(null)
          }}
          options={[{ value: 'all', label: 'Todos los contrastes' }, ...contrasts.map((c) => ({ value: c, label: `Contraste de ${CONTRAST_LABEL[c] ?? c}` }))]}
        />
        <span className="text-sm text-muted">
          Sesión: {stats.c}/{stats.t} correctas
        </span>
      </div>
      <Card>
        <p className="mb-3 text-sm text-muted">
          Escucha y elige qué sílaba has oído. Contraste: <strong>{CONTRAST_LABEL[pair.contrast] ?? pair.contrast}</strong>.
        </p>
        <div className="mb-5 flex gap-2">
          <Button variant="primary" onClick={() => speak(pair[target].zh)}>
            <Play className="h-4 w-4" /> Escuchar
          </Button>
          <Button onClick={() => speak(pair[target].zh, { rate: 0.6 })}>
            <RefreshCw className="h-4 w-4" /> Repetir lento
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(['a', 'b'] as const).map((k) => {
            const item = pair[k]
            return (
              <button
                key={k}
                onClick={() => pick(k)}
                disabled={!!picked}
                className={cn(
                  'rounded-xl border p-4 text-center',
                  !picked && 'border-line hover:bg-surface-2',
                  picked && k === target && 'border-ok bg-ok/10',
                  picked === k && k !== target && 'border-bad bg-bad/10',
                  picked && picked !== k && k !== target && 'border-line opacity-60',
                )}
              >
                <div className="text-2xl font-medium">{item.pinyin}</div>
                <div className="hanzi mt-1 text-xl">{item.zh}</div>
                {picked && <div className="mt-1 text-sm text-muted">{item.es}</div>}
              </button>
            )
          })}
        </div>
        {picked && (
          <>
            <Feedback ok={picked === target}>
              Has oído <strong>{pair[target].pinyin}</strong> ({pair[target].zh}). Escucha las dos para compararlas:
              <span className="ml-2 inline-flex gap-1 align-middle">
                <AudioButton text={pair.a.zh} size="sm" label={pair.a.pinyin} />
                <AudioButton text={pair.b.zh} size="sm" label={pair.b.pinyin} />
              </span>
            </Feedback>
            <Button variant="primary" className="mt-4" onClick={next}>
              Siguiente <SkipForward className="h-4 w-4" />
            </Button>
          </>
        )}
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Shadowing
// ---------------------------------------------------------------------------

function Shadowing() {
  const pron = useData('pronunciation')
  const [level, setLevel] = useState<string>('4')
  const [revealed, setRevealed] = useState<Set<string>>(new Set())
  const [showPinyin, setShowPinyin] = useState(true)
  const record = useProgress((s) => s.record)
  if (!pron) return <Loading />
  const levels = [...new Set(pron.shadowing.map((s) => s.level))].sort()
  const list = pron.shadowing.filter((s) => level === 'all' || s.level === level)

  return (
    <div>
      <div className="mb-3 rounded-lg border border-line bg-surface-2 px-4 py-3 text-sm">
        <strong>Cómo practicar:</strong> escucha la frase, pausa y repítela en voz alta imitando el ritmo y los tonos. Después muestra el texto para comprobar.
        <span className="mt-1 block text-muted">El reconocimiento de voz no está disponible: la app no evalúa tu pronunciación.</span>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select value={level} onChange={setLevel} options={[...levels.map((l) => ({ value: l, label: `HSK ${l}` })), { value: 'all', label: 'Todos' }]} />
        <Toggle on={showPinyin} onClick={() => setShowPinyin((v) => !v)} label="Pinyin al mostrar" />
      </div>
      <div className="space-y-3">
        {list.map((s) => {
          const open = revealed.has(s.id)
          return (
            <Card key={s.id}>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="primary" onClick={() => speak(s.zh)}>
                  <Play className="h-4 w-4" /> Escuchar
                </Button>
                <Button size="sm" onClick={() => speak(s.zh, { rate: 0.6 })}>
                  Lento
                </Button>
                {!open && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRevealed((prev) => new Set(prev).add(s.id))
                      record('listening', 1, 1)
                    }}
                  >
                    <Eye className="h-4 w-4" /> Ya lo he repetido: mostrar texto
                  </Button>
                )}
              </div>
              {open && (
                <div className="mt-3 animate-fade-in">
                  <p className="hanzi-sans text-xl">{s.zh}</p>
                  {showPinyin && <p className="text-sm text-muted">{toPinyin(s.zh)}</p>}
                  <p className="mt-1 text-sm">{s.es}</p>
                </div>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
