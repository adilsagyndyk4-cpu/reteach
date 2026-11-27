import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import anime from 'animejs'
import { Mic, SendHorizontal } from 'lucide-react'
import type { Emotion } from '@/components/tv/states'
import { TOPICS, type TopicKey } from '@/data/topics'
import type { Msg } from '@/hooks/useReTeach'
import { SPEECH_LANG, useLang } from '@/lib/i18n'
import { prefersReducedMotion } from '@/lib/motion'
import { cn } from '@/lib/utils'

// Типы Web Speech API (в стандартных типах TS их нет)
type SR = { lang: string; start(): void; onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void; onend: () => void; onerror: () => void }
const SpeechRecognition: (new () => SR) | undefined =
  (window as unknown as { SpeechRecognition?: new () => SR }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition

interface Props {
  topic: TopicKey
  messages: Msg[]
  busy: boolean
  onSend: (text: string) => void
  onPick: (msgId: number, index: number) => void
  onEmotion: (e: Emotion) => void
  canListen: boolean // показывать «слушаю» при наборе (только в режиме «Научи меня»)
}

// Чат: сообщения, поле ввода, кнопка микрофона
export function Chat({ topic, messages, busy, onSend, onPick, onEmotion, canListen }: Props) {
  const { t, lang } = useLang()
  const [text, setText] = useState('')
  const [micHint, setMicHint] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Новое сообщение — прокручиваем вниз
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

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

  return (
    <div className="glass flex h-[460px] flex-col rounded-3xl sm:h-[560px]">
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5" aria-live="polite">
        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <motion.div
              key={m.id}
              layout="position"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35 }}
              className={cn(
                'max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed',
                m.who === 'ai' ? 'rounded-tl-md bg-fg/[.06]' : 'ml-auto rounded-tr-md bg-phos font-medium text-white',
              )}
            >
              {m.lesson ? (
                // Пересказ ИИ: каждое предложение — кнопка
                TOPICS[topic].lesson.map((s, i) => (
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
              ) : (
                <>
                  {m.text}
                  {m.bonus && <span className="ml-1 font-pixel text-xl text-phos">{m.bonus}</span>}
                </>
              )}
            </motion.div>
          ))}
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
          className="glass flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-fg/10"
        >
          <Mic className="size-[18px]" />
        </button>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => { setText(e.target.value); if (canListen) onEmotion('listening') }}
          autoComplete="off"
          aria-label={t.demo.placeholder}
          placeholder={t.demo.placeholder}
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
