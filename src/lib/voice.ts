// Голос робота: синтез речи + «липсинк» (насколько открыт рот в каждый момент)
// и распознавание речи ученика.
//
// Основной голос — дикторский нейроголос с нашего сервера (/api/tts, Microsoft Edge TTS).
// Рот двигается по громкости настоящего звука (Web Audio, AnalyserNode).
// Если сервер не ответил — встроенный голос браузера (Web Speech API): там громкость
// недоступна, поэтому мы «читаем» текст с той же скоростью, что и голос:
// гласная — рот открыт, согласная — приоткрыт, пробел и знаки препинания — закрыт.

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

/* ===== Какой голос выбран: дикторский мужской / женский или встроенный в браузер ===== */

export type VoicePref = 'male' | 'female' | 'browser'
const PREF_KEY = 'reteach:voice'
const prefListeners = new Set<() => void>()
let pref: VoicePref = (() => {
  try { const v = localStorage.getItem(PREF_KEY); return v === 'female' || v === 'browser' ? v : 'male' } catch { return 'male' }
})()
export const getVoicePref = () => pref
export function setVoicePref(v: VoicePref) {
  pref = v
  try { localStorage.setItem(PREF_KEY, v) } catch { /* приватный режим */ }
  prefListeners.forEach((l) => l())
}
export function subscribeVoicePref(l: () => void) {
  prefListeners.add(l)
  return () => { prefListeners.delete(l) }
}

/* ===== Дикторский голос с сервера ===== */

let fails = 0 // сколько раз подряд сервер озвучки не ответил
const neuralDown = () => fails >= 3 // после 3 неудач подряд — до перезагрузки страницы говорим голосом браузера
const ttsUrl = (text: string, lang: Lang) => `/api/tts?${new URLSearchParams({ text, lang, voice: pref })}`
const cleanText = (text: string) => text.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s+/g, ' ').trim()

/* Предзагрузка: заранее просим сервер озвучить фразы, которые скоро понадобятся
   (вопросы онбординга). Потом они играют мгновенно — из кэша. Запросы идут по одному. */
const prefetched = new Set<string>()
let prefetchQueue: Promise<unknown> = Promise.resolve()
export function prefetchSpeech(texts: string[], lang: Lang) {
  if (pref === 'browser' || neuralDown()) return
  for (const raw of texts) {
    const url = ttsUrl(cleanText(raw), lang)
    if (!raw.trim() || prefetched.has(url)) continue
    prefetched.add(url)
    prefetchQueue = prefetchQueue.then(() => fetch(url).then((r) => r.blob()).catch(() => prefetched.delete(url)))
  }
}
let ctx: AudioContext | null = null
let audioEl: HTMLAudioElement | null = null
let audioSrc: MediaElementAudioSourceNode | null = null

/** Общий AudioContext: создаём лениво (браузер разрешает звук только после действия пользователя) */
function audioCtx() {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Индекс начала слова, которое сейчас звучит (для подсветки текста) */
const wordStart = (text: string, i: number) => { while (i > 0 && !/\s/.test(text[i - 1])) i--; return i }

/**
 * Озвучить текст нейроголосом. Возвращает false сразу, если этот путь недоступен,
 * а при ошибке во время загрузки вызывает onFail — тогда говорит встроенный голос.
 */
function speakNeural(text: string, lang: Lang, h: SpeakHandlers, onFail: () => void, isActive: () => boolean, finish: () => void) {
  if (pref === 'browser' || neuralDown() || typeof Audio === 'undefined') return false
  const a = new Audio(ttsUrl(text, lang))
  a.preload = 'auto'
  audioEl = a

  // Анализатор громкости — рот открывается по реальному звуку
  const c = audioCtx()
  let analyser: AnalyserNode | null = null
  let buf: Uint8Array<ArrayBuffer> | null = null
  if (c) {
    try {
      audioSrc = c.createMediaElementSource(a)
      analyser = c.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.35
      audioSrc.connect(analyser).connect(c.destination)
      buf = new Uint8Array(analyser.fftSize)
    } catch { analyser = null }
  }

  let started = false
  let level = 0
  let lastWord = -1
  // «Живо» только последнее аудио: после stopSpeaking() или новой реплики старое молчит
  const alive = () => isActive() && audioEl === a
  const fail = () => {
    if (started || !alive()) return
    fails++
    cleanupAudio()
    onFail()
  }
  // Страховка: сервер молчит дольше 4 секунд — эту фразу скажет голос браузера
  const slow = window.setTimeout(fail, 4000)

  const loop = () => {
    if (!alive() || a.paused) return
    let target: number
    if (analyser && buf) {
      analyser.getByteTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v }
      const rms = Math.sqrt(sum / buf.length)
      target = Math.min(1, Math.max(0, (rms - 0.015) * 5.5))
    } else {
      // Без Web Audio — по буквам, в такт проигрыванию
      const i = a.duration ? Math.floor((a.currentTime / a.duration) * text.length) : 0
      target = shapeAt(text[i])
    }
    level += (target - level) * (target > level ? 0.6 : 0.35)
    setMouth(level)
    // Примерная позиция в тексте — для подсветки уже сказанных слов
    if (a.duration && isFinite(a.duration)) {
      const w = wordStart(text, Math.min(text.length - 1, Math.floor((a.currentTime / a.duration) * text.length)))
      if (w !== lastWord) { lastWord = w; h.onWord?.(w) }
    }
  }

  a.addEventListener('playing', () => {
    if (!alive()) return
    clearTimeout(slow)
    fails = 0
    if (!started) { started = true; h.onStart?.() }
    clearInterval(tick)
    tick = window.setInterval(loop, 33)
  })
  a.addEventListener('ended', () => { clearTimeout(slow); if (alive()) finish() })
  a.addEventListener('error', () => { clearTimeout(slow); if (!alive()) return; if (started) finish(); else fail() })
  a.play().catch((e: DOMException) => {
    clearTimeout(slow)
    if (!alive()) return
    // Автозапуск звука запрещён браузером (ещё не было клика) — молча завершаем, без «запасного» голоса
    if (e?.name === 'NotAllowedError') { cleanupAudio(); finish(); return }
    fail()
  })
  return true
}

function cleanupAudio() {
  if (audioEl) { audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load() }
  try { audioSrc?.disconnect() } catch { /* уже отключён */ }
  audioEl = null
  audioSrc = null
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
  const clean = cleanText(text)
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

  // Дикторский голос с сервера; если не получится — продолжим ниже голосом браузера
  if (clean) {
    const started = speakNeural(clean, lang, h, () => speakBrowser(), () => speaking, finish)
    if (started) return () => { cleanupAudio(); finish() }
  }
  return speakBrowser()

  function speakBrowser() {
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
}

export function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel()
  cleanupAudio()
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
