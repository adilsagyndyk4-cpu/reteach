// Голос робота: синтез речи + «липсинк» (насколько открыт рот в каждый момент)
// и распознавание речи ученика. Всё на Web Speech API, прямо в браузере.
//
// Как двигается рот: браузер не отдаёт громкость синтезатора, поэтому мы сами
// «читаем» текст с той же скоростью, что и голос: гласная — рот открыт,
// согласная — приоткрыт, пробел и знаки препинания — закрыт.
// События onboundary (начало каждого слова) подстраивают позицию под реальный голос.

import type { Lang } from './i18n'
import { SPEECH_LANG } from './i18n'

/* ===== Уровень открытия рта: маленький store для TvAvatar ===== */

let mouth = 0
const mouthListeners = new Set<(v: number) => void>()
const setMouth = (v: number) => { mouth = v; mouthListeners.forEach((l) => l(v)) }
export function subscribeMouth(l: (v: number) => void) {
  mouthListeners.add(l)
  l(mouth)
  return () => { mouthListeners.delete(l) }
}

// Насколько открыт рот на каждой букве
const OPEN: Record<string, number> = { а: 1, о: 0.9, я: 0.95, э: 0.8, е: 0.7, ё: 0.85, ы: 0.55, и: 0.5, у: 0.45, ю: 0.5, ә: 0.95, ө: 0.8, ү: 0.45, ұ: 0.5, і: 0.5, a: 1, o: 0.9, e: 0.7, i: 0.5, u: 0.45, y: 0.5 }
const shapeAt = (ch: string | undefined) => {
  if (!ch || /[\s.,!?;:—–\-()«»"]/.test(ch)) return 0.04
  return OPEN[ch.toLowerCase()] ?? 0.22
}

/* ===== Синтез речи ===== */

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

/** Самый «живой» голос для языка: сначала нейронные (Natural / Online / Google) */
function pickVoice(lang: string) {
  const voices = speechSynthesis.getVoices()
  const base = lang.slice(0, 2)
  const same = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(base))
  const score = (v: SpeechSynthesisVoice) => (/natural|neural|online/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (v.lang.toLowerCase() === lang.toLowerCase() ? 1 : 0)
  return same.sort((a, b) => score(b) - score(a))[0]
}
// Список голосов в Chrome приходит асинхронно — просто «будим» его заранее
if (canSpeak) { speechSynthesis.getVoices(); speechSynthesis.addEventListener?.('voiceschanged', () => speechSynthesis.getVoices()) }

let tick = 0 // таймер анимации рта (~30 кадров/с; rAF в фоне браузер может «замораживать»)
let current: SpeechSynthesisUtterance | null = null

export interface SpeakHandlers {
  onStart?: () => void
  onWord?: (charIndex: number) => void
  onEnd?: () => void
}

/** Произнести текст; рот двигается, пока звучит голос. Возвращает функцию остановки. */
export function speak(text: string, lang: Lang, h: SpeakHandlers = {}) {
  stopSpeaking()
  const clean = text.replace(/\p{Extended_Pictographic}/gu, '').trim()
  const fallbackTimer = { id: 0 }

  // Без синтезатора просто «проговариваем» текст ртом по таймеру
  const cps = 14 // примерная скорость речи, символов в секунду
  let pos = 0
  let posAt = performance.now()
  let speaking = true
  let level = 0

  const loop = () => {
    if (!speaking) return
    const now = performance.now()
    const i = Math.min(clean.length - 1, Math.floor(pos + ((now - posAt) / 1000) * cps))
    // Небольшое «дрожание» — чтобы рот не двигался как метроном
    const target = shapeAt(clean[i]) * (0.8 + 0.2 * Math.sin(now / 37))
    level += (target - level) * 0.5
    setMouth(level)
  }
  const finish = () => {
    if (!speaking) return
    speaking = false
    clearInterval(tick)
    clearTimeout(fallbackTimer.id)
    setMouth(0)
    h.onEnd?.()
  }

  if (!canSpeak || !clean) {
    h.onStart?.()
    tick = window.setInterval(loop, 33)
    fallbackTimer.id = window.setTimeout(finish, (clean.length / cps) * 1000 + 300)
    return () => finish()
  }

  const u = new SpeechSynthesisUtterance(clean)
  u.lang = SPEECH_LANG[lang]
  const v = pickVoice(u.lang) ?? (lang === 'kz' ? pickVoice('ru-RU') : undefined)
  if (v) u.voice = v
  u.rate = 1.02
  u.pitch = 1.15 // чуть выше обычного — голос юного робота
  u.onstart = () => { posAt = performance.now(); h.onStart?.(); clearInterval(tick); tick = window.setInterval(loop, 33) }
  u.onboundary = (e) => {
    // Подстраиваем «чтение» под настоящий голос
    pos = e.charIndex
    posAt = performance.now()
    h.onWord?.(e.charIndex)
  }
  u.onend = finish
  u.onerror = finish
  current = u
  speechSynthesis.speak(u)
  // Страховка: если браузер так и не сообщил о конце речи
  fallbackTimer.id = window.setTimeout(finish, (clean.length / 8) * 1000 + 4000)
  return () => { if (current === u) speechSynthesis.cancel(); finish() }
}

export function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel()
  current = null
  clearInterval(tick)
  setMouth(0)
}

/* ===== Распознавание речи ===== */

interface SRResult { isFinal: boolean; 0: { transcript: string } }
interface SREvent { resultIndex: number; results: ArrayLike<SRResult> }
export interface Recognizer {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: SREvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

const SR: (new () => Recognizer) | undefined =
  typeof window === 'undefined'
    ? undefined
    : (window as unknown as { SpeechRecognition?: new () => Recognizer }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => Recognizer }).webkitSpeechRecognition

export const canListen = Boolean(SR)

export interface ListenHandlers {
  onInterim: (text: string) => void
  onFinal: (text: string) => void
  onNothing: () => void // тишина — ученик ничего не сказал
  onError: (code: string) => void
}

/** Слушать одну фразу ученика. Возвращает функцию отмены. */
export function listenOnce(lang: Lang, h: ListenHandlers) {
  if (!SR) { h.onError('unsupported'); return () => {} }
  const r = new SR()
  r.lang = SPEECH_LANG[lang]
  r.interimResults = true
  r.continuous = false
  let final = ''
  let cancelled = false
  r.onresult = (e) => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i]
      if (res.isFinal) final += res[0].transcript
      else interim += res[0].transcript
    }
    h.onInterim((final + interim).trim())
  }
  r.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') { cancelled = true; h.onError(e.error) } }
  r.onend = () => {
    if (cancelled) return
    if (final.trim()) h.onFinal(final.trim())
    else h.onNothing()
  }
  try { r.start() } catch { h.onError('start') }
  return () => { cancelled = true; r.abort() }
}
