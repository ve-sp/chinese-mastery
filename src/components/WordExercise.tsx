import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { checkMeaning, meaningsOf, shuffle } from '@/lib/answers'
import { checkPinyinAnswer, type PinyinFeedback } from '@/lib/pinyin-feedback'
import { DIM_LABEL, type Dim } from '@/lib/srs'
import { speak, useTtsAvailable } from '@/lib/tts'
import type { Word } from '@/lib/types'
import { HanziCanvas } from './HanziCanvas'
import { AudioButton, Button, cn, Feedback, TextInput } from './ui'

export interface ExerciseResult {
  correct: boolean
  /** True when the exercise could not be done (e.g. no TTS) and should not be graded. */
  skipped?: boolean
}

/** Toneless pinyin, used to find similar-sounding distractors. */
function bare(p: string) {
  return p
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z]/gi, '')
    .toLowerCase()
}

/** One exercise for a word in one learning dimension. Calls onAnswer once with the result. */
export function WordExercise({ word, dim, words, onAnswer }: { word: Word; dim: Dim; words: Word[]; onAnswer: (r: ExerciseResult) => void }) {
  return (
    <div className="animate-fade-in">
      <div className="mb-4 text-xs font-medium uppercase tracking-wide text-muted">
        {DIM_LABEL[dim]} · HSK {word.lvl}
      </div>
      {dim === 'meaning' && <MeaningEx key={word.id} word={word} onAnswer={onAnswer} />}
      {dim === 'pinyin' && <PinyinEx key={word.id} word={word} onAnswer={onAnswer} />}
      {dim === 'writing' && <WritingEx key={word.id} word={word} onAnswer={onAnswer} />}
      {dim === 'audio' && <AudioEx key={word.id} word={word} words={words} onAnswer={onAnswer} />}
    </div>
  )
}

export function WordSummary({ word }: { word: Word }) {
  return (
    <div className="mt-4 rounded-lg bg-surface-2 p-4 text-sm">
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="hanzi text-2xl">{word.h}</span>
        <span className="text-base">{word.p}</span>
        <AudioButton text={word.h} size="sm" />
        <Link to={`/vocab/${word.id}`} className="ml-auto text-xs text-muted underline" target="_blank">
          Ficha completa
        </Link>
      </div>
      <div className="mt-1">{meaningsOf(word.es, word.esAlt).join(' · ')}</div>
      {word.ex[0] && (
        <div className="mt-2 text-muted">
          <span className="hanzi-sans text-ink">{word.ex[0].zh}</span> — {word.ex[0].es}
        </div>
      )}
    </div>
  )
}

function useAutoFocus() {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return ref
}

function MeaningEx({ word, onAnswer }: { word: Word; onAnswer: (r: ExerciseResult) => void }) {
  const [value, setValue] = useState('')
  const [result, setResult] = useState<boolean | null>(null)
  const [overridden, setOverridden] = useState(false)
  const input = useAutoFocus()
  const accepted = meaningsOf(word.es, word.esAlt)

  const submit = (giveUp = false) => {
    if (result !== null) return
    const ok = !giveUp && checkMeaning(value, accepted)
    setResult(ok)
    if (ok) speak(word.h)
  }
  return (
    <div>
      <div className="hanzi mb-6 text-center text-6xl">{word.h}</div>
      <p className="mb-2 text-sm text-muted">Escribe el significado en español:</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="flex gap-2"
      >
        <TextInput ref={input} value={value} onChange={(e) => setValue(e.target.value)} disabled={result !== null} placeholder="significado…" />
        {result === null && (
          <>
            <Button variant="primary" type="submit" disabled={!value.trim()}>
              Comprobar
            </Button>
            <Button type="button" variant="ghost" onClick={() => submit(true)}>
              No lo sé
            </Button>
          </>
        )}
      </form>
      {result !== null && (
        <>
          <Feedback ok={result || overridden} title={overridden ? 'Marcada como correcta' : undefined}>
            Significados aceptados: <b>{accepted.join(' · ')}</b>
          </Feedback>
          <WordSummary word={word} />
          <div className="mt-4 flex flex-wrap gap-2">
            {!result && !overridden && value.trim() && (
              <Button variant="ghost" onClick={() => setOverridden(true)}>
                Mi respuesta era correcta
              </Button>
            )}
            <ContinueButton onClick={() => onAnswer({ correct: result || overridden })} />
          </div>
        </>
      )}
    </div>
  )
}

function ContinueButton({ onClick }: { onClick: () => void }) {
  return (
    <Button autoFocus variant="primary" onClick={onClick} className="ml-auto">
      Continuar
    </Button>
  )
}

