import { useMemo, useState } from 'react'
import { checkZh, keywordHits, shuffle } from '@/lib/answers'
import type { ComprehensionQuestion } from '@/lib/types'
import { Button, Card, Feedback, TextInput, cn } from './ui'

const TYPE_LABEL: Record<ComprehensionQuestion['type'], string> = {
  choice: 'Elige la respuesta',
  truefalse: 'Verdadero o falso',
  ordering: 'Ordena',
  blank: 'Completa',
  short: 'Respuesta corta',
}

/** Renders comprehension questions one by one, checks answers, and reports the score. */
export function Comprehension({
  questions,
  onFinish,
}: {
  questions: ComprehensionQuestion[]
  onFinish?: (correct: number, total: number) => void
}) {
  const [results, setResults] = useState<(boolean | null)[]>(() => questions.map(() => null))
  const [runId, setRunId] = useState(0)
  const answered = results.filter((r) => r !== null).length
  const correct = results.filter((r) => r === true).length
  const done = answered === questions.length

  const setResult = (i: number, ok: boolean) => {
    // computed outside the state updater so StrictMode double-invocation can't double-record
    if (results[i] !== null) return
    const next = [...results]
    next[i] = ok
    setResults(next)
    if (next.every((r) => r !== null)) onFinish?.(next.filter((r) => r === true).length, next.length)
  }

  if (!questions.length) return null

  return (
    <div className="space-y-4">
      {questions.map((q, i) => (
        <Card key={`${runId}-${i}`}>
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
            {i + 1}. {TYPE_LABEL[q.type]}
          </div>
          <Question q={q} onResult={(ok) => setResult(i, ok)} />
        </Card>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-5 py-3">
        <div className="text-sm">
          {done ? (
            <>
              <span className="font-semibold">Resultado: {correct} / {questions.length}</span>
              <span className="ml-2 text-muted">({Math.round((correct / questions.length) * 100)} %) · guardado en tu progreso</span>
            </>
          ) : (
            <span className="text-muted">
              Respondidas {answered} de {questions.length}
            </span>
          )}
        </div>
        {done && (
          <Button
            size="sm"
            onClick={() => {
              setResults(questions.map(() => null))
              setRunId((r) => r + 1)
            }}
          >
            Repetir preguntas
          </Button>
        )}
      </div>
    </div>
  )
}

function Question({ q, onResult }: { q: ComprehensionQuestion; onResult: (ok: boolean) => void }) {
  switch (q.type) {
    case 'choice':
      return <ChoiceQ q={q} onResult={onResult} />
    case 'truefalse':
      return <TrueFalseQ q={q} onResult={onResult} />
    case 'ordering':
      return <OrderingQ q={q} onResult={onResult} />
    case 'blank':
      return <BlankQ q={q} onResult={onResult} />
    case 'short':
      return <ShortQ q={q} onResult={onResult} />
  }
}

function QText({ text }: { text: string }) {
  return <p className="hanzi-sans mb-3 text-lg">{text}</p>
}

function Explanation({ text }: { text?: string }) {
  if (!text) return null
  return <p className="mt-1 text-muted">{text}</p>
}

function ChoiceQ({ q, onResult }: { q: Extract<ComprehensionQuestion, { type: 'choice' }>; onResult: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <div>
      <QText text={q.q} />
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, i) => (
          <button
            key={i}
            disabled={picked !== null}
            onClick={() => {
              setPicked(i)
              onResult(i === q.answer)
            }}
            className={cn(
              'hanzi-sans rounded-lg border px-4 py-2 text-left',
              picked === null && 'border-line hover:bg-surface-2',
              picked !== null && i === q.answer && 'border-ok bg-ok/10',
              picked !== null && picked === i && i !== q.answer && 'border-bad bg-bad/10',
              picked !== null && picked !== i && i !== q.answer && 'border-line opacity-60',
            )}
          >
            {o}
          </button>
        ))}
      </div>
      {picked !== null && (
        <Feedback ok={picked === q.answer}>
          {picked !== q.answer && <p>Respuesta correcta: {q.options[q.answer]}</p>}
          <Explanation text={q.explanation} />
        </Feedback>
      )}
    </div>
  )
}

