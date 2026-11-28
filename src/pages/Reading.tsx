import { CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, Card, Loading, PageHeader, Tabs } from '@/components/ui'
import { useData } from '@/lib/data'
import { useProgress } from '@/lib/store'

type LevelFilter = 'all' | '1' | '2' | '3' | '4'

export default function Reading() {
  const stories = useData('stories')
  const results = useProgress((s) => s.reading)
  const navigate = useNavigate()
  const [level, setLevel] = useState<LevelFilter>('4')

  if (!stories) return <Loading />

  const list = stories.filter((s) => level === 'all' || s.level === level)
  const doneCount = stories.filter((s) => results[s.id]).length

  return (
    <div>
      <PageHeader
        title="Lectura"
        subtitle={`Textos graduados con pinyin, traducción, audio y preguntas de comprensión · ${doneCount} de ${stories.length} completados`}
      />
      <Tabs
        value={level}
        onChange={setLevel}
        tabs={[
          { id: '4', label: `HSK 4 (${stories.filter((s) => s.level === '4').length})` },
          { id: '3', label: 'HSK 3' },
          { id: '2', label: 'HSK 2' },
          { id: '1', label: 'HSK 1' },
          { id: 'all', label: 'Todos' },
        ]}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((s) => {
          const r = results[s.id]
          return (
            <Card key={s.id} onClick={() => navigate(`/reading/${s.id}`)}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="hanzi text-xl">{s.titleZh}</div>
                  <div className="text-sm font-medium">{s.titleEs}</div>
                </div>
                {r && <CheckCircle2 className="h-5 w-5 shrink-0 text-ok" aria-label="Completado" />}
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-muted">{s.summaryEs}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge>HSK {s.level}</Badge>
                {s.unit && <Badge>Unidad {s.unit}</Badge>}
                <Badge>{s.sentences.length} frases</Badge>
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
