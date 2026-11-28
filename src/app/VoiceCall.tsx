// Экран «Живой разговор»: полноэкранный «видеозвонок» с роботом.
// Большой говорящий телевизор, живые субтитры, микрофон, ввод текстом и кнопка завершения.

import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Check, Keyboard, Hand, Mic, PhoneOff, Send, Sparkles, X } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import type { Topic } from '@/data/topics'
import { useVoiceChat, type CallStatus } from '@/hooks/useVoiceChat'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Индикатор «эквалайзер» в статусе */
function Bars({ status }: { status: CallStatus }) {
  const on = status === 'listening' || status === 'speaking'
  return (
    <span className="flex h-3.5 items-end gap-0.5" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn('w-0.5 rounded-full bg-current', on ? 'voice-bar' : 'h-1 opacity-50')}
          style={{ animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </span>
  )
}

export function VoiceCall({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const { t } = useLang()
  const v = t.voice
  const call = useVoiceChat(topic)
  const [started, setStarted] = useState(false)
  const [typing, setTyping] = useState(!call.canListen)
  const [draft, setDraft] = useState('')
  const [sec, setSec] = useState(0)
  const capRef = useRef<HTMLDivElement>(null)

  // Таймер звонка
  useEffect(() => {
    if (!started) return
    const id = setInterval(() => setSec((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [started])

  // Esc — завершить; прокрутка страницы под оверлеем отключена
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Субтитры всегда прокручены к последней реплике
  useEffect(() => { capRef.current?.scrollTo({ top: capRef.current.scrollHeight, behavior: 'smooth' }) }, [call.lines, call.interim])

  const close = () => { call.stop(); onClose() }
  const begin = () => { setStarted(true); call.start() }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.trim()) return
    if (!started) setStarted(true)
    call.sendText(draft)
    setDraft('')
  }

  const lastAi = call.lines.map((l, i) => [l, i] as const).filter(([l]) => l.who === 'ai').pop()?.[1] ?? -1
  // Слово, которое робот произносит сейчас, тоже подсвечиваем
  const cut = (text: string) => {
    if (call.status !== 'speaking') return text.length
    const sp = text.indexOf(' ', call.spoken + 1)
    return sp < 0 ? text.length : sp
  }
  const mm = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={v.title}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-[#0b100d] text-white"
    >
      {/* Фоновое свечение в цвет экрана робота */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_35%,rgba(14,154,87,.28),transparent_70%)]" />

      {/* Шапка */}
      <header className="relative flex items-center gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <span className="flex size-10 items-center justify-center rounded-2xl bg-white/10 text-xl" aria-hidden>{topic.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display font-bold">{topic.name}</p>
          <p className="flex items-center gap-2 text-xs text-white/50">
            <span className="font-pixel text-base text-mint">{mm}</span>
            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold', call.aiMode === 'claude' ? 'bg-mint/15 text-mint' : 'bg-white/10 text-white/60')}>
              <Sparkles className="size-3" /> {call.aiMode === 'claude' ? v.ai : v.demo}
            </span>
          </p>
        </div>
        <button onClick={close} className="flex size-10 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20" aria-label={v.end}>
          <X className="size-5" />
        </button>
      </header>

      {/* Центр: робот + субтитры */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center gap-3 px-4 lg:flex-row lg:items-stretch lg:justify-center lg:gap-10 lg:px-10">
        <div className="flex shrink-0 flex-col items-center justify-center lg:w-[46%] lg:max-w-xl">
          <div className={cn('w-52 transition-transform duration-300 sm:w-72 lg:w-full', call.status === 'speaking' && 'scale-[1.02]')}>
            <TvAvatar state={call.emotion} talking={call.status === 'speaking'} hearing={call.status === 'listening'} />
          </div>
          <div
            className={cn('mt-1 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold',
              call.status === 'listening' ? 'bg-mint text-fg' : call.status === 'speaking' ? 'bg-white text-fg' : 'bg-white/10 text-white/70')}
            aria-live="polite"
          >
            <Bars status={call.status} /> {started ? v.status[call.status] : v.title}
          </div>
          {/* Что робот уже понял */}
          <div className="mt-3 hidden max-w-md flex-wrap justify-center gap-1.5 sm:flex">
            {topic.gaps.map((g, i) => (
              <span key={g} className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition', call.covered.has(i) ? 'bg-mint/20 text-mint' : 'bg-white/5 text-white/35')}>
                {call.covered.has(i) && <Check className="size-3" />} {g}
              </span>
            ))}
          </div>
        </div>

        {/* Субтитры */}
        <div ref={capRef} className="w-full max-w-2xl min-h-0 flex-1 space-y-3 overflow-y-auto pb-4 lg:my-6 lg:max-w-lg lg:self-center lg:max-h-[70vh]">
          {!started && (
            <div className="flex h-full flex-col items-center justify-center gap-4 py-6 text-center">
              <p className="max-w-sm text-white/60">{v.btnSub}</p>
              <button onClick={begin} className="inline-flex items-center gap-2 rounded-full bg-mint px-7 py-3.5 font-bold text-fg shadow-[0_0_40px_-6px_rgba(124,255,178,.7)] transition hover:scale-105">
                <Mic className="size-5" /> {v.start}
              </button>
              <p className="max-w-sm text-xs text-white/40">{call.canListen ? v.hint : v.noMic}</p>
            </div>
          )}
          {call.lines.map((l, i) => {
            const n = i === lastAi ? cut(l.text) : l.text.length
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn('max-w-[90%] rounded-3xl px-4 py-3 leading-relaxed', l.who === 'ai' ? 'bg-white/[.07] text-lg sm:text-xl' : 'ml-auto bg-mint text-fg')}
              >
                <span className={cn('mb-0.5 block text-[11px] font-bold tracking-wide uppercase', l.who === 'ai' ? 'text-mint/80' : 'text-fg/50')}>{l.who === 'ai' ? v.bot : v.you}</span>
                {l.who === 'ai' ? (<><span>{l.text.slice(0, n)}</span><span className="text-white/35">{l.text.slice(n)}</span></>) : l.text}
              </motion.div>
            )
          })}
          {call.interim && (
            <div className="ml-auto max-w-[90%] rounded-3xl border border-dashed border-mint/50 px-4 py-3 text-mint/90 italic">{call.interim}…</div>
          )}
          {call.status === 'thinking' && (
            <div className="flex gap-1.5 px-4 py-2" aria-hidden>
              {[0, 1, 2].map((i) => <span key={i} className="size-2 rounded-full bg-white/50" style={{ animation: `dots 1s ${i * 0.2}s infinite` }} />)}
            </div>
          )}
          {call.error && <p className="rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-200">{call.error}</p>}
        </div>
      </div>

      {/* Панель управления */}
      <footer className="relative flex flex-col items-center gap-3 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6">
        {typing && (
          <form onSubmit={submit} className="flex w-full max-w-xl items-center gap-2 rounded-full bg-white/10 p-1.5 pl-5">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={v.type}
              aria-label={v.type}
              className="min-w-0 flex-1 bg-transparent text-white placeholder:text-white/40 focus:outline-none"
            />
            <button type="submit" className="flex size-10 items-center justify-center rounded-full bg-mint text-fg disabled:opacity-40" disabled={!draft.trim()} aria-label={v.send}>
              <Send className="size-4" />
            </button>
          </form>
        )}
        <div className="flex items-center gap-4">
          <button
            onClick={() => setTyping((x) => !x)}
            className={cn('flex size-12 items-center justify-center rounded-full transition', typing ? 'bg-white text-fg' : 'bg-white/10 hover:bg-white/20')}
            aria-label={v.type}
            aria-pressed={typing}
          >
            <Keyboard className="size-5" />
          </button>
          {call.canListen && (
            <button
              onClick={() => { if (!started) begin(); else call.mic() }}
              className={cn('relative flex size-16 items-center justify-center rounded-full transition sm:size-[72px]',
                call.status === 'listening' ? 'bg-mint text-fg' : 'bg-white text-fg hover:scale-105')}
              aria-label={call.status === 'speaking' ? v.interrupt : v.mic}
              title={call.status === 'speaking' ? v.interrupt : v.mic}
            >
              {call.status === 'listening' && <span className="absolute inset-0 animate-ping rounded-full bg-mint/40 motion-reduce:hidden" />}
              {call.status === 'listening' ? <Mic className="relative size-7" /> : call.status === 'speaking' ? <Hand className="size-7" /> : <Mic className="size-7" />}
            </button>
          )}
          <button onClick={close} className="flex size-12 items-center justify-center rounded-full bg-[#e5484d] transition hover:bg-[#d13d42]" aria-label={v.end} title={v.end}>
            <PhoneOff className="size-5" />
          </button>
        </div>
      </footer>
    </motion.div>
  )
}
