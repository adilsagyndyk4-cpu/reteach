import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Link } from 'react-router'
import { ArrowRight, Mic, MousePointerClick, Sparkles } from 'lucide-react'
import { EMOTIONS, type Emotion } from '@/components/tv/states'
import { Character } from '@/components/character/Character'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'

// Порядок, в котором ТВ сам перебирает эмоции
const CYCLE: Emotion[] = ['neutral', 'listening', 'thinking', 'confused', 'understood', 'surprised', 'proud', 'love', 'wink']

// Плашки-темы, которые парят вокруг персонажа: [текст, позиция, цвет фона]
const CHIPS: [string, string, string][] = [
  ['📐 Теорема Пифагора', 'left-[4%] top-[14%]', 'bg-white'],
  ['⚡ Закон Ома', 'right-[5%] top-[10%]', 'bg-[#fff3c4]'],
  ['🌿 Фотосинтез', 'left-[8%] bottom-[16%]', 'bg-[#dff7ea]'],
  ['🇬🇧 Present Perfect', 'right-[6%] bottom-[20%]', 'bg-[#ece6ff]'],
]

const up = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.1 + i * 0.08, duration: 0.7, ease: [0.16, 1, 0.3, 1] as const } }),
}

// Первый экран в «продающем» стиле: светящийся фон с сеткой, бейдж-таблетка с новинкой,
// крупный заголовок с курсивным акцентом, кнопки, строка доверия,
// ниже — панель с персонажем и карточкой живого разговора.
export function Hero() {
  const { t } = useLang()
  const { user } = useAuth()
  const [emotion, setEmotion] = useState<Emotion>('idle')
  const pausedUntil = useRef(0) // после клика по персонажу автоперебор ненадолго замирает

  useEffect(() => {
    let k = 0
    const id = setInterval(() => {
      if (Date.now() < pausedUntil.current) return
      setEmotion(CYCLE[k++ % CYCLE.length])
    }, 2200)
    return () => clearInterval(id)
  }, [])

  const nextEmotion = () => {
    pausedUntil.current = Date.now() + 5000
    setEmotion((e) => EMOTIONS[(EMOTIONS.indexOf(e) + 1) % EMOTIONS.length])
  }

  return (
    <section id="top" className="relative isolate px-4 pt-28 sm:px-6 sm:pt-36">
      <div className="glow-bg" aria-hidden />
      <div className="grid-fade pointer-events-none absolute inset-x-0 top-0 -z-10 h-[80svh]" aria-hidden />
      <div className="mx-auto max-w-5xl text-center">
        <motion.a
          href="#app"
          custom={0} variants={up} initial="hidden" animate="show"
          className="border-beam glass mb-7 inline-flex max-w-full items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-left text-xs font-medium sm:text-sm text-fg/75 transition hover:text-fg"
        >
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-fg px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white">
            <Sparkles className="size-3" /> ITFest 2026
          </span>
          {t.land.badge}
          <ArrowRight className="size-3.5 shrink-0" />
        </motion.a>
        <motion.h1 custom={1} variants={up} initial="hidden" animate="show" className="font-display text-[2.5rem] leading-[1.02] font-extrabold tracking-[-0.045em] sm:text-7xl lg:text-[5.5rem]">
          {t.land.title[0]}
          <br />
          <span className="serif-accent">{t.land.title[1]}</span>
        </motion.h1>
        <motion.p custom={2} variants={up} initial="hidden" animate="show" className="mx-auto mt-6 max-w-2xl text-base text-fg/60 sm:text-lg">
          {t.land.eyebrow}. {t.land.facts.join(' · ')}.
        </motion.p>

        <motion.div custom={3} variants={up} initial="hidden" animate="show" className="mt-9 flex flex-wrap justify-center gap-3">
          <Link to={user ? '/app' : '/intro'} className="shine group inline-flex items-center gap-2 rounded-full bg-fg px-7 py-3.5 font-semibold text-white shadow-[0_14px_40px_-14px_rgba(14,154,87,.7)] transition hover:-translate-y-0.5 hover:bg-fg/90">
            {user ? t.auth.cabinet : t.land.try}
            <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
          </Link>
          <a href="#how" className="glass rounded-full px-7 py-3.5 font-semibold transition hover:-translate-y-0.5">
            {t.hero.how}
          </a>
        </motion.div>

        {/* Строка доверия: что внутри продукта */}
        <motion.ul custom={4} variants={up} initial="hidden" animate="show" className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-fg/45">
          {t.land.trust.map((x, i) => (
            <li key={x} className="flex items-center gap-6">
              {i > 0 && <span className="hidden size-1 rounded-full bg-fg/25 sm:block" />}
              {x}
            </li>
          ))}
        </motion.ul>
      </div>

      {/* Цветная панель с персонажем */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="relative mx-auto mt-12 h-[52svh] max-w-7xl overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,#d9fbe8_0%,#e6f1ff_45%,#efe8ff_100%)] shadow-[0_40px_120px_-40px_rgba(14,154,87,.45)] ring-1 ring-fg/5 ring-offset-8 ring-offset-white/60 sm:mt-16 sm:h-[64svh] sm:rounded-[2.5rem]"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(500px_340px_at_50%_55%,rgba(255,255,255,.9),transparent_70%)]" />
        {CHIPS.map(([label, pos, bg], i) => (
          <motion.span
            key={label}
            className={`absolute z-10 hidden rounded-full px-4 py-2 text-sm font-semibold shadow-[0_10px_30px_-12px_rgba(19,24,21,.35)] md:block ${pos} ${bg}`}
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4 + i, repeat: Infinity, ease: 'easeInOut', delay: i * 0.4 }}
          >
            {label}
          </motion.span>
        ))}
        <div className="relative h-full">
          <Character emotion={emotion} onClick={nextEmotion} />
        </div>
        {/* Карточка «живой разговор»: ученик не понял — робот объясняет */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.1, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="glass absolute top-4 left-1/2 z-10 w-[min(92%,22rem)] -translate-x-1/2 rounded-2xl p-3 text-left text-sm md:top-auto md:right-6 md:bottom-16 md:left-auto md:translate-x-0"
        >
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-fg/50">
            <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-phos/60 motion-reduce:hidden" /><span className="relative inline-flex size-2 rounded-full bg-phos" /></span>
            <Mic className="size-3.5" /> LIVE
          </div>
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-fg px-3 py-1.5 text-white">{t.land.live[0]}</p>
          <p className="mt-1.5 w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-white px-3 py-1.5">{t.land.live[1]}</p>
        </motion.div>
        <span className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs text-fg/55 md:flex">
          <MousePointerClick className="size-3.5" /> {t.hero.hint}
        </span>
      </motion.div>
    </section>
  )
}
