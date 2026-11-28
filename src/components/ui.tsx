import clsx from 'clsx'
import { Loader2, Volume2, VolumeX } from 'lucide-react'
import { forwardRef, useRef, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react'
import { speak, useTtsAvailable } from '@/lib/tts'

export function cn(...a: Parameters<typeof clsx>) {
  return clsx(...a)
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'ok' | 'bad'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }

/**
 * Auto-focused buttons appear right after an answer is submitted with Enter.
 * The same key press must not also activate them, so clicks in the first
 * 300 ms after mount are ignored.
 */
export function useMountGuard(enabled: boolean | undefined) {
  const mounted = useRef(Date.now())
  return (e: MouseEvent) => {
    if (enabled && Date.now() - mounted.current < 300) {
      e.preventDefault()
      return true
    }
    return false
  }
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'secondary', size = 'md', className, onClick, ...props }, ref) {
  const guard = useMountGuard(props.autoFocus)
  return (
    <button
      ref={ref}
      {...props}
      onClick={(e) => {
        if (!guard(e)) onClick?.(e)
      }}
      className={cn(
        'inline-flex shrink-0 whitespace-nowrap items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' && 'px-2.5 py-1 text-sm',
        size === 'md' && 'px-4 py-2 text-sm',
        size === 'lg' && 'px-6 py-3 text-base',
        variant === 'primary' && 'bg-accent text-accent-ink hover:opacity-90',
        variant === 'secondary' && 'border border-line bg-surface text-ink hover:bg-surface-2',
        variant === 'ghost' && 'text-muted hover:bg-surface-2 hover:text-ink',
        variant === 'ok' && 'bg-ok text-white hover:opacity-90',
        variant === 'bad' && 'bg-bad text-white hover:opacity-90',
        className,
      )}
    />
  )
})

export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cn('rounded-xl border border-line bg-surface p-5', onClick && 'cursor-pointer hover:border-muted', className)}>
      {children}
    </div>
  )
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mb-5 flex flex-wrap gap-1 border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            '-mb-px border-b-2 px-3 py-2 text-sm font-medium',
            value === t.id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', className ?? 'bg-surface-2 text-muted')}>{children}</span>
}

export function ProgressBar({ value, max = 1, className }: { value: number; max?: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-surface-2', className)}>
      <div className="h-full rounded-full bg-sage transition-all" style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Loading({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-10 text-muted">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line p-8 text-center text-muted">{children}</div>
}

/** Plays Chinese text with the browser's TTS; shows a disabled icon when no Mandarin voice exists. */
export function AudioButton({ text, className, size = 'md', label }: { text: string; className?: string; size?: 'sm' | 'md'; label?: string }) {
  const ok = useTtsAvailable()
  const Icon = ok ? Volume2 : VolumeX
  return (
    <button
      type="button"
      disabled={!ok}
      title={ok ? 'Escuchar' : 'Audio no disponible: tu navegador no tiene voz en chino'}
      onClick={(e) => {
        e.stopPropagation()
        speak(text)
      }}
      className={cn(
        'inline-flex items-center gap-1 rounded-full text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-40',
        size === 'sm' ? 'p-1' : 'p-2',
        className,
      )}
    >
      <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />
      {label && <span className="text-sm">{label}</span>}
    </button>
  )
}

export function TtsWarning() {
  const ok = useTtsAvailable()
  if (ok) return null
  return (
    <div className="mb-4 rounded-lg border border-warn/40 bg-warn/10 px-4 py-2 text-sm text-warn">
      Audio no disponible: tu navegador no ofrece ninguna voz en chino mandarín. En Chrome suele estar disponible; en macOS puedes
      añadir una voz china en Ajustes del Sistema › Accesibilidad › Contenido leído.
    </div>
  )
}

/** Pinyin coloured by tone (expects tone-marked pinyin). */
export function Pinyin({ text, className }: { text: string; className?: string }) {
  return <span className={className}>{text}</span>
}

/** Correct / incorrect feedback panel. */
export function Feedback({ ok, title, children }: { ok: boolean; title?: string; children?: ReactNode }) {
  return (
    <div className={cn('mt-4 rounded-lg border px-4 py-3 animate-fade-in', ok ? 'border-ok/40 bg-ok/10' : 'border-bad/40 bg-bad/10')}>
      <div className={cn('font-semibold', ok ? 'text-ok' : 'text-bad')}>{title ?? (ok ? '¡Correcto!' : 'Incorrecto')}</div>
      {children && <div className="mt-1 text-sm text-ink">{children}</div>}
    </div>
  )
}

export const TextInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function TextInput(props, ref) {
  return (
    <input
      ref={ref}
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      {...props}
      className={cn('w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink outline-none focus:border-accent', props.className)}
    />
  )
})

export function Select<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className={cn('rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink', className)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  )
}
