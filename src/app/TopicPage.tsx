import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { VoiceCall } from './VoiceCall'
import { VideoLesson } from './VideoLesson'
import anime from 'animejs'
import { ArrowLeft, ArrowRight, BookOpen, Bot, Check, ChevronRight, Gamepad2, Lightbulb, Mic } from 'lucide-react'
import { Chat } from '@/components/Chat'
import { GapMap } from '@/components/GapMap'
import { Stars } from '@/components/Catalog'
import { TvAvatar } from '@/components/TvAvatar'
import { Ring } from './AppShell'
import { GameCards } from './Games'
import { THEORY } from '@/data/theory'
import { TOPICS, TOPIC_LIST, type Topic } from '@/data/topics'
import { MODES, useReTeach, type Mode } from '@/hooks/useReTeach'
import { useAuth } from '@/lib/auth'
import { confetti } from '@/lib/confetti'
import { useLang } from '@/lib/i18n'
import { prefersReducedMotion } from '@/lib/motion'
import { markTopic, setLast, stars, stepsDone, useProgress, type TopicProgress } from '@/lib/progress'
import { cn } from '@/lib/utils'

type Tab = 'theory' | 'practice' | 'games'
const TABS: Tab[] = ['theory', 'practice', 'games']
const TAB_ICONS = [BookOpen, Bot, Gamepad2]

/* ===== Теория: слайды по подтемам → пример → «запомни» ===== */