export function PinyinFeedbackView({ fb }: { fb: PinyinFeedback }) {
  return (
    <Feedback ok={fb.isCorrect} title={fb.title}>
      <p>{fb.message}</p>
      {!fb.isCorrect && (
        <p className="mt-1">
          Respuesta esperada: <b className="text-base">{fb.expected}</b>
        </p>
      )}
      {fb.syllables.length > 0 && !fb.isCorrect && (
        <div className="mt-2 flex flex-wrap gap-2">
          {fb.syllables.map((s) => (
            <span key={s.index} className={cn('rounded px-2 py-0.5', s.errors.length ? 'bg-bad/15 text-bad' : 'bg-ok/15 text-ok')}>
              {s.actual} {s.errors.length > 0 && `→ ${s.expected}`}
            </span>
          ))}
        </div>
      )}
      {fb.errors.length > 0 && (
        <ul className="mt-2 list-disc pl-5">
          {fb.errors.map((e, i) => (
            <li key={i}>{e.explanation}</li>
          ))}
        </ul>
      )}
      {fb.invalidInput.length > 1 && (
        <ul className="mt-2 list-disc pl-5">
          {fb.invalidInput.map((e, i) => (
            <li key={i}>{e.explanation}</li>
          ))}
        </ul>
      )}
      {fb.notes.map((n, i) => (
        <p key={i} className="mt-1 text-muted">
          {n}
        </p>
      ))}
    </Feedback>
  )
}

export function safeCheckPinyin(expected: string, answer: string): PinyinFeedback | null {
  try {
    return checkPinyinAnswer(expected, answer)
  } catch {
    return null
  }
}

function PinyinEx({ word, onAnswer }: { word: Word; onAnswer: (r: ExerciseResult) => void }) {
  const [value, setValue] = useState('')
  const [fb, setFb] = useState<PinyinFeedback | null>(null)
  const input = useAutoFocus()
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const f = safeCheckPinyin(word.p, value)
    if (!f) return
    // Invalid or empty input: show the message but let the learner retry.
    if (f.status === 'invalid-input' || f.status === 'missing-answer') {
      setFb(f)
      return
    }
    setFb(f)
    speak(word.h)
  }
  const final = fb && fb.status !== 'invalid-input' && fb.status !== 'missing-answer'
  return (
    <div>
      <div className="hanzi mb-2 text-center text-6xl">{word.h}</div>
      <div className="mb-6 text-center text-muted">{word.es}</div>
      <p className="mb-2 text-sm text-muted">Escribe el pinyin con tonos (marcas como “hǎo” o números como “hao3”):</p>
      <form onSubmit={submit} className="flex gap-2">
        <TextInput ref={input} value={value} onChange={(e) => setValue(e.target.value)} disabled={!!final} placeholder="pinyin…" />
        {!final && (
          <>
            <Button variant="primary" type="submit" disabled={!value.trim()}>
              Comprobar
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFb({ ...safeCheckPinyin(word.p, '')!, isCorrect: false, status: 'multiple-errors', title: 'Sin respuesta', message: 'Repasa la pronunciación de esta palabra.' })
                speak(word.h)
              }}
            >
              No lo sé
            </Button>
          </>
        )}
      </form>
      {fb && <PinyinFeedbackView fb={fb} />}
      {final && (
        <>
          <WordSummary word={word} />
          <div className="mt-4 flex">
            <ContinueButton onClick={() => onAnswer({ correct: fb!.isCorrect })} />
          </div>
        </>
      )}
    </div>
  )
}

function WritingEx({ word, onAnswer }: { word: Word; onAnswer: (r: ExerciseResult) => void }) {
  const chars = useMemo(() => [...word.h].filter((c) => /\p{Script=Han}/u.test(c)), [word.h])
  const [idx, setIdx] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [current, setCurrent] = useState(0)
  const [done, setDone] = useState<null | { correct: boolean; gaveUp?: boolean }>(null)
  const limit = chars.length * 3

  const finishChar = (m: number) => {
    const total = mistakes + m
    setMistakes(total)
    setCurrent(0)
    if (idx + 1 < chars.length) setIdx(idx + 1)
    else {
      setDone({ correct: total <= limit })
      speak(word.h)
    }
  }
  return (
    <div>
      <div className="mb-1 text-center text-2xl font-medium">{word.es}</div>
      <div className="mb-4 text-center text-muted">
        {word.p} · {chars.length} carácter{chars.length > 1 ? 'es' : ''}
      </div>
      <div className="mb-3 flex justify-center gap-2">
        {chars.map((c, i) => (
          <span
            key={i}
            className={cn('hanzi flex h-10 w-10 items-center justify-center rounded border text-2xl', i === idx && !done ? 'border-accent' : 'border-line')}
          >
            {i < idx || done ? c : '？'}
          </span>
        ))}
      </div>
      <div className="flex justify-center">
        {!done ? (
          <HanziCanvas key={idx} char={chars[idx]} mode="quiz" size={260} onMistake={(t) => setCurrent(t)} onComplete={finishChar} />
        ) : (
          <div className="flex flex-wrap justify-center gap-2">
            {chars.map((c, i) => (
              <HanziCanvas key={i} char={c} mode="animate" size={140} />
            ))}
          </div>
        )}
      </div>
      {!done && (
        <div className="mt-3 flex items-center justify-center gap-4 text-sm text-muted">
          <span>
            Errores: {mistakes + current} (máx. {limit} para aprobar)
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDone({ correct: false, gaveUp: true })
              speak(word.h)
            }}
          >
            No lo sé — ver trazos
          </Button>
        </div>
      )}
      {done && (
        <>
          <Feedback ok={done.correct} title={done.correct ? '¡Bien escrito!' : done.gaveUp ? 'Repasa los trazos' : 'Demasiados errores'}>
            {!done.gaveUp && `Errores de trazo: ${mistakes}. `}Mira la animación del orden de trazos.
          </Feedback>
          <WordSummary word={word} />
          <div className="mt-4 flex">
            <ContinueButton onClick={() => onAnswer({ correct: done.correct })} />
          </div>
        </>
      )}
    </div>
  )
}

