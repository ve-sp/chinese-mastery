import { useMemo, useState } from 'react'
import { checkZh, keywordHits, shuffle } from '@/lib/answers'
import type { GrammarExercise } from '@/lib/types'
import { Badge, Button, Card, Feedback, ProgressBar, TextInput, cn } from './ui'

const TYPE_LABEL: Record<GrammarExercise['type'], string> = {
  completion: 'Completa la frase',
  ordering: 'Ordena las palabras',
  translation: 'Traduce al chino',
  choice: 'Elige la opción correcta',
  correction: 'Corrige la frase',
  construction: 'Construye una frase',
}

/**
 * Runs a list of grammar exercises one at a time.
 * Calls onAnswer for every answered exercise and onFinish once at the end.
 */
export function GrammarExercises({
  exercises,
  onAnswer,
  onFinish,
}: {
  exercises: GrammarExercise[]
  onAnswer?: (correct: boolean) => void
  onFinish?: (correct: number, total: number) => void
}) {
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [answered, setAnswered] = useState<boolean | null>(null)
  const [runId, setRunId] = useState(0)

  const done = index >= exercises.length
  const correct = results.filter(Boolean).length

  if (!exercises.length) return <p className="text-muted">Esta lección no tiene ejercicios.</p>

  if (done)
    return (
      <Card className="text-center">
        <div className="text-lg font-semibold">Ejercicios terminados</div>
        <div className="mt-2 text-3xl font-semibold">
          {correct} / {exercises.length}
        </div>
        <p className="mt-1 text-sm text-muted">Tu mejor resultado queda guardado en tu progreso.</p>
        <Button
          className="mt-4"
          onClick={() => {
            setIndex(0)
            setResults([])
            setAnswered(null)
            setRunId((r) => r + 1)
          }}
        >
          Repetir ejercicios
        </Button>
      </Card>
    )

  const ex = exercises[index]

  const answer = (ok: boolean) => {
    setAnswered(ok)
    onAnswer?.(ok)
  }
  /** Change a wrong answer into a correct one (self-assessed override). */
  const override = () => {
    setAnswered(true)
    onAnswer?.(true)
  }
  const next = () => {
    const r = [...results, answered === true]
    setResults(r)
    setAnswered(null)
    if (index + 1 >= exercises.length) onFinish?.(r.filter(Boolean).length, exercises.length)
    setIndex(index + 1)
  }

  return (
    <Card>
      <div className="mb-4 flex items-center gap-3">
        <Badge>
          {index + 1} / {exercises.length}
        </Badge>
        <span className="text-sm font-medium text-muted">{TYPE_LABEL[ex.type]}</span>
        <ProgressBar value={index} max={exercises.length} className="ml-auto max-w-40" />
      </div>
      <ExerciseView key={`${runId}-${index}`} ex={ex} answered={answered} onAnswer={answer} onOverride={override} />
      {answered !== null && (
        <div className="mt-4 flex justify-end">
          <Button variant="primary" onClick={next} autoFocus>
            {index + 1 >= exercises.length ? 'Ver resultado' : 'Siguiente'}
          </Button>
        </div>
      )}
    </Card>
  )
}

function Explanation({ text }: { text?: string }) {
  if (!text) return null
  return <p className="mt-1 text-muted">{text}</p>
}

function ExerciseView({
  ex,
  answered,
  onAnswer,
  onOverride,
}: {
  ex: GrammarExercise
  answered: boolean | null
  onAnswer: (ok: boolean) => void
  onOverride: () => void
}) {
  switch (ex.type) {
    case 'completion':
      return <TextExercise prompt={ex.prompt} hint={ex.hint} accepted={[ex.answer, ...(ex.accept ?? [])]} model={ex.answer} explanation={ex.explanation} answered={answered} onAnswer={onAnswer} />
    case 'translation':
      return (
        <TextExercise
          prompt={ex.prompt}
          promptIsSpanish
          accepted={[ex.answer, ...(ex.accept ?? [])]}
          model={ex.answer}
          explanation={ex.explanation}
          answered={answered}
          onAnswer={onAnswer}
          onOverride={onOverride}
          multiline
        />
      )
    case 'correction':
      return (
        <TextExercise
          prompt={ex.prompt}
          prefill={ex.prompt}
          accepted={[ex.answer, ...(ex.accept ?? [])]}
          model={ex.answer}
          explanation={ex.explanation}
          answered={answered}
          onAnswer={onAnswer}
          onOverride={onOverride}
          multiline
          instructions="Esta frase tiene un error. Escríbela correctamente."
        />
      )
    case 'choice':
      return <ChoiceExercise ex={ex} answered={answered} onAnswer={onAnswer} />
    case 'ordering':
      return <OrderingExercise ex={ex} answered={answered} onAnswer={onAnswer} />
    case 'construction':
      return <ConstructionExercise ex={ex} answered={answered} onAnswer={onAnswer} />
  }
}