function TrueFalseQ({ q, onResult }: { q: Extract<ComprehensionQuestion, { type: 'truefalse' }>; onResult: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<boolean | null>(null)
  return (
    <div>
      <QText text={q.q} />
      <div className="flex gap-2">
        {[true, false].map((v) => (
          <Button
            key={String(v)}
            disabled={picked !== null}
            variant={picked === null ? 'secondary' : v === q.answer ? 'ok' : picked === v ? 'bad' : 'secondary'}
            onClick={() => {
              setPicked(v)
              onResult(v === q.answer)
            }}
          >
            {v ? 'Verdadero' : 'Falso'}
          </Button>
        ))}
      </div>
      {picked !== null && (
        <Feedback ok={picked === q.answer}>
          {picked !== q.answer && <p>La afirmación es {q.answer ? 'verdadera' : 'falsa'}.</p>}
          <Explanation text={q.explanation} />
        </Feedback>
      )}
    </div>
  )
}

function OrderingQ({ q, onResult }: { q: Extract<ComprehensionQuestion, { type: 'ordering' }>; onResult: (ok: boolean) => void }) {
  const shuffled = useMemo(() => {
    // make sure the starting order differs from the answer when possible
    let s = shuffle(q.items.map((_, i) => i))
    for (let k = 0; k < 5 && q.items.length > 1 && s.every((v, i) => v === i); k++) s = shuffle(s)
    return s
  }, [q])
  const [order, setOrder] = useState<number[]>([])
  const [checked, setChecked] = useState<boolean | null>(null)
  const remaining = shuffled.filter((i) => !order.includes(i))

  return (
    <div>
      <QText text={q.q} />
      <ol className="mb-3 min-h-10 space-y-1 rounded-lg border border-dashed border-line p-2">
        {order.length === 0 && <li className="text-sm text-muted">Pulsa los elementos en el orden correcto.</li>}
        {order.map((idx, pos) => (
          <li
            key={idx}
            className={cn(
              'hanzi-sans flex items-center gap-2 rounded-md px-2 py-1',
              checked === null ? 'cursor-pointer bg-surface-2 hover:opacity-80' : idx === pos ? 'bg-ok/10' : 'bg-bad/10',
            )}
            onClick={() => checked === null && setOrder(order.filter((x) => x !== idx))}
          >
            <span className="text-xs text-muted">{pos + 1}.</span> {q.items[idx]}
          </li>
        ))}
      </ol>
      {checked === null && (
        <div className="flex flex-wrap gap-2">
          {remaining.map((idx) => (
            <button key={idx} onClick={() => setOrder([...order, idx])} className="hanzi-sans rounded-lg border border-line px-3 py-1.5 text-left hover:bg-surface-2">
              {q.items[idx]}
            </button>
          ))}
        </div>
      )}
      {checked === null && remaining.length === 0 && (
        <Button
          variant="primary"
          className="mt-3"
          onClick={() => {
            const ok = order.every((v, i) => v === i)
            setChecked(ok)
            onResult(ok)
          }}
        >
          Comprobar
        </Button>
      )}
      {checked !== null && (
        <Feedback ok={checked}>
          {!checked && (
            <div>
              <p>Orden correcto:</p>
              <ol className="ml-5 list-decimal">
                {q.items.map((it, i) => (
                  <li key={i} className="hanzi-sans">
                    {it}
                  </li>
                ))}
              </ol>
            </div>
          )}
          <Explanation text={q.explanation} />
        </Feedback>
      )}
    </div>
  )
}

function BlankQ({ q, onResult }: { q: Extract<ComprehensionQuestion, { type: 'blank' }>; onResult: (ok: boolean) => void }) {
  const [value, setValue] = useState('')
  const [checked, setChecked] = useState<boolean | null>(null)
  const check = () => {
    if (!value.trim() || checked !== null) return
    const ok = checkZh(value, [q.answer, ...(q.accept ?? [])])
    setChecked(ok)
    onResult(ok)
  }
  return (
    <div>
      <QText text={q.q} />
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          check()
        }}
      >
        <TextInput value={value} onChange={(e) => setValue(e.target.value)} disabled={checked !== null} placeholder="Escribe en caracteres chinos" className="hanzi-sans" />
        <Button variant="primary" type="submit" disabled={checked !== null || !value.trim()}>
          Comprobar
        </Button>
      </form>
      {checked !== null && (
        <Feedback ok={checked}>
          {!checked && (
            <p>
              Respuesta correcta: <span className="hanzi-sans">{q.answer}</span>
            </p>
          )}
          <Explanation text={q.explanation} />
        </Feedback>
      )}
    </div>
  )
}

function ShortQ({ q, onResult }: { q: Extract<ComprehensionQuestion, { type: 'short' }>; onResult: (ok: boolean) => void }) {
  const [value, setValue] = useState('')
  const [hits, setHits] = useState<{ found: string[]; missing: string[] } | null>(null)
  const [verdict, setVerdict] = useState<boolean | null>(null)
  const check = () => {
    if (!value.trim() || hits) return
    const h = keywordHits(value, q.keywords)
    setHits(h)
    // automatic verdict only when every keyword appears; otherwise learner self-assesses
    if (h.missing.length === 0) {
      setVerdict(true)
      onResult(true)
    }
  }
  return (
    <div>
      <QText text={q.q} />
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          check()
        }}
      >
        <TextInput value={value} onChange={(e) => setValue(e.target.value)} disabled={!!hits} placeholder="Responde en chino" className="hanzi-sans" />
        <Button variant="primary" type="submit" disabled={!!hits || !value.trim()}>
          Comprobar
        </Button>
      </form>
      {hits && (
        <div className="mt-4 rounded-lg border border-line bg-surface-2 px-4 py-3 text-sm animate-fade-in">
          <p>
            Palabras clave encontradas: {hits.found.length ? <span className="hanzi-sans text-ok">{hits.found.join('、')}</span> : 'ninguna'}
            {hits.missing.length > 0 && (
              <>
                {' '}· faltan: <span className="hanzi-sans text-bad">{hits.missing.join('、')}</span>
              </>
            )}
          </p>
          <p className="mt-1">
            Respuesta modelo: <span className="hanzi-sans">{q.sample}</span>
          </p>
          <Explanation text={q.explanation} />
          {verdict === null ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-muted">Compara con la respuesta modelo. ¿Tu respuesta es correcta?</span>
              <Button size="sm" variant="ok" onClick={() => (setVerdict(true), onResult(true))}>
                Sí, es correcta
              </Button>
              <Button size="sm" variant="bad" onClick={() => (setVerdict(false), onResult(false))}>
                No
              </Button>
            </div>
          ) : (
            <p className={cn('mt-2 font-semibold', verdict ? 'text-ok' : 'text-bad')}>{verdict ? '¡Correcto!' : 'Marcada como incorrecta'}</p>
          )}
        </div>
      )}
    </div>
  )
}
