import { useState } from 'react'
import { Badge, Button, Card, Feedback, Loading, ProgressBar, cn } from '@/components/ui'
import { countHanzi, keywordHits } from '@/lib/answers'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'

export function Composition() {
  const w = useData('writing')
  const drafts = useProgress((s) => s.drafts)
  const setDraft = useProgress((s) => s.setDraft)
  const results = useProgress((s) => s.writing)
  const saveResult = useProgress((s) => s.saveResult)
  const [id, setId] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)

  if (!w) return <Loading />
  const comps = [...w.compositions].sort((a, b) => b.level.localeCompare(a.level))
  const comp = comps.find((c) => c.id === id)

  if (!comp)
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {comps.map((c) => {
          const r = results[c.id]
          const draftLen = countHanzi(drafts[c.id] ?? '')
          return (
            <Card key={c.id} onClick={() => setId(c.id)}>
              <div className="flex items-center gap-2">
                <Badge>HSK {c.level}</Badge>
                {r && <Badge className="bg-ok/20 text-ok">Completada</Badge>}
                {!r && draftLen > 0 && <Badge className="bg-gold/20 text-gold-dark">Borrador · {draftLen} car.</Badge>}
              </div>
              <div className="mt-2 font-medium">{c.titleEs}</div>
              <p className="mt-1 text-sm text-muted">{c.promptEs}</p>
            </Card>
          )
        })}
      </div>
    )

  const text = drafts[comp.id] ?? ''
  const count = countHanzi(text)
  const hits = keywordHits(text, comp.keywords)
  const enough = count >= comp.minChars
  const done = results[comp.id]

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={() => setId(null)}>
        ← Todas las redacciones
      </Button>
      <Card>
        <div className="flex items-center gap-2">
          <Badge>HSK {comp.level}</Badge>
          {done && <Badge className="bg-ok/20 text-ok">Completada</Badge>}
        </div>
        <h2 className="mt-2 text-lg font-semibold">{comp.titleEs}</h2>
        <p className="mt-1">{comp.promptEs}</p>
        <p className="hanzi-sans mt-2 text-lg">{comp.promptZh}</p>
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <div className="font-medium">Gramática útil</div>
            <ul className="hanzi-sans mt-1 list-disc pl-5">
              {comp.usefulGrammar.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="font-medium">Palabras clave ({hits.found.length}/{comp.keywords.length})</div>
            <div className="mt-1 flex flex-wrap gap-2">
              {comp.keywords.map((k) => (
                <span key={k} className={cn('hanzi-sans rounded px-2 py-0.5', hits.found.includes(k) ? 'bg-ok/20 text-ok' : 'bg-surface-2 text-muted')}>
                  {hits.found.includes(k) ? '✓ ' : ''}
                  {k}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Card>
      <textarea
        lang="zh-CN"
        value={text}
        onChange={(e) => {
          setDraft(comp.id, e.target.value)
          setJustSaved(false)
        }}
        rows={10}
        placeholder="Escribe aquí tu redacción en chino. Se guarda automáticamente."
        className="hanzi-sans w-full rounded-xl border border-line bg-surface p-4 text-lg leading-relaxed outline-none focus:border-accent"
      />
      <div>
        <div className="mb-1 flex justify-between text-sm text-muted">
          <span>
            {count} / {comp.minChars} caracteres chinos
          </span>
          <span>Borrador guardado en este navegador</span>
        </div>
        <ProgressBar value={count} max={comp.minChars} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          disabled={!enough}
          onClick={() => {
            saveResult('writing', comp.id, hits.found.length, comp.keywords.length)
            setJustSaved(true)
          }}
        >
          Marcar como completada
        </Button>
        {!enough && <span className="text-sm text-muted">Necesitas al menos {comp.minChars} caracteres.</span>}
      </div>
      {justSaved && (
        <Feedback ok title="Redacción completada">
          Has usado {hits.found.length} de {comp.keywords.length} palabras clave.
          {hits.missing.length > 0 && (
            <>
              {' '}
              Te faltan: <span className="hanzi-sans">{hits.missing.join('、')}</span>.
            </>
          )}
        </Feedback>
      )}
      <p className="text-xs text-muted">
        Aviso: la aplicación no corrige automáticamente la gramática de las redacciones. Solo cuenta los caracteres y comprueba si usas las
        palabras clave. Para corregir el contenido, revísalo con un profesor o compáralo con las lecciones de gramática.
      </p>
    </div>
  )
}
