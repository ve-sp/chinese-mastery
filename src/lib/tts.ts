import { useEffect, useState } from 'react'
import { useProgress } from './store'

/** Browser text-to-speech (Web Speech API). No audio files exist in the project. */

export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

function chineseVoices(): SpeechSynthesisVoice[] {
  if (!ttsSupported) return []
  return speechSynthesis
    .getVoices()
    .filter((v) => /^zh(-|_)?(CN|Hans)?/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang))
}

export function useChineseVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(chineseVoices)
  useEffect(() => {
    if (!ttsSupported) return
    const update = () => setVoices(chineseVoices())
    update()
    speechSynthesis.addEventListener('voiceschanged', update)
    return () => speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])
  return voices
}

function pickVoice(alt = false): SpeechSynthesisVoice | undefined {
  const voices = chineseVoices()
  if (!voices.length) return undefined
  const preferred = useProgress.getState().settings.voiceURI
  const main = voices.find((v) => v.voiceURI === preferred) ?? voices.find((v) => v.lang === 'zh-CN') ?? voices[0]
  if (!alt) return main
  return voices.find((v) => v !== main && v.lang === main.lang) ?? main
}

export interface SpeakOptions {
  rate?: number
  /** Use a second voice (or a different pitch) for dialogues. */
  alt?: boolean
  onEnd?: () => void
}

export function speak(text: string, opts: SpeakOptions = {}): void {
  if (!ttsSupported) return
  speechSynthesis.cancel()
  enqueue(text, opts)
}

export function enqueue(text: string, opts: SpeakOptions = {}): void {
  if (!ttsSupported) return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'zh-CN'
  const v = pickVoice(opts.alt)
  if (v) u.voice = v
  u.rate = opts.rate ?? useProgress.getState().settings.ttsRate
  if (opts.alt && v === pickVoice(false)) u.pitch = 1.35
  if (opts.onEnd) {
    u.onend = opts.onEnd
    u.onerror = opts.onEnd
  }
  speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (ttsSupported) speechSynthesis.cancel()
}

/** True when the browser offers at least one Mandarin voice. */
export function useTtsAvailable(): boolean {
  return useChineseVoices().length > 0
}
