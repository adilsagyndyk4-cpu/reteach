// Живой голосовой разговор с роботом.
// Цикл: робот говорит → слушаем ученика → думаем (Claude или демо) → робот отвечает → снова слушаем.
// Ученик может перебить робота, а если микрофона нет — писать текстом.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Emotion } from '@/components/tv/states'
import type { Topic } from '@/data/topics'
import { THEORY } from '@/data/theory'
import { useAuth } from '@/lib/auth'
import { newBrain, think } from '@/lib/brain'
import { useLang, type Lang } from '@/lib/i18n'
import { updateProgress } from '@/lib/progress'
import { canListen, listenOnce, prefetchSpeech, speak, stopSpeaking } from '@/lib/voice'

export type CallStatus = 'idle' | 'listening' | 'thinking' | 'speaking'
export interface Line { who: 'me' | 'ai'; text: string }

/** Проверенные факты по теме — чтобы ИИ замечал ошибки ученика */
function factsOf(T: Topic) {
  const th = THEORY[T.id]
  return [
    ...(th ? [th.intro, ...th.sections, th.remember] : []),
    ...T.lesson.filter((s) => s.ok).map((s) => s.t),
    ...T.quiz.map((q) => `${q.q} — ${q.options[q.answer]}`),
  ].slice(0, 24)
}

