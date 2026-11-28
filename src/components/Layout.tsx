import {
  BarChart3,
  BookOpen,
  BookText,
  Brain,
  GraduationCap,
  Headphones,
  Home,
  Layers,
  Menu,
  PenTool,
  RotateCcw,
  Sparkles,
  Type,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { dueCardKeys, useProgress } from '@/lib/store'
import { cn } from './ui'

const NAV = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/course', label: 'Curso HSK 4', icon: GraduationCap },
  { to: '/learn', label: 'Aprender palabras', icon: Sparkles },
  { to: '/review', label: 'Repaso diario', icon: RotateCcw, badge: true },
  { to: '/vocab', label: 'Vocabulario', icon: BookOpen },
  { to: '/flashcards', label: 'Tarjetas', icon: Layers },
  { to: '/grammar', label: 'Gramática', icon: Brain },
  { to: '/reading', label: 'Lectura', icon: BookText },
  { to: '/listening', label: 'Comprensión auditiva', icon: Headphones },
  { to: '/writing', label: 'Escritura', icon: PenTool },
  { to: '/pinyin', label: 'Pinyin', icon: Type },
  { to: '/progress', label: 'Progreso y ajustes', icon: BarChart3 },
]

function useStudyTimer() {
  const addSeconds = useProgress((s) => s.addSeconds)
  useEffect(() => {
    let last = Date.now()
    const touch = () => (last = Date.now())
    const evs = ['pointerdown', 'keydown', 'scroll'] as const
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }))
    const t = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - last < 90_000) addSeconds(15)
    }, 15_000)
    return () => {
      clearInterval(t)
      evs.forEach((e) => window.removeEventListener(e, touch))
    }
  }, [addSeconds])
}

function useTheme() {
  const theme = useProgress((s) => s.settings.theme)
  useEffect(() => {
    try {
      localStorage.setItem('cm-theme', JSON.stringify(theme))
    } catch {
      /* ignore */
    }
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

export function Layout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const cards = useProgress((s) => s.cards)
  const audioCards = useProgress((s) => s.settings.audioCards)
  const setLastPath = useProgress((s) => s.setLastPath)
  // recompute due count every minute
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 60_000)
    return () => clearInterval(t)
  }, [])
  const due = useMemo(() => dueCardKeys(cards, new Date(), audioCards).length, [cards, audioCards, tick])

  useStudyTimer()
  useTheme()

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
    if (location.pathname !== '/' && location.pathname !== '/progress') setLastPath(location.pathname + location.search)
  }, [location.pathname, location.search, setLastPath])

  return (
    <div className="min-h-full lg:flex">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <span className="font-semibold">
          <span className="hanzi mr-1">汉</span> Chinese Mastery
        </span>
        <button onClick={() => setOpen((o) => !o)} className="rounded p-1 hover:bg-surface-2" aria-label="Menú">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 w-64 shrink-0 overflow-y-auto border-r border-line bg-surface px-3 py-5 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="mb-6 flex items-center gap-2 px-3">
          <div className="hanzi flex h-9 w-9 items-center justify-center rounded-lg bg-navy text-lg text-gold">汉</div>
          <div>
            <div className="font-semibold leading-tight">Chinese Mastery</div>
            <div className="text-xs text-muted">HSK 1–4 · uso personal</div>
          </div>
        </div>
        <nav className="space-y-0.5">
          {NAV.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm',
                  isActive ? 'bg-accent text-accent-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
                )
              }
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1">{label}</span>
              {badge && due > 0 && <span className="rounded-full bg-gold px-2 text-xs font-semibold text-navy">{due}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-20 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 lg:px-10 lg:py-10">
        <Outlet />
      </main>
    </div>
  )
}
