import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Link } from 'react-router'
import { MousePointerClick } from 'lucide-react'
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

// Первый экран: по центру крупный заголовок капсом, три коротких факта, две кнопки-«таблетки»,
// ниже — большая цветная панель с персонажем, который следит за курсором.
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
    <section id="top" className="relative px-4 pt-28 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-5xl text-center">
        <motion.p custom={0} variants={up} initial="hidden" animate="show" className="mb-5 text-sm font-medium text-fg/60">
          {t.land.eyebrow}
        </motion.p>
        <motion.h1 custom={1} variants={up} initial="hidden" animate="show" className="font-display text-[2.3rem] leading-[1.05] font-black tracking-tight uppercase sm:text-6xl lg:text-7xl">
          {t.land.title[0]}
          <br />
          <span className="text-phos">{t.land.title[1]}</span>
        </motion.h1>

        <motion.ul custom={2} variants={up} initial="hidden" animate="show" className="mx-auto mt-8 grid max-w-3xl gap-3 text-sm text-fg/65 sm:grid-cols-3 sm:gap-8">
          {t.land.facts.map((f) => <li key={f}>{f}</li>)}
        </motion.ul>

        <motion.div custom={3} variants={up} initial="hidden" animate="show" className="mt-9 flex flex-wrap justify-center gap-3">
          <Link to={user ? '/app' : '/login?mode=register'} className="rounded-full bg-fg px-7 py-3.5 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-fg/85">
            {user ? t.auth.cabinet : t.land.try}
          </Link>
          <a href="#how" className="rounded-full border-2 border-fg px-7 py-3 font-semibold transition hover:bg-fg hover:text-white">
            {t.hero.how}
          </a>
        </motion.div>
      </div>

      {/* Цветная панель с персонажем */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="relative mx-auto mt-12 h-[52svh] max-w-7xl overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,#d9fbe8_0%,#e6f1ff_45%,#efe8ff_100%)] sm:mt-16 sm:h-[64svh] sm:rounded-[2.5rem]"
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
        <span className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs text-fg/55 md:flex">
          <MousePointerClick className="size-3.5" /> {t.hero.hint}
        </span>
      </motion.div>
    </section>
  )
}
