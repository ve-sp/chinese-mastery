import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { HanziCanvas } from '@/components/HanziCanvas'
import { AudioButton, Badge, Button, Card, Empty, Loading, cn } from '@/components/ui'
import { meaningsOf } from '@/lib/answers'
import { unitOfWord, useData, wordIndex } from '@/lib/data'
import { toPinyin } from '@/lib/segment'
import { cardKey, DIMS, DIM_LABEL, formatInterval, masteryOf, MASTERY_COLOR } from '@/lib/srs'
import { useProgress } from '@/lib/store'

export default function WordDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const words = useData('hsk-core')
  const course = useData('course')
  const chars = useData('characters')
  const cards = useProgress((s) => s.cards)
  const learned = useProgress((s) => s.learned)
  const introduceWord = useProgress((s) => s.introduceWord)
  const [runId, setRunId] = useState(0)

  if (!words || !course || !chars) return <Loading />
  const idx = wordIndex(words)
  const w = idx.byId.get(id ?? '')
  if (!w) return <Empty>Palabra no encontrada.</Empty>
  const unit = unitOfWord(course.units).get(w.seq)
  const hanzi = [...w.h].filter((c) => /\p{Script=Han}/u.test(c))
  const homographs = words.filter((x) => x.h === w.h && x.id !== w.id)

  return (
    <div>
      <button onClick={() => navigate(-1)} className="mb-4 text-sm text-muted underline">
        ← Volver
      </button>
      <Card className="p-6">
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <span className="hanzi text-7xl">{w.h}</span>
              <AudioButton text={w.h} />
            </div>
            <div className="mt-2 text-2xl">{w.p}</div>
            <div className="mt-3 text-xl font-medium">{meaningsOf(w.es, w.esAlt).join(' · ')}</div>
            <div className="mt-1 text-sm text-muted">Inglés (CC-CEDICT): {w.en}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge>HSK {w.lvl}</Badge>
              {unit && (
                <Link to={`/course/${unit}`}>
                  <Badge className="bg-gold/20 text-gold-dark">Unidad {unit}</Badge>
                </Link>
              )}
              {w.pos.map((p) => (
                <Badge key={p}>{p}</Badge>
              ))}
              <Badge>Frecuencia nº {w.fr}</Badge>
            </div>
            {w.mn && (
              <p className="mt-4 rounded-lg bg-gold/10 px-3 py-2 text-sm">
                <b>Truco:</b> {w.mn}
              </p>
            )}
          </div>
          <div>
            {!learned[w.id] ? (
              <Button variant="primary" onClick={() => introduceWord(w.id)}>
                Añadir a mi estudio
              </Button>
            ) : (
              <span className="text-sm text-ok">En estudio desde {new Date(learned[w.id]).toLocaleDateString('es-ES')}</span>
            )}
          </div>
        </div>
        {homographs.length > 0 && (
          <div className="mt-3 text-sm text-muted">
            Otra acepción:{' '}
            {homographs.map((h) => (
              <Link key={h.id} to={`/vocab/${h.id}`} className="mr-2 underline">
                {h.p} — {h.es} (HSK {h.lvl})
              </Link>
            ))}
          </div>
        )}
      </Card>

      {learned[w.id] && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {DIMS.map((d) => {
            const c = cards[cardKey(w.id, d)]
            const m = masteryOf(c)
            const dueIn = c ? new Date(c.due).getTime() - Date.now() : 0
            return (
              <div key={d} className="rounded-xl border border-line bg-surface p-3">
                <div className="text-xs text-muted">{DIM_LABEL[d]}</div>
                <span className={cn('mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium', MASTERY_COLOR[m])}>{m}</span>
                {c && (
                  <div className="mt-1 text-xs text-muted">
                    {dueIn <= 0 ? 'Pendiente ahora' : `Próximo repaso: ${formatInterval(dueIn)}`}
                    <br />
                    Aciertos: {c.correct}/{c.total}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {w.ex.length > 0 && (
        <Card className="mt-4">
          <h2 className="mb-3 font-semibold">Ejemplos</h2>
          <div className="space-y-3">
            {w.ex.map((e, i) => (
              <div key={i} className="flex items-start gap-2">
                <AudioButton text={e.zh} size="sm" />
                <div>
                  <div className="hanzi-sans text-lg">{e.zh}</div>
                  <div className="text-sm text-muted">{toPinyin(e.zh)}</div>
                  <div className="text-sm">{e.es}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="mt-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Caracteres y orden de trazos</h2>
          <Button size="sm" onClick={() => setRunId((r) => r + 1)}>
            Repetir animación
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {hanzi.map((c, i) => {
            const info = chars[c]
            return (
              <div key={i} className="flex gap-4">
                <HanziCanvas char={c} mode="animate" size={130} runId={runId} />
                <div className="text-sm">
                  <div className="hanzi text-2xl">{c}</div>
                  {info && (
                    <>
                      <div>{info.py.join(', ')}</div>
                      <div className="text-muted">Trazos: {info.sc} · Radical: {info.rad}</div>
                      {info.dec && !info.dec.includes('？') && <div className="text-muted">Composición: {info.dec}</div>}
                      <div className="mt-1 text-muted">Definición (inglés): {info.def}</div>
                    </>
                  )}
                  <Link to={`/writing?tab=chars&char=${encodeURIComponent(c)}`} className="mt-1 inline-block underline">
                    Practicar escritura
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
