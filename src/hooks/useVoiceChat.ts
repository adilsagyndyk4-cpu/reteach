// Живой голосовой разговор с роботом.
// Цикл: робот говорит → слушаем ученика → думаем (Claude или демо) → робот отвечает → снова слушаем.
// Ученик может перебить робота, а если микрофона нет — писать текстом.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Emotion } from '@/components/tv/states'
import type { Topic } from '@/data/topics'
import { THEORY } from '@/data/theory'
import { useAuth } from '@/lib/auth'
import { useLang, type Dict, type Lang } from '@/lib/i18n'
import { updateProgress } from '@/lib/progress'
import { canListen, listenOnce, speak, stopSpeaking } from '@/lib/voice'

export type CallStatus = 'idle' | 'listening' | 'thinking' | 'speaking'
export interface Line { who: 'me' | 'ai'; text: string }

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]

/** Проверенные факты по теме — чтобы ИИ замечал ошибки ученика */
function factsOf(T: Topic) {
  const th = THEORY[T.id]
  return [
    ...(th ? [th.intro, ...th.sections, th.remember] : []),
    ...T.lesson.filter((s) => s.ok).map((s) => s.t),
    ...T.quiz.map((q) => `${q.q} — ${q.options[q.answer]}`),
  ].slice(0, 24)
}

/* ===== Демо-собеседник (без ключа API) ===== */
const RE = {
  hello: /^(привет|здравствуй|хай|сәлем|салем|hello|hi|hey)(?=$|[\s,.!?])/iu, // \b не работает с кириллицей
  dunno: /(не знаю|незнаю|помоги|подскаж|білмеймін|көмектес|don'?t know|help|hint)/i,
  thanks: /(спасибо|рахмет|thank)/i,
}

function demoReply(T: Topic, v: Dict['voice'], text: string, covered: Set<number>, turn: number): { text: string; emotion: Emotion; learned: number[] } {
  const low = text.toLowerCase()
  const nextQ = () => {
    // Спрашиваем про ещё не объяснённую подтему
    const left = T.gaps.map((_, i) => i).filter((i) => !covered.has(i))
    return left.length ? T.questions[left[turn % left.length] % T.questions.length] : T.questions[turn % T.questions.length]
  }
  if (RE.thanks.test(low)) return { text: v.thanks, emotion: 'love', learned: [] }
  if (RE.dunno.test(low)) return { text: v.dunno.replace('{h}', T.hint), emotion: 'wink', learned: [] }
  if (RE.hello.test(low) && low.length < 25) return { text: v.hello, emotion: 'understood', learned: [] }
  if (low.trim().length < 12) return { text: pick(v.short), emotion: 'confused', learned: [] }

  const learned = T.keys.map((ks, i) => (!covered.has(i) && ks.some((k) => low.includes(k)) ? i : -1)).filter((i) => i >= 0)
  if (learned.length && covered.size + learned.length >= T.gaps.length) return { text: v.done, emotion: 'proud', learned }
  if (learned.length) return { text: `${pick(v.praise)} ${nextQ()}`, emotion: pick(['understood', 'proud', 'love'] as const), learned }
  return { text: nextQ(), emotion: pick(['thinking', 'listening', 'surprised'] as const), learned: [] }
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
  const r = useRef({ active: false, lines: [] as Line[], covered: new Set<number>(), turn: 0, silent: 0, lang: lang as Lang, cancelListen: () => {}, ai: false, denied: false })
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

  const say = useCallback((raw: string, emo: Emotion) => {
    const text = raw.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s{2,}/g, ' ').trim() // эмодзи не читаем вслух и не показываем
    push({ who: 'ai', text })
    setEmotion(emo)
    setSpoken(0)
    speak(text, r.current.lang, {
      onStart: () => setStatus('speaking'),
      onWord: (i) => setSpoken(i),
      onEnd: () => {
        setSpoken(text.length)
        if (r.current.active) listen()
        else setStatus('idle')
      },
    })
  }, [listen])

  const answer = useCallback(async (text: string) => {
    const clean = text.trim()
    if (!clean || !r.current.active) return
    r.current.cancelListen()
    stopSpeaking()
    push({ who: 'me', text: clean })
    setStatus('thinking')
    setEmotion('thinking')
    const turn = r.current.turn++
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
    // Демо всё равно ведёт «карту пробелов», чтобы прогресс был виден в обоих режимах
    const d = demoReply(T, t.voice, clean, r.current.covered, turn)
    if (d.learned.length) {
      r.current.covered = new Set([...r.current.covered, ...d.learned])
      setCovered(r.current.covered)
    }
    if (!reply) {
      await new Promise((ok) => setTimeout(ok, 500 + Math.random() * 400)) // «думает»
      reply = d
    }
    if (r.current.active) say(reply.text, reply.emotion)
  }, [T, t, say, user?.id])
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
    stopSpeaking()
    listen()
  }, [status, listen])

  const sendText = useCallback((text: string) => {
    r.current.active = true
    void answer(text)
  }, [answer])

  // Уходим со страницы — замолкаем
  useEffect(() => () => { r.current.active = false; r.current.cancelListen(); stopSpeaking() }, [])

  return { status, emotion, lines, interim, spoken, aiMode, error, covered, start, stop, mic, sendText, canListen }
}