function TheoryReader({ topic, tp, onDone }: { topic: Topic; tp?: TopicProgress; onDone: () => void }) {
  const { t } = useLang()
  const th = THEORY[topic.id]
  const [i, setI] = useState(0)
  // Слайды: подтемы + итоговый слайд с примером и правилом
  const total = topic.gaps.length + 1
  const last = i === total - 1

  return (
    <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* Оглавление */}
      <nav className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible" aria-label={t.app.tabs[0]}>
        {[...topic.gaps, `${t.app.example} · ${t.app.remember}`].map((g, k) => (
          <button
            key={k}
            onClick={() => setI(k)}
            className={cn('flex shrink-0 items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition',
              k === i ? 'bg-fg text-white' : 'bg-white text-fg/65 ring-1 ring-fg/[.06] hover:text-fg')}
          >
            <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs', k === i ? 'bg-mint text-fg' : k < i || tp?.read ? 'bg-[#dff7ea] text-phos' : 'bg-soft')}>
              {k < i || (tp?.read && k !== i) ? <Check className="size-3.5" /> : k + 1}
            </span>
            <span className="max-w-[180px] truncate lg:max-w-none lg:whitespace-normal">{g}</span>
          </button>
        ))}
      </nav>

      <div className="min-w-0">
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-fg/10">
          <motion.div className="h-full rounded-full bg-phos" animate={{ width: `${((i + 1) / total) * 100}%` }} />
        </div>
        <AnimatePresence mode="wait">
          <motion.article
            key={i}
            initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}
            className="rounded-[2rem] bg-white p-6 ring-1 ring-fg/[.06] sm:p-8"
          >
            {i === 0 && <p className="mb-5 rounded-2xl bg-[#f3fbf6] p-4 text-fg/75">✨ {th.intro}</p>}
            {!last ? (
              <>
                <p className="text-xs font-bold tracking-wide text-phos uppercase">{i + 1} / {topic.gaps.length}</p>
                <h2 className="mt-1 font-display text-2xl font-extrabold">{topic.gaps[i]}</h2>
                <p className="mt-4 text-lg leading-relaxed text-fg/80">{th.sections[i]}</p>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl font-extrabold">{t.app.example}</h2>
                <p className="mt-4 rounded-2xl bg-[#eef3ff] p-5 text-lg leading-relaxed text-fg/85">🧩 {th.example}</p>
                <div className="mt-5 flex gap-3 rounded-2xl bg-[linear-gradient(150deg,#fff7df,#ffe9b0)] p-5">
                  <Lightbulb className="size-6 shrink-0 text-[#c47f00]" />
                  <div>
                    <p className="font-bold">{t.app.remember}</p>
                    <p className="mt-1 text-fg/80">{th.remember}</p>
                  </div>
                </div>
              </>
            )}
          </motion.article>
        </AnimatePresence>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button onClick={() => setI(i - 1)} disabled={i === 0} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 font-semibold text-fg/70 ring-1 ring-fg/[.06] hover:text-fg disabled:opacity-40">
            <ArrowLeft className="size-4" /> {t.app.prevSec}
          </button>
          {last ? (
            <button onClick={onDone} className="inline-flex items-center gap-2 rounded-full bg-phos px-6 py-3 font-semibold text-white shadow-[0_12px_30px_-12px_rgba(14,154,87,.7)] hover:-translate-y-0.5">
              {t.app.readDone} {!tp?.read && <span className="rounded-full bg-white/20 px-2 text-xs">+10 XP</span>} <ArrowRight className="size-4" />
            </button>
          ) : (
            <button onClick={() => setI(i + 1)} className="inline-flex items-center gap-2 rounded-full bg-fg px-6 py-3 font-semibold text-white hover:bg-fg/85">
              {t.app.nextSec} <ArrowRight className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/* ===== Практика с роботом: выбор режима + ТВ, чат, карта пробелов ===== */

const MODE_EMOJI: Record<Mode, string> = { teach: '🎓', catch: '🔍', quiz: '❓' }

function RobotPractice({ topic, tp }: { topic: Topic; tp?: TopicProgress }) {
  const { t } = useLang()
  const app = useReTeach(topic.id)
  const tvRef = useRef<HTMLDivElement>(null)
  const scoreRef = useRef<HTMLSpanElement>(null)
  const shown = useRef(0)
  const [calling, setCalling] = useState(false) // открыт ли «Живой разговор»
  const isDone: Record<Mode, boolean> = { teach: !!tp?.teach, catch: !!tp?.catch, quiz: (tp?.quiz ?? 0) > 0 }

  // Счёт «докручивается», ТВ подпрыгивает
  useEffect(() => {
    const el = scoreRef.current
    if (!el || shown.current === app.score) return
    if (prefersReducedMotion()) { el.textContent = String(app.score); shown.current = app.score; return }
    const obj = { v: shown.current }
    anime({ targets: obj, v: app.score, round: 1, duration: 600, easing: 'easeOutExpo', update: () => { el.textContent = String(obj.v) } })
    anime({ targets: tvRef.current, scale: [1, 1.05, 1], duration: 500, easing: 'easeOutElastic(1,.5)' })
    shown.current = app.score
  }, [app.score])
  useEffect(() => { if (app.celebrate) confetti(tvRef.current) }, [app.celebrate])

  return (
    <div>
      {/* Живой голосовой разговор с роботом */}
      <button
        onClick={() => setCalling(true)}
        className="group relative mb-5 flex w-full items-center gap-4 overflow-hidden rounded-3xl bg-[#0b100d] p-4 text-left text-white transition hover:-translate-y-0.5 sm:p-5"
      >
        <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_120%_at_10%_50%,rgba(14,154,87,.45),transparent_70%)]" />
        <span className="relative w-16 shrink-0 sm:w-20"><TvAvatar state="love" track={false} /></span>
        <span className="relative min-w-0 flex-1">
          <span className="block font-display text-lg font-extrabold">{t.voice.btn}</span>
          <span className="block text-sm text-white/60">{t.voice.btnSub}</span>
        </span>
        <span className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-mint text-fg transition group-hover:scale-110">
          <span className="absolute inset-0 animate-ping rounded-full bg-mint/40 motion-reduce:hidden" />
          <Mic className="relative size-5" />
        </span>
      </button>
      <AnimatePresence>{calling && <VoiceCall topic={topic} onClose={() => setCalling(false)} />}</AnimatePresence>

      <p className="mb-3 font-semibold text-fg/60">{t.app.chooseMode}</p>
      <div className="mb-5 grid gap-2 sm:grid-cols-3 sm:gap-3" role="tablist">
        {MODES.map((m, k) => {
          const [title, desc] = t.app.modes[k]
          const active = app.mode === m
          return (
            <button
              key={m}
              role="tab"
              aria-selected={active}
              onClick={() => !active && app.setMode(m)}
              className={cn('relative flex items-center gap-3 rounded-3xl p-3 text-left transition sm:items-start sm:p-4',
                active ? 'bg-fg text-white shadow-[0_16px_40px_-20px_rgba(19,24,21,.6)]' : 'bg-white ring-1 ring-fg/[.06] hover:-translate-y-0.5')}
            >
              <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-2xl text-xl', active ? 'bg-white/10' : 'bg-soft')} aria-hidden>{MODE_EMOJI[m]}</span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold opacity-50">{k + 1} {t.demo.step}</span>
                <span className="block font-bold">{title}</span>
                <span className={cn('mt-0.5 hidden text-xs leading-snug sm:block', active ? 'text-white/60' : 'text-fg/50')}>{desc}</span>
              </span>
              {isDone[m] && <span className="absolute top-3 right-3 flex size-6 items-center justify-center rounded-full bg-mint text-fg"><Check className="size-3.5" /></span>}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_220px]">
        <div className="flex flex-row items-center gap-4 rounded-3xl bg-white p-4 ring-1 ring-fg/[.06] lg:flex-col lg:self-start lg:p-5">
          <div ref={tvRef} className="w-28 shrink-0 sm:w-36 lg:w-full">
            <TvAvatar state={app.emotion} />
          </div>
          <div className="flex items-center gap-3 lg:mt-2">
            <span className="font-pixel text-2xl text-fg/50">SCORE</span>
            <span ref={scoreRef} className="font-pixel text-4xl text-phos" aria-live="polite">0</span>
          </div>
        </div>
        <Chat
          topic={topic.id}
          mode={app.mode}
          messages={app.messages}
          busy={app.busy}
          onSend={app.send}
          onPick={app.pickSentence}
          onAnswer={app.answerQuiz}
          onNext={app.setMode}
          onEmotion={app.setEmotion}
          canListen={app.mode === 'teach' && !app.busy}
        />
        <div className="lg:col-span-2 xl:col-span-1">
          <GapMap names={topic.gaps} gaps={app.gaps} />
        </div>
      </div>
    </div>
  )
}

/* ===== Страница темы ===== */

export default function TopicPage() {
  const { t } = useLang()
  const { id = '' } = useParams()
  const { user } = useAuth()
  const p = useProgress(user?.id)
  const [params, setParams] = useSearchParams()
  const topic = TOPICS[id]
  const tp = p.topics[id]
  const tab: Tab = (TABS as string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : tp?.read ? 'practice' : 'theory'

  // Запоминаем тему для «Продолжить»
  useEffect(() => { if (topic) setLast(user?.id, topic.id) }, [user?.id, topic])
  useEffect(() => { window.scrollTo({ top: 0 }) }, [id])

  if (!topic) return <Navigate to="/app/courses" replace />

  const go = (x: Tab) => setParams({ tab: x }, { replace: true })
  const idx = TOPIC_LIST.indexOf(topic)
  const next = TOPIC_LIST[idx + 1]?.subject === topic.subject ? TOPIC_LIST[idx + 1] : undefined
  const prev = TOPIC_LIST[idx - 1]?.subject === topic.subject ? TOPIC_LIST[idx - 1] : undefined
  const n = stepsDone(tp)
  const subj = topic.subject === 'math' ? t.cat.math : t.cat.bio

  const readDone = () => {
    if (!tp?.read) markTopic(user?.id, topic.id, { read: true }, 10)
    go('practice')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div>
      {/* Хлебные крошки */}
      <nav className="mb-4 flex flex-wrap items-center gap-1 text-sm text-fg/50" aria-label="breadcrumb">
        <Link to="/app/courses" className="hover:text-fg">{t.app.courses}</Link>
        <ChevronRight className="size-4" />
        <Link to={`/app/courses?subject=${topic.subject}&grade=${topic.grade}`} className="hover:text-fg">{subj} · {topic.grade} {t.app.grade}</Link>
        <ChevronRight className="size-4" />
        <span className="font-semibold text-fg">{topic.name}</span>
      </nav>

      {/* Шапка урока */}
      <header className="mb-5 flex flex-wrap items-center gap-4 rounded-[2rem] bg-white p-5 ring-1 ring-fg/[.06] sm:p-6">
        <span className={cn('flex size-16 shrink-0 items-center justify-center rounded-2xl text-4xl', topic.subject === 'math' ? 'bg-[#eef3ff]' : 'bg-[#eaf8ef]')} aria-hidden>{topic.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-fg/45">{subj} · {topic.grade} {t.app.grade}</p>
          <h1 className="font-display text-2xl leading-tight font-extrabold sm:text-3xl">{topic.name}</h1>
          <div className="mt-1"><Stars n={stars(tp)} /></div>
        </div>
        <Ring value={n / 4} size={64} stroke={6}>{n}/4</Ring>
      </header>

      {/* Вкладки урока */}
      <div className="mb-6 grid grid-cols-3 rounded-2xl bg-white p-1 ring-1 ring-fg/[.06] sm:inline-grid" role="tablist">
        {TABS.map((x, k) => {
          const Icon = TAB_ICONS[k]
          return (
            <button key={x} role="tab" aria-selected={tab === x} onClick={() => go(x)} className={cn('relative flex items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-xs font-semibold transition-colors sm:px-5 sm:text-sm', tab === x ? 'text-white' : 'text-fg/60 hover:text-fg')}>
              {tab === x && <motion.span layoutId="topic-tab" className="absolute inset-0 rounded-xl bg-fg" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <Icon className="relative z-10 size-4 shrink-0" />
              <span className="relative z-10">{t.app.tabs[k]}</span>
            </button>
          )
        })}
      </div>

      {tab === 'theory' && (
        <>
          {/* Видеоурок: Ретик озвучивает теорию по слайдам */}
          <VideoLesson key={`v-${topic.id}`} topic={topic} onTest={() => { go('practice'); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
          <TheoryReader key={topic.id} topic={topic} tp={tp} onDone={readDone} />
        </>
      )}
      {tab === 'practice' && <RobotPractice key={topic.id} topic={topic} tp={tp} />}
      {tab === 'games' && <GameCards p={p} topic={topic.id} />}

      {/* Соседние темы */}
      <div className="mt-10 grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link to={`/app/topic/${prev.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-fg/[.06] hover:-translate-y-0.5">
            <ArrowLeft className="size-5 text-fg/40" />
            <span className="min-w-0"><span className="block text-xs text-fg/45">{t.app.prevSec}</span><span className="block truncate font-semibold">{prev.emoji} {prev.name}</span></span>
          </Link>
        ) : <span />}
        {next && (
          <Link to={`/app/topic/${next.id}`} className="flex items-center justify-end gap-3 rounded-2xl bg-white p-4 text-right ring-1 ring-fg/[.06] hover:-translate-y-0.5">
            <span className="min-w-0"><span className="block text-xs text-fg/45">{t.app.next}</span><span className="block truncate font-semibold">{next.emoji} {next.name}</span></span>
            <ArrowRight className="size-5 text-fg/40" />
          </Link>
        )}
      </div>
    </div>
  )
}