export function useVoiceChat(T: Topic) {
  const { t, lang } = useLang()
  const { user } = useAuth()
  const [status, setStatus] = useState<CallStatus>('idle')
  const [emotion, setEmotion] = useState<Emotion>('neutral')
  const [lines, setLines] = useState<Line[]>([])
  const [interim, setInterim] = useState('')
  const [spoken, setSpoken] = useState(0) // сколько символов последней реплики робот уже произнёс
  const [aiMode, setAiMode] = useState<'claude' | 'demo'>('demo')
  const [error, setError] = useState('')
  const [covered, setCovered] = useState<Set<number>>(new Set())

  // Актуальные значения для колбэков речи (они живут дольше одного рендера)
  const r = useRef({ active: false, lines: [] as Line[], covered: new Set<number>(), turn: 0, silent: 0, lang: lang as Lang, cancelListen: () => {}, ai: false, denied: false, brain: newBrain(), sayId: 0 })
  r.current.lang = lang

  // Узнаём у сервера, подключён ли настоящий ИИ
  useEffect(() => {
    fetch('/api/talk').then((x) => (x.ok ? x.json() : null)).then((d) => {
      r.current.ai = Boolean(d?.ai)
      setAiMode(d?.ai ? 'claude' : 'demo')
    }).catch(() => {})
  }, [])

  const answerRef = useRef<(text: string) => void>(() => {}) // чтобы listen() всегда звал свежий answer()
  const push = (l: Line) => { r.current.lines = [...r.current.lines, l]; setLines(r.current.lines) }

  const listen = useCallback(() => {
    if (!r.current.active) return
    // Нет распознавания или микрофон запрещён — ждём текст (до нажатия на микрофон)
    if (!canListen || r.current.denied) { setStatus('idle'); setEmotion('neutral'); return }
    setStatus('listening')
    setEmotion('listening')
    setInterim('')
    r.current.cancelListen = listenOnce(r.current.lang, {
      onInterim: setInterim,
      onFinal: (text) => { r.current.silent = 0; setInterim(''); answerRef.current(text) },
      onNothing: () => {
        // Тишина: пару раз пробуем ещё, потом ждём нажатия на микрофон
        if (!r.current.active) return
        if (++r.current.silent < 3) listen()
        else { setStatus('idle'); setEmotion('neutral') }
      },
      onError: (code) => {
        setStatus('idle')
        setEmotion('confused')
        if (code === 'not-allowed' || code === 'service-not-allowed') r.current.denied = true
        setError(code === 'not-allowed' || code === 'service-not-allowed' ? t.voice.denied : t.voice.noMic)
      },
    })
  }, [t])

  /** Робот говорит по предложениям: первое звучит сразу, следующие уже готовятся на сервере.
   *  Так длинное объяснение начинается без паузы, а не после синтеза всего текста. */
  const say = useCallback((raw: string, emo: Emotion) => {
    const text = raw.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s{2,}/g, ' ').trim() // эмодзи не читаем вслух и не показываем
    push({ who: 'ai', text })
    r.current.brain.lastAi = text
    setEmotion(emo)
    setSpoken(0)
    const id = ++r.current.sayId // новая реплика отменяет продолжение старой
    // Режем на куски по предложениям, но короткие склеиваем (меньше запросов к синтезу)
    const parts: string[] = []
    for (const s of text.match(/[^.!?…]+[.!?…]*\s*/gu) ?? [text]) {
      if (parts.length && (parts[parts.length - 1].length < 40 || s.trim().length < 12)) parts[parts.length - 1] += s
      else parts.push(s)
    }
    prefetchSpeech(parts.slice(1).map((x) => x.trim()), r.current.lang)
    const next = (i: number, offset: number) => {
      if (id !== r.current.sayId) return
      if (i >= parts.length) {
        setSpoken(text.length)
        if (r.current.active) listen()
        else setStatus('idle')
        return
      }
      const chunk = parts[i]
      speak(chunk.trim(), r.current.lang, {
        onStart: () => setStatus('speaking'),
        onWord: (c) => setSpoken(offset + c),
        onEnd: () => { setSpoken(offset + chunk.length); next(i + 1, offset + chunk.length) },
      })
    }
    next(0, 0)
  }, [listen])

  const answer = useCallback(async (text: string) => {
    const clean = text.trim()
    if (!clean || !r.current.active) return
    r.current.cancelListen()
    r.current.sayId++
    stopSpeaking()
    push({ who: 'me', text: clean })
    setStatus('thinking')
    setEmotion('thinking')
    r.current.turn++
    // Небольшой опыт за содержательную реплику
    if (clean.length > 15) updateProgress(user?.id, (p) => ({ ...p, xp: p.xp + 3 }))

    let reply: { text: string; emotion: Emotion } | null = null
    if (r.current.ai) {
      try {
        const res = await fetch('/api/talk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lang: r.current.lang,
            topic: { name: T.name, subject: T.subject, grade: T.grade, gaps: T.gaps, facts: factsOf(T) },
            history: r.current.lines,
          }),
        })
        if (res.ok) reply = await res.json()
      } catch { /* сеть недоступна — ответит демо */ }
    }
    // «Мозг» всё равно ведёт «карту пробелов», чтобы прогресс был виден в обоих режимах
    const d = think(T, r.current.lang, clean, r.current.brain)
    if (d.learned.length) {
      r.current.covered = new Set([...r.current.covered, ...d.learned])
      setCovered(r.current.covered)
    }
    if (!reply) {
      await new Promise((ok) => setTimeout(ok, 250 + Math.random() * 250)) // «думает», но быстро
      reply = d
    }
    if (r.current.active) say(reply.text, reply.emotion)
  }, [T, say, user?.id])
  answerRef.current = (text) => { void answer(text) }

  /** Начать звонок: робот здоровается и начинает слушать */
  const start = useCallback(() => {
    r.current.active = true
    r.current.silent = 0
    setError('')
    if (!r.current.lines.length) say(t.voice.greet.replace('{t}', T.name), 'love')
    else listen()
  }, [T, t, say, listen])

  /** Завершить звонок */
  const stop = useCallback(() => {
    r.current.active = false
    r.current.sayId++
    r.current.cancelListen()
    stopSpeaking()
    setInterim('')
    setStatus('idle')
    setEmotion('neutral')
  }, [])

  /** Кнопка микрофона: перебить робота или снова начать слушать */
  const mic = useCallback(() => {
    r.current.active = true
    r.current.silent = 0
    setError('')
    r.current.denied = false // ученик сам нажал — пробуем микрофон ещё раз
    if (status === 'listening') { r.current.cancelListen(); setStatus('idle'); return }
    r.current.sayId++
    stopSpeaking()
    listen()
  }, [status, listen])

  const sendText = useCallback((text: string) => {
    r.current.active = true
    void answer(text)
  }, [answer])

  // Уходим со страницы — замолкаем
  useEffect(() => () => { r.current.active = false; r.current.sayId++; r.current.cancelListen(); stopSpeaking() }, [])

  return { status, emotion, lines, interim, spoken, aiMode, error, covered, start, stop, mic, sendText, canListen }
}
