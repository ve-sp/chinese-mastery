import { useEffect, useMemo, useRef, useState } from 'react'
import { PinyinFeedbackView, safeCheckPinyin, WordSummary } from '@/components/WordExercise'
import { AudioButton, Button, Card, Loading, PageHeader, Select, Tabs, TextInput } from '@/components/ui'
import { shuffle } from '@/lib/answers'
import { unitOfWord, useData } from '@/lib/data'
import type { PinyinFeedback } from '@/lib/pinyin-feedback'
import { speak } from '@/lib/tts'
import { useProgress } from '@/lib/store'
import type { Word } from '@/lib/types'

type Tab = 'practice' | 'tones'

export default function Pinyin() {
  const [tab, setTab] = useState<Tab>('practice')
  return (
    <div>
      <PageHeader
        title="Pinyin"
        subtitle="Escribe el pinyin y el corrector te dice si fallan la inicial, la final o el tono. Acepta marcas (hǎo), números (hao3), v o u: para ü. Sin reconocimiento de voz."
      />
      <Tabs
        tabs={[
          { id: 'practice', label: 'Práctica escrita' },
          { id: 'tones', label: 'Tonos y cambios tonales' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'practice' ? <Practice /> : <Tones />}
    </div>
  )
}

function Practice() {
  const words = useData('hsk-core')
  const course = useData('course')
  const learned = useProgress((s) => s.learned)
  const record = useProgress((s) => s.record)
  const [source, setSource] = useState('4')
  const [mode, setMode] = useState<'hanzi' | 'audio'>('hanzi')
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const [i, setI] = useState(0)
  const [value, setValue] = useState('')
  const [fb, setFb] = useState<PinyinFeedback | null>(null)
  const [score, setScore] = useState({ c: 0, t: 0 })
  const [errors, setErrors] = useState<Record<string, number>>({})
  const input = useRef<HTMLInputElement>(null)

  const list = useMemo(() => {
    if (!words || !course) return []
    const unitOf = unitOfWord(course.units)
    let l: Word[]
    if (source === 'learned') l = words.filter((w) => learned[w.id])
    else if (source.startsWith('u')) l = words.filter((w) => String(unitOf.get(w.seq)) === source.slice(1))
    else l = words.filter((w) => w.lvl === source)
    // skip words with two alternative readings in one entry (谁 shéi/shuí) — they are fine but confusing here
    return shuffle(
      l.filter((w) => !w.p.includes('/')),
      seed,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, course, source, seed])

  const w = list[i % Math.max(1, list.length)]
  useEffect(() => {
    input.current?.focus()
    if (w && mode === 'audio') speak(w.h)
  }, [w, mode])

  if (!words || !course) return <Loading />

  const final = fb && fb.status !== 'invalid-input' && fb.status !== 'missing-answer'
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (final) return next()
    const f = safeCheckPinyin(w.p, value)
    if (!f) return
    setFb(f)
    if (f.status === 'invalid-input' || f.status === 'missing-answer') return
    record('pinyin', f.isCorrect ? 1 : 0)
    setScore((s) => ({ c: s.c + (f.isCorrect ? 1 : 0), t: s.t + 1 }))
    if (!f.isCorrect) {
      setErrors((er) => {
        const n = { ...er }
        for (const e of f.errors) n[e.kind] = (n[e.kind] ?? 0) + 1
        if (f.status === 'wrong-syllable-count') n.sílabas = (n.sílabas ?? 0) + 1
        return n
      })
    }
    if (mode === 'hanzi') speak(w.h)
  }
  const next = () => {
    setFb(null)
    setValue('')
    setI(i + 1)
  }
  const KIND: Record<string, string> = { initial: 'inicial', final: 'final', tone: 'tono', erhua: 'erhua', sílabas: 'nº de sílabas' }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Select
          value={source}
          onChange={(v) => {
            setSource(v)
            setI(0)
            setFb(null)
            setValue('')
          }}
          options={[
            { value: 'learned', label: 'Mis palabras en estudio' },
            ...['4', '3', '2', '1'].map((l) => ({ value: l, label: `HSK ${l}` })),
            ...course.units.map((u) => ({ value: `u${u.unit}`, label: `Unidad ${u.unit} · ${u.titleEs}` })),
          ]}
        />
        <Select
          value={mode}
          onChange={(v) => setMode(v)}
          options={[
            { value: 'hanzi', label: 'Ver hanzi → escribir pinyin' },
            { value: 'audio', label: 'Escuchar → escribir pinyin (dictado)' },
          ]}
        />
        <Button variant="ghost" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>
          Barajar
        </Button>
        <div className="ml-auto self-center text-sm text-muted">
          Sesión: {score.c}/{score.t} correctas
          {Object.keys(errors).length > 0 && <> · Fallos: {Object.entries(errors).map(([k, v]) => `${KIND[k] ?? k} ${v}`).join(', ')}</>}
        </div>
      </div>
      {!w ? (
        <Card>No hay palabras en esta selección. Elige otra fuente.</Card>
      ) : (
        <Card className="p-6">
          {mode === 'hanzi' ? (
            <>
              <div className="hanzi text-center text-6xl">{w.h}</div>
              <div className="mt-2 text-center text-muted">{w.es}</div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <AudioButton text={w.h} label="Escuchar otra vez" />
              <button className="text-sm text-muted underline" onClick={() => speak(w.h, { rate: 0.6 })}>
                Más lento
              </button>
              {final && <div className="hanzi text-5xl">{w.h}</div>}
            </div>
          )}
          <form onSubmit={submit} className="mt-6 flex gap-2">
            <TextInput ref={input} value={value} onChange={(e) => setValue(e.target.value)} readOnly={!!final} placeholder="p. ej. ni3 hao3 o nǐ hǎo" />
            <Button variant="primary" type="submit" disabled={!final && !value.trim()}>
              {final ? 'Siguiente' : 'Comprobar'}
            </Button>
          </form>
          {fb && <PinyinFeedbackView fb={fb} />}
          {final && <WordSummary word={w} />}
        </Card>
      )}
    </div>
  )
}

function Tones() {
  const p = useData('pronunciation')
  if (!p) return <Loading />
  return (
    <div className="space-y-4">
      {p.tones.map((t) => (
        <Card key={t.tone}>
          <div className="flex items-baseline gap-3">
            <h3 className={`text-lg font-semibold tone-${t.tone}`}>{t.nameEs}</h3>
            <span className="text-sm text-muted">contorno {t.contour}</span>
          </div>
          <p className="mt-2 text-sm">{t.descriptionEs}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {t.examples.map((e) => (
              <button key={e.zh} onClick={() => speak(e.zh)} className="rounded-lg border border-line px-3 py-1.5 text-left hover:bg-surface-2">
                <span className="hanzi text-xl">{e.zh}</span> <span className={`tone-${t.tone}`}>{e.pinyin}</span>
                <span className="ml-1 text-xs text-muted">{e.es}</span>
              </button>
            ))}
          </div>
        </Card>
      ))}
      <h2 className="pt-4 text-lg font-semibold">Cambios tonales (sandhi)</h2>
      <p className="text-sm text-muted">
        El corrector compara el pinyin tal como se escribe (tonos léxicos): 你好 se escribe nǐ hǎo aunque se pronuncie ní hǎo.
      </p>
      {p.sandhi.map((s) => (
        <Card key={s.id}>
          <h3 className="font-semibold">{s.titleEs}</h3>
          <p className="mt-2 text-sm">{s.ruleEs}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {s.examples.map((e) => (
              <button key={e.zh} onClick={() => speak(e.zh)} className="rounded-lg border border-line px-3 py-2 text-left text-sm hover:bg-surface-2">
                <span className="hanzi text-lg">{e.zh}</span> · se escribe <b>{e.written}</b> · se dice <b>{e.spoken}</b> — {e.es}
              </button>
            ))}
          </div>
        </Card>
      ))}
    </div>
  )
}
