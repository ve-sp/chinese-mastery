/* eslint-disable @typescript-eslint/no-explicit-any */
import HanziWriter from 'hanzi-writer'
import { useEffect, useRef, useState } from 'react'

export type HanziMode = 'view' | 'animate' | 'guided' | 'quiz'

const loader = (char: string, onLoad: (d: any) => void, onError: (e?: unknown) => void) => {
  fetch(`${import.meta.env.BASE_URL}data/hanzi/${encodeURIComponent(char)}.json`)
    .then((r) => {
      if (!r.ok) throw new Error('sin datos')
      return r.json()
    })
    .then(onLoad, onError)
}

/**
 * Stroke-order canvas built on Hanzi Writer.
 * - view: static character
 * - animate: plays the stroke animation (loops while `loop`)
 * - guided: quiz with the character outline visible and hints after 2 misses
 * - quiz: free writing from memory (no outline, hint after 3 misses)
 */
export function HanziCanvas({
  char,
  mode,
  size = 220,
  loop = false,
  onComplete,
  onMistake,
  runId = 0,
}: {
  char: string
  mode: HanziMode
  size?: number
  loop?: boolean
  onComplete?: (mistakes: number) => void
  onMistake?: (total: number) => void
  /** Change to restart the current mode. */
  runId?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)
  const cb = useRef({ onComplete, onMistake })
  cb.current = { onComplete, onMistake }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.innerHTML = ''
    setError(false)
    const dark = document.documentElement.classList.contains('dark')
    const writer = HanziWriter.create(el, char, {
      width: size,
      height: size,
      padding: 8,
      showOutline: mode !== 'quiz',
      showCharacter: mode === 'view',
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 250,
      strokeColor: dark ? '#eceae4' : '#17212f',
      outlineColor: dark ? '#2b3a50' : '#e2e3df',
      drawingColor: dark ? '#d9b879' : '#243449',
      highlightColor: '#88a795',
      radicalColor: null,
      charDataLoader: loader as never,
      onLoadCharDataError: () => setError(true),
    })
    let cancelled = false
    if (mode === 'animate') {
      if (loop) writer.loopCharacterAnimation()
      else writer.animateCharacter()
    } else if (mode === 'guided' || mode === 'quiz') {
      writer.quiz({
        showHintAfterMisses: mode === 'guided' ? 2 : 3,
        leniency: 1.1,
        onMistake: (d) => !cancelled && cb.current.onMistake?.(d.totalMistakes),
        onComplete: (s) => !cancelled && cb.current.onComplete?.(s.totalMistakes),
      })
    }
    return () => {
      cancelled = true
      try {
        writer.cancelQuiz()
        writer.pauseAnimation()
      } catch {
        /* writer not ready */
      }
      el.innerHTML = ''
    }
  }, [char, mode, size, loop, runId])

  return (
    <div className="relative inline-block rounded-lg border border-line bg-surface" style={{ width: size, height: size }}>
      {/* 米字格 grid */}
      <svg className="pointer-events-none absolute inset-0" width={size} height={size}>
        <g stroke="var(--line)" strokeDasharray="4 4" strokeWidth="1">
          <line x1="0" y1="0" x2={size} y2={size} />
          <line x1={size} y1="0" x2="0" y2={size} />
          <line x1={size / 2} y1="0" x2={size / 2} y2={size} />
          <line x1="0" y1={size / 2} x2={size} y2={size / 2} />
        </g>
      </svg>
      <div ref={ref} className="relative" />
      {error && <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">Sin datos de trazos para {char}</div>}
    </div>
  )
}

/** Stroke count from the hanzi data file (cached). */
const strokeCache = new Map<string, Promise<number>>()
export function strokeCount(char: string): Promise<number> {
  let p = strokeCache.get(char)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}data/hanzi/${encodeURIComponent(char)}.json`)
      .then((r) => r.json())
      .then((d: { strokes: string[] }) => d.strokes.length)
      .catch(() => 0)
    strokeCache.set(char, p)
  }
  return p
}