function AudioEx({ word, words, onAnswer }: { word: Word; words: Word[]; onAnswer: (r: ExerciseResult) => void }) {
  const tts = useTtsAvailable()
  const [picked, setPicked] = useState<string | null>(null)
  const options = useMemo(() => {
    const b = bare(word.p)
    const pool = words.filter((w) => w.h !== word.h && w.h.length === word.h.length)
    // similar sound first: same toneless pinyin, then same first syllable letters, then same level
    const score = (w: Word) => {
      const wb = bare(w.p)
      if (wb === b) return 0
      if (wb.slice(0, 2) === b.slice(0, 2)) return 1
      if (w.lvl === word.lvl) return 2
      return 3
    }
    const ranked = shuffle(pool).sort((a, c) => score(a) - score(c))
    const seen = new Set<string>([word.h])
    const ds: Word[] = []
    for (const w of ranked) {
      if (ds.length >= 3) break
      if (!seen.has(w.h)) {
        seen.add(w.h)
        ds.push(w)
      }
    }
    return shuffle([word, ...ds])
  }, [word, words])

  useEffect(() => {
    if (tts) {
      const t = setTimeout(() => speak(word.h), 250)
      return () => clearTimeout(t)
    }
  }, [tts, word.h])

  if (!tts)
    return (
      <div>
        <Feedback ok={false} title="Audio no disponible">
          Tu navegador no tiene una voz en chino, así que este ejercicio de audio no se puede hacer. Se saltará sin afectar a tu progreso.
        </Feedback>
        <div className="mt-4 flex">
          <ContinueButton onClick={() => onAnswer({ correct: false, skipped: true })} />
        </div>
      </div>
    )

  const correct = picked === word.h
  return (
    <div>
      <div className="mb-6 flex flex-col items-center gap-2">
        <button onClick={() => speak(word.h)} className="rounded-full bg-accent p-6 text-accent-ink hover:opacity-90" aria-label="Reproducir">
          <svg viewBox="0 0 24 24" className="h-10 w-10" fill="currentColor">
            <path d="M3 10v4h4l5 5V5L7 10H3zm13.5 2A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z" />
          </svg>
        </button>
        <button className="text-sm text-muted underline" onClick={() => speak(word.h, { rate: 0.6 })}>
          Más lento
        </button>
      </div>
      <p className="mb-2 text-center text-sm text-muted">¿Qué palabra has oído?</p>
      <div className="grid grid-cols-2 gap-3">
        {options.map((o) => (
          <button
            key={o.id}
            disabled={picked !== null}
            onClick={() => setPicked(o.h)}
            className={cn(
              'hanzi rounded-xl border p-4 text-3xl transition-colors',
              picked === null && 'border-line bg-surface hover:border-accent',
              picked !== null && o.h === word.h && 'border-ok bg-ok/10',
              picked === o.h && o.h !== word.h && 'border-bad bg-bad/10',
              picked !== null && o.h !== word.h && picked !== o.h && 'border-line opacity-60',
            )}
          >
            {o.h}
            {picked !== null && <div className="mt-1 font-sans text-sm text-muted">{o.p}</div>}
          </button>
        ))}
      </div>
      {picked !== null && (
        <>
          <Feedback ok={correct} />
          <WordSummary word={word} />
          <div className="mt-4 flex">
            <ContinueButton onClick={() => onAnswer({ correct })} />
          </div>
        </>
      )}
    </div>
  )
}