function TextExercise({
  prompt,
  promptIsSpanish,
  hint,
  accepted,
  model,
  explanation,
  answered,
  onAnswer,
  onOverride,
  multiline,
  prefill = '',
  instructions,
}: {
  prompt: string
  promptIsSpanish?: boolean
  hint?: string
  accepted: string[]
  model: string
  explanation?: string
  answered: boolean | null
  onAnswer: (ok: boolean) => void
  onOverride?: () => void
  multiline?: boolean
  prefill?: string
  instructions?: string
}) {
  const [value, setValue] = useState(prefill)
  const [overridden, setOverridden] = useState(false)
  const submit = () => {
    if (answered !== null || !value.trim()) return
    onAnswer(checkZh(value, accepted))
  }
  return (
    <div>
      {instructions && <p className="mb-2 text-sm text-muted">{instructions}</p>}
      <p className={cn('mb-3 text-xl', !promptIsSpanish && 'hanzi-sans')}>{prompt}</p>
      {hint && answered === null && <p className="mb-3 text-sm text-muted">Pista: {hint}</p>}
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={answered !== null}
          rows={2}
          lang="zh-CN"
          className="hanzi-sans w-full rounded-lg border border-line bg-surface px-3 py-2 text-lg text-ink outline-none focus:border-accent"
          placeholder="Escribe en chino…"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
        />
      ) : (
        <TextInput
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={answered !== null}
          lang="zh-CN"
          className="hanzi-sans text-lg"
          placeholder="Escribe en chino…"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
        />
      )}
      {answered === null && (
        <div className="mt-3 flex justify-end">
          <Button variant="primary" onClick={submit} disabled={!value.trim()}>
            Comprobar
          </Button>
        </div>
      )}
      {answered !== null && (
        <Feedback ok={answered} title={answered ? (overridden ? 'Marcada como correcta' : '¡Correcto!') : 'No coincide con la respuesta esperada'}>
          <div>
            Respuesta modelo: <span className="hanzi-sans text-base font-medium">{model}</span>
          </div>
          {accepted.length > 1 && (
            <div className="text-muted">
              También se acepta: <span className="hanzi-sans">{accepted.filter((a) => a !== model).join(' · ')}</span>
            </div>
          )}
          <Explanation text={explanation} />
          {!answered && onOverride && (
            <button
              className="mt-2 text-sm underline"
              onClick={() => {
                setOverridden(true)
                onOverride()
              }}
            >
              Mi respuesta también es correcta
            </button>
          )}
        </Feedback>
      )}
    </div>
  )
}

function ChoiceExercise({ ex, answered, onAnswer }: { ex: Extract<GrammarExercise, { type: 'choice' }>; answered: boolean | null; onAnswer: (ok: boolean) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  const options = useMemo(() => shuffle(ex.options), [ex])
  return (
    <div>
      <p className="hanzi-sans mb-4 text-xl">{ex.prompt}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const isAnswer = o === ex.answer
          return (
            <button
              key={o}
              disabled={answered !== null}
              onClick={() => {
                setPicked(o)
                onAnswer(isAnswer)
              }}
              className={cn(
                'hanzi-sans rounded-lg border px-4 py-3 text-left text-lg',
                answered === null && 'border-line hover:border-accent hover:bg-surface-2',
                answered !== null && isAnswer && 'border-ok bg-ok/10',
                answered !== null && !isAnswer && picked === o && 'border-bad bg-bad/10',
                answered !== null && !isAnswer && picked !== o && 'border-line opacity-60',
              )}
            >
              {o}
            </button>
          )
        })}
      </div>
      {answered !== null && (
        <Feedback ok={answered}>
          {!answered && (
            <div>
              Respuesta correcta: <span className="hanzi-sans font-medium">{ex.answer}</span>
            </div>
          )}
          <Explanation text={ex.explanation} />
        </Feedback>
      )}
    </div>
  )
}

