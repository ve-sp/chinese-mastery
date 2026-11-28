import { useMemo, useState } from 'react'
import { Badge, Button, Card, Feedback, Loading, Select, TextInput } from '@/components/ui'
import { checkZh, keywordHits, shuffle } from '@/lib/answers'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'

interface Item {
  id: string
  level: string
  /** Shown to the learner. */
  prompt: string
  promptIsZh: boolean
  answer: string
  accept: string[]
  keywords: string[]
  explanation?: string
}

type LevelFilter = 'all' | '3' | '4'

function Drill({ items, kind }: { items: Item[]; kind: 'translation' | 'correction' }) {
  const record = useProgress((s) => s.record)
  const [level, setLevel] = useState<LevelFilter>('4')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const list = useMemo(() => shuffle(items.filter((i) => level === 'all' || i.level === level), seed), [items, level, seed])
  const [idx, setIdx] = useState(0)
  const [input, setInput] = useState('')
  const [checked, setChecked] = useState<null | boolean>(null)
  const [overridden, setOverridden] = useState(false)
  const [score, setScore] = useState({ c: 0, t: 0 })

  const item = list[idx % Math.max(1, list.length)]

  const reset = () => {
    setInput('')
    setChecked(null)
    setOverridden(false)
  }

  const check = () => {
    if (!item || !input.trim()) return
    const ok = checkZh(input, [item.answer, ...item.accept])
    setChecked(ok)
    record('writing', ok ? 1 : 0, 1)
    setScore((s) => ({ c: s.c + (ok ? 1 : 0), t: s.t + 1 }))
  }

  const override = () => {
    setOverridden(true)
    setScore((s) => ({ ...s, c: s.c + 1 }))
  }

  const next = () => {
    reset()
    if (idx + 1 >= list.length) {
      setSeed(Math.floor(Math.random() * 1e9))
      setIdx(0)
    } else setIdx(idx + 1)
  }

  const hits = item && checked === false ? keywordHits(input, item.keywords) : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={level}
          onChange={(v) => {
            setLevel(v)
            setIdx(0)
            reset()
          }}
          options={[
            { value: '4', label: 'HSK 4' },
            { value: '3', label: 'HSK 3' },
            { value: 'all', label: 'HSK 3 y 4' },
          ]}
        />
        <span className="text-sm text-muted">
          Frase {Math.min(idx + 1, list.length)} de {list.length} · aciertos en esta sesión: {score.c}/{score.t}
        </span>
      </div>
      {!item ? (
        <p className="text-muted">No hay ejercicios para este nivel.</p>
      ) : (
        <Card>
          <div className="mb-1 flex items-center gap-2 text-sm text-muted">
            <Badge>HSK {item.level}</Badge>
            {kind === 'translation' ? 'Traduce al chino:' : 'Esta frase tiene un error. Escríbela corregida:'}
          </div>
          <p className={item.promptIsZh ? 'hanzi-sans text-2xl' : 'text-xl'}>{item.prompt}</p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (checked === null) check()
              else next()
            }}
          >
            <TextInput
              lang="zh-CN"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe en chino (caracteres simplificados)"
              className="hanzi-sans text-lg"
              disabled={checked !== null}
              autoFocus
            />
            {checked === null ? (
              <Button variant="primary" type="submit" disabled={!input.trim()}>
                Comprobar
              </Button>
            ) : (
              <Button variant="primary" type="submit">
                Siguiente
              </Button>
            )}
          </form>
          {checked !== null && (
            <Feedback ok={checked || overridden} title={checked ? '¡Correcto!' : overridden ? 'Marcada como correcta' : 'No coincide con las respuestas modelo'}>
              <div>
                Respuesta modelo: <span className="hanzi-sans text-base">{item.answer}</span>
              </div>
              {item.accept.length > 0 && (
                <div className="mt-1 text-muted">
                  También válido: <span className="hanzi-sans">{item.accept.join(' · ')}</span>
                </div>
              )}
              {hits && item.keywords.length > 0 && (
                <div className="mt-1">
                  Palabras clave:{' '}
                  {item.keywords.map((k) => (
                    <span key={k} className={`hanzi-sans mr-2 ${hits.found.includes(k) ? 'text-ok' : 'text-bad'}`}>
                      {hits.found.includes(k) ? '✓' : '✗'} {k}
                    </span>
                  ))}
                </div>
              )}
              {item.explanation && <p className="mt-2">{item.explanation}</p>}
              {checked === false && !overridden && (
                <Button size="sm" className="mt-3" onClick={override}>
                  Mi respuesta también es correcta
                </Button>
              )}
            </Feedback>
          )}
        </Card>
      )}
      {kind === 'translation' && (
        <p className="text-xs text-muted">
          La corrección compara tu frase con las respuestas modelo (sin tener en cuenta la puntuación). Una traducción distinta puede ser
          correcta: si es así, márcala tú misma.
        </p>
      )}
    </div>
  )
}

export function TranslationDrill() {
  const w = useData('writing')
  const items = useMemo<Item[]>(
    () =>
      (w?.translation ?? []).map((t) => ({
        id: t.id,
        level: t.level,
        prompt: t.es,
        promptIsZh: false,
        answer: t.answer,
        accept: t.accept,
        keywords: t.keywords,
      })),
    [w],
  )
  if (!w) return <Loading />
  return <Drill items={items} kind="translation" />
}

export function CorrectionDrill() {
  const w = useData('writing')
  const items = useMemo<Item[]>(
    () =>
      (w?.correction ?? []).map((t) => ({
        id: t.id,
        level: t.level,
        prompt: t.wrong,
        promptIsZh: true,
        answer: t.answer,
        accept: [],
        keywords: [],
        explanation: t.explanation,
      })),
    [w],
  )
  if (!w) return <Loading />
  return <Drill items={items} kind="correction" />
}
