import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import anime from 'animejs'
import { ArrowRight, Check, Mic, SendHorizontal, Volume2, X } from 'lucide-react'
import type { Emotion } from '@/components/tv/states'
import { getTopic, type TopicKey } from '@/data/topics'
import type { Mode, Msg } from '@/hooks/useReTeach'
import { SPEECH_LANG, useLang } from '@/lib/i18n'
import { prefersReducedMotion } from '@/lib/motion'
import { cn } from '@/lib/utils'

// Типы Web Speech API (в стандартных типах TS их нет)
type SR = { lang: string; start(): void; onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void; onend: () => void; onerror: () => void }
const SpeechRecognition: (new () => SR) | undefined =
  (window as unknown as { SpeechRecognition?: new () => SR }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

/** Озвучить реплику бота (темы пока на русском, поэтому голос русский) */
function speak(text: string) {
  if (!canSpeak) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/\p{Extended_Pictographic}/gu, ''))
  u.lang = 'ru-RU'
  speechSynthesis.speak(u)
}

interface Props {
  topic: TopicKey
  mode: Mode
  messages: Msg[]
  busy: boolean
  onSend: (text: string) => void
  onPick: (msgId: number, index: number) => void
  onAnswer: (msgId: number, option: number) => void
  onNext: (m: Mode) => void
  onEmotion: (e: Emotion) => void
  canListen: boolean // показывать «слушаю» при наборе (только в режиме «Научи меня»)
}