function OrderingExercise({ ex, answered, onAnswer }: { ex: Extract<GrammarExercise, { type: 'ordering' }>; answered: boolean | null; onAnswer: (ok: boolean) => void }) {
  // shuffle once; make sure the shuffled order is not already the solution when possible
  const pool = useMemo(() => {
    const items = ex.tokens.map((t, i) => ({ t, i }))
    for (let k = 0; k < 5; k++) {
      const s = shuffle(items)
      if (s.map((x) => x.t).join('') !== ex.answer) return s
    }
    return shuffle(items)
  }, [ex])
  const [chosen, setChosen] = useState<number[]>([])
  const built = chosen.map((i) => ex.tokens[i]).join('')
  const complete = chosen.length === ex.tokens.length

  return (
    <div>
      <div className="hanzi-sans mb-4 flex min-h-14 flex-wrap items-center gap-2 rounded-lg border border-dashed border-line bg-surface-2 p-3 text-lg">
        {chosen.length === 0 && <span className="text-sm text-muted">Toca las palabras en orden…</span>}
        {chosen.map((i, k) => (
          <button
            key={k}
            disabled={answered !== null}
            onClick={() => setChosen(chosen.filter((_, j) => j !== k))}
            className="rounded-md border border-line bg-surface px-3 py-1 hover:border-bad"
          >
            {ex.tokens[i]}
          </button>
        ))}
      </div>
      <div className="hanzi-sans flex flex-wrap gap-2 text-lg">
        {pool.map(({ t, i }) => (
          <button
            key={i}
            disabled={answered !== null || chosen.includes(i)}
            onClick={() => setChosen([...chosen, i])}
            className="rounded-md border border-line bg-surface px-3 py-1 hover:border-accent disabled:opacity-30"
          >
            {t}
          </button>
        ))}
      </div>
      {answered === null && (
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setChosen(chosen.slice(0, -1))} disabled={!chosen.length}>
            Deshacer
          </Button>
          <Button variant="ghost" onClick={() => setChosen([])} disabled={!chosen.length}>
            Reiniciar
          </Button>
          <Button variant="primary" disabled={!complete} onClick={() => onAnswer(checkZh(built, [ex.answer]))}>
            Comprobar
          </Button>
        </div>
      )}
      {answered !== null && (
        <Feedback ok={answered}>
          {!answered && (
            <div>
              Orden correcto: <span className="hanzi-sans text-base font-medium">{ex.answer}</span>
            </div>
          )}
          <Explanation text={ex.explanation} />
        </Feedback>
      )}
    </div>
  )
}

function ConstructionExercise({ ex, answered, onAnswer }: { ex: Extract<GrammarExercise, { type: 'construction' }>; answered: boolean | null; onAnswer: (ok: boolean) => void }) {
  const [value, setValue] = useState('')
  const [checked, setChecked] = useState(false)
  const hits = keywordHits(value, ex.keywords)
  return (
    <div>
      <p className="mb-2 text-lg">{ex.prompt}</p>
      <p className="mb-3 text-sm text-muted">
        Debe incluir: <span className="hanzi-sans">{ex.keywords.join('、')}</span>
      </p>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={checked}
        rows={2}
        lang="zh-CN"
        className="hanzi-sans w-full rounded-lg border border-line bg-surface px-3 py-2 text-lg text-ink outline-none focus:border-accent"
        placeholder="Escribe tu frase en chino…"
      />
      {!checked && (
        <div className="mt-3 flex justify-end">
          <Button variant="primary" disabled={!value.trim()} onClick={() => setChecked(true)}>
            Comprobar
          </Button>
        </div>
      )}
      {checked && (
        <div className="mt-4 rounded-lg border border-line bg-surface-2 px-4 py-3 text-sm animate-fade-in">
          <div>
            Palabras clave:{' '}
            {ex.keywords.map((k) => (
              <span key={k} className={cn('hanzi-sans mr-2 font-medium', hits.found.includes(k) ? 'text-ok' : 'text-bad')}>
                {hits.found.includes(k) ? '✓' : '✗'} {k}
              </span>
            ))}
          </div>
          <div className="mt-2">
            Ejemplo de respuesta: <span className="hanzi-sans text-base">{ex.sample}</span>
          </div>
          <Explanation text={ex.explanation} />
          {answered === null ? (
            <div className="mt-3">
              <p className="mb-2 text-muted">Compara tu frase con el ejemplo y evalúate con sinceridad:</p>
              <div className="flex gap-2">
                <Button variant="ok" size="sm" disabled={hits.missing.length > 0} onClick={() => onAnswer(true)}>
                  Mi frase es correcta
                </Button>
                <Button variant="bad" size="sm" onClick={() => onAnswer(false)}>
                  Tiene errores
                </Button>
              </div>
              {hits.missing.length > 0 && <p className="mt-2 text-xs text-bad">Faltan palabras clave, así que no puede contar como correcta.</p>}
            </div>
          ) : (
            <div className={cn('mt-2 font-semibold', answered ? 'text-ok' : 'text-bad')}>{answered ? 'Marcada como correcta' : 'Marcada con errores'}</div>
          )}
        </div>
      )}
    </div>
  )
}
