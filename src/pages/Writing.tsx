import { useSearchParams } from 'react-router-dom'
import { PageHeader, Tabs } from '@/components/ui'
import { CharacterPractice } from '@/components/writing/CharacterPractice'
import { Composition } from '@/components/writing/Composition'
import { CorrectionDrill, TranslationDrill } from '@/components/writing/SentenceDrills'

type Tab = 'chars' | 'translation' | 'correction' | 'composition'

const TABS: { id: Tab; label: string }[] = [
  { id: 'chars', label: 'Caracteres' },
  { id: 'translation', label: 'Traducción' },
  { id: 'correction', label: 'Corrección' },
  { id: 'composition', label: 'Redacción' },
]

export default function Writing() {
  const [params, setParams] = useSearchParams()
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'chars') as Tab
  return (
    <div>
      <PageHeader title="Escritura" subtitle="Orden de trazos, traducción, corrección de errores y redacción." />
      <Tabs tabs={TABS} value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} />
      {tab === 'chars' && <CharacterPractice />}
      {tab === 'translation' && <TranslationDrill />}
      {tab === 'correction' && <CorrectionDrill />}
      {tab === 'composition' && <Composition />}
    </div>
  )
}