// Чат: сообщения, варианты ответов, поле ввода, микрофон
export function Chat({ topic, mode, messages, busy, onSend, onPick, onAnswer, onNext, onEmotion, canListen }: Props) {
  const { t, lang } = useLang()
  const T = getTopic(topic)
  const [text, setText] = useState('')
  const [micHint, setMicHint] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Новое сообщение — прокручиваем вниз
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [messages])

  // Ушли со страницы — замолкаем
  useEffect(() => () => { if (canSpeak) speechSynthesis.cancel() }, [])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const v = text.trim()
    if (!v) {
      // Пустое поле — поле «трясёт головой»
      if (!prefersReducedMotion()) anime({ targets: inputRef.current, translateX: [0, -8, 8, -4, 4, 0], duration: 400, easing: 'linear' })
      return
    }
    setText('')
    onSend(v)
  }

  // Голосовой ввод: распознанный текст попадает в поле ввода
  function listen() {
    if (!SpeechRecognition) { setMicHint(true); return }
    const r = new SpeechRecognition()
    r.lang = SPEECH_LANG[lang]
    r.onresult = (ev) => setText(ev.results[0][0].transcript)
    r.onend = r.onerror = () => onEmotion('neutral')
    onEmotion('listening')
    r.start()
  }

  const nextLabel = (m: Mode) => (m === 'catch' ? t.demo.catch : t.demo.quiz)
  const lastId = messages[messages.length - 1]?.id

  return (
    <div className="glass flex h-[480px] flex-col rounded-3xl sm:h-[560px]">
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5" aria-live="polite">
        <AnimatePresence initial={false}>
          {messages.map((m) => {
            const q = m.quiz ? T.quiz[m.quiz.qi] : null
            const spoken = q ? `${q.q} ${q.options.join(', ')}` : m.text
            return (
              <motion.div
                key={m.id}
                layout="position"
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.35 }}
                className={cn(
                  'group relative max-w-[88%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed',
                  m.who === 'ai' ? 'rounded-tl-md bg-fg/[.06]' : 'ml-auto rounded-tr-md bg-phos font-medium text-white',
                  q && 'w-full bg-[#fff7d6]',
                )}
              >
                {m.lesson ? (
                  // Пересказ ИИ: каждое предложение — кнопка
                  T.lesson.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onPick(m.id, i)}
                      disabled={m.lesson!.done}
                      className={cn(
                        'sent mr-1 text-left disabled:cursor-default',
                        m.lesson!.marks[i] === 'found' && 'bg-[rgba(255,154,92,.25)] line-through',
                        m.lesson!.marks[i] === 'ok' && 'bg-[rgba(92,255,143,.15)]',
                      )}
                    >
                      {s.t}
                    </button>
                  ))
                ) : q && m.quiz ? (
                  // Вопрос бота: варианты ответа кнопками
                  <>
                    <p className="mb-1 font-pixel text-lg leading-none text-doubt">
                      {m.quiz.qi + 1} / {T.quiz.length}
                    </p>
                    <p className="mb-3 pr-6 font-semibold">{q.q}</p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {q.options.map((o, i) => {
                        const picked = m.quiz!.picked
                        const answered = picked !== undefined
                        const isRight = i === q.answer
                        return (
                          <button
                            key={i}
                            type="button"
                            disabled={answered || busy}
                            onClick={() => onAnswer(m.id, i)}
                            className={cn(
                              'flex items-center justify-between gap-2 rounded-xl border-2 bg-white px-3 py-2 text-left text-sm font-medium transition',
                              !answered && 'border-transparent hover:-translate-y-0.5 hover:border-fg/20 disabled:opacity-60',
                              answered && isRight && 'border-ok bg-[#e6f9ee]',
                              answered && picked === i && !isRight && 'border-pink bg-[#ffe9ef]',
                              answered && picked !== i && !isRight && 'border-transparent opacity-50',
                            )}
                          >
                            {o}
                            {answered && isRight && <Check className="size-4 shrink-0 text-ok" />}
                            {answered && picked === i && !isRight && <X className="size-4 shrink-0 text-pink" />}
                          </button>
                        )
                      })}
                    </div>
                  </>
                ) : (
                  <>
                    <span className={cn(m.who === 'ai' && canSpeak && 'pr-6')}>{m.text}</span>
                    {m.bonus && <span className="ml-1 font-pixel text-xl text-phos">{m.bonus}</span>}
                    {m.next && m.id === lastId && (
                      <button
                        type="button"
                        onClick={() => onNext(m.next!)}
                        className="mt-3 flex items-center gap-2 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-white transition hover:bg-fg/85"
                      >
                        {nextLabel(m.next)} <ArrowRight className="size-4" />
                      </button>
                    )}
                  </>
                )}

                {/* Озвучка реплики бота */}
                {m.who === 'ai' && canSpeak && !m.lesson && spoken && (
                  <button
                    type="button"
                    onClick={() => speak(spoken)}
                    title={t.demo.listen}
                    aria-label={t.demo.listen}
                    className="absolute top-2 right-2 rounded-lg p-1 text-fg/35 transition hover:bg-fg/10 hover:text-fg sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                  >
                    <Volume2 className="size-4" />
                  </button>
                )}
              </motion.div>
            )
          })}
          {micHint && (
            <motion.p key="mic" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-xs text-fg/50">
              Голосовой ввод работает в Chrome и Edge 🎙
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-fg/10 p-3">
        <button
          type="button"
          onClick={listen}
          title={t.demo.mic}
          aria-label={t.demo.mic}
          disabled={mode !== 'teach'}
          className="glass flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-fg/10 disabled:opacity-40"
        >
          <Mic className="size-[18px]" />
        </button>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => { setText(e.target.value); if (canListen) onEmotion('listening') }}
          autoComplete="off"
          aria-label={t.demo.placeholder}
          placeholder={mode === 'teach' ? t.demo.placeholder : mode === 'quiz' ? t.demo.quizPlaceholder : '👆'}
          className="min-w-0 flex-1 rounded-xl bg-fg/5 px-4 outline-none focus:ring-2 focus:ring-phos/50"
        />
        <button
          disabled={busy}
          aria-label={t.demo.send}
          className="shine flex items-center rounded-xl bg-phos px-4 font-semibold text-white disabled:opacity-60 sm:px-5"
        >
          <SendHorizontal className="size-5" />
        </button>
      </form>
    </div>
  )
}
