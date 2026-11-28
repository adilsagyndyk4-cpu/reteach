import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronLeft, ChevronRight, Lightbulb, Maximize2, Minimize2, Pause, Play, RotateCcw, X } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import type { Emotion } from '@/components/tv/states'
import { THEORY } from '@/data/theory'
import type { Topic } from '@/data/topics'
import { useLang } from '@/lib/i18n'
import { prefetchSpeech, speak, stopSpeaking } from '@/lib/voice'
import { cn } from '@/lib/utils'

const TEXT = {
  ru: { title: 'Видеоурок', sub: 'Моушн-объяснение: Ретик рассказывает тему голосом', play: 'Смотреть', pause: 'Пауза', again: 'Ещё раз', topic: 'Тема', example: 'Разбор примера', remember: 'Запомни', test: 'Пройти тест', slide: 'Кадр', mistake: 'Найди ошибку', quiz: 'Проверь себя', outro: 'Твоя очередь!', grade: 'класс', fs: 'На весь экран', min: 'мин' },
  kz: { title: 'Бейнесабақ', sub: 'Моушн-түсіндірме: Ретик тақырыпты дауыспен айтады', play: 'Көру', pause: 'Кідірту', again: 'Қайта', topic: 'Тақырып', example: 'Мысалды талдау', remember: 'Есте сақта', test: 'Тест тапсыру', slide: 'Кадр', mistake: 'Қатені тап', quiz: 'Өзіңді тексер', outro: 'Сенің кезегің!', grade: 'сынып', fs: 'Толық экран', min: 'мин' },
  en: { title: 'Video lesson', sub: 'Motion explainer: Retik tells the topic out loud', play: 'Watch', pause: 'Pause', again: 'Again', topic: 'Topic', example: 'Worked example', remember: 'Remember', test: 'Take the test', slide: 'Frame', mistake: 'Spot the mistake', quiz: 'Check yourself', outro: 'Your turn!', grade: 'grade', fs: 'Full screen', min: 'min' },
}

/* ===== Сценарий урока ===== */

type Kind = 'title' | 'section' | 'mistake' | 'example' | 'quiz' | 'remember' | 'outro'
/** Часть кадра: что сказать и какой текст подсвечивать (offset — сколько символов речи идёт до текста) */
interface Part { say: string; text: string; offset: number; pause?: number }
interface Slide { kind: Kind; kicker: string; title: string; icon: string; parts: Part[]; n?: number; quiz?: { options: string[]; answer: number } }

/** Текст для озвучки: формулы читаем словами, чтобы синтезатор не спотыкался */
const spoken = (s: string) => s
  .replace(/×|·/g, ' умножить на ').replace(/ : /g, ' разделить на ').replace(/−/g, ' минус ')
  .replace(/≈/g, ' примерно ').replace(/→/g, ', ').replace(/≤/g, ' меньше или равно ').replace(/≥/g, ' больше или равно ')
  .replace(/√/g, ' корень из ').replace(/π/g, ' пи ').replace(/²/g, ' в квадрате ').replace(/✓/g, '')
  .replace(/\s+/g, ' ').trim()

const part = (lead: string, text: string, pause?: number): Part => {
  const l = lead ? `${lead}. ` : ''
  return { say: l + text, text, offset: l.length, pause }
}

function script(topic: Topic, T: (typeof TEXT)['ru']): Slide[] {
  const th = THEORY[topic.id]
  const wrong = topic.lesson.find((l) => !l.ok)
  const L = ['А', 'Б', 'В', 'Г']
  return [
    { kind: 'title', kicker: `${T.topic} · ${topic.grade} ${T.grade}`, title: topic.name, icon: topic.emoji, parts: [part(topic.name, th.intro)] },
    ...topic.gaps.map((g, k): Slide => ({ kind: 'section', kicker: `${k + 1} / ${topic.gaps.length}`, title: g, icon: topic.emoji, n: k + 1, parts: [part(g, th.sections[k])] })),
    ...(wrong ? [{ kind: 'mistake' as const, kicker: T.mistake, title: T.mistake, icon: '🔍', parts: [
      part('Внимание, я однажды сказал так', wrong.t, 1200),
      part('Это ошибка', wrong.why ?? ''),
    ] }] : []),
    { kind: 'example', kicker: T.example, title: T.example, icon: '🧩', parts: [part(T.example, th.example)] },
    ...topic.quiz.map((q, k): Slide => ({
      kind: 'quiz', kicker: `${T.quiz} · ${k + 1}/${topic.quiz.length}`, title: q.q, icon: '❓', quiz: { options: q.options, answer: q.answer },
      parts: [
        { say: `Вопрос. ${q.q} ${q.options.map((o, i) => `${L[i]}: ${o}`).join('. ')}. Подумай пару секунд.`, text: q.q, offset: 7, pause: 2200 },
        part(`Правильный ответ — ${q.options[q.answer]}`, q.explain),
      ],
    })),
    { kind: 'remember', kicker: T.remember, title: T.remember, icon: '💡', parts: [part(T.remember, th.remember)] },
    { kind: 'outro', kicker: T.outro, title: T.outro, icon: '🎓', parts: [part('', `Вот и вся тема «${topic.name}». А теперь стань учителем: объясни её мне своими словами. Я буду задавать вопросы!`)] },
  ]
}

/* ===== Мелкие моушн-элементы ===== */

/** Слова появляются по мере речи — кинетическая типографика */
function Kinetic({ text, upto, className }: { text: string; upto: number; className?: string }) {
  const words = useMemo(() => {
    let at = 0
    return text.split(' ').map((w) => { const s = at; at += w.length + 1; return { w, s } })
  }, [text])
  return (
    <p className={className} aria-label={text}>
      {words.map(({ w, s }, i) => {
        const on = s <= upto
        return (
          <motion.span
            key={i}
            aria-hidden
            className="mr-[.28em] inline-block"
            initial={false}
            animate={on ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0.18, y: 6, filter: 'blur(2px)' }}
            transition={{ duration: 0.28 }}
          >
            {w}
          </motion.span>
        )
      })}
    </p>
  )
}

// Формула из текста: самый длинный кусок вида «3 × 4 = 12» — его показываем крупно, по частям
const FORMULA = /[0-9a-zA-Zа-яё²√π().,%°]*[0-9xyab²√π][0-9a-zA-Zа-яё²√π().,%°]*(?:\s*[+\-−×·:=<>≤≥/≈→]\s*[0-9a-zA-Zа-яё²√π().,%°]+)+/gi
function findFormula(text: string) {
  const all = (text.match(FORMULA) ?? []).filter((m) => /\d/.test(m) && m.length <= 42)
  return all.sort((a, b) => b.length - a.length)[0]
}

// Картинки к биологии: корень слова → эмодзи
const ICONS: [string, string][] = [
  ['кислород', '🫧'], ['углекисл', '💨'], ['сердц', '❤️'], ['кров', '🩸'], ['лёгк', '🫁'], ['легк', '🫁'], ['мозг', '🧠'], ['нерв', '⚡'], ['нейрон', '⚡'],
  ['лист', '🍃'], ['корн', '🌱'], ['корен', '🌱'], ['цвет', '🌸'], ['плод', '🍎'], ['семя', '🌰'], ['семен', '🌰'], ['вод', '💧'], ['солн', '☀️'], ['свет', '💡'],
  ['клетк', '🔬'], ['микроскоп', '🔬'], ['бактер', '🦠'], ['микроб', '🦠'], ['вирус', '🦠'], ['гриб', '🍄'], ['рыб', '🐟'], ['птиц', '🐦'], ['перь', '🪶'], ['зуб', '🦷'],
  ['глаз', '👁️'], ['слух', '👂'], ['уши', '👂'], ['кост', '🦴'], ['скелет', '🦴'], ['мышц', '💪'], ['насеком', '🐞'], ['бабочк', '🦋'], ['пчел', '🐝'], ['пчёл', '🐝'], ['черв', '🪱'],
  ['дерев', '🌳'], ['лес', '🌲'], ['снег', '❄️'], ['зим', '❄️'], ['осен', '🍂'], ['весн', '🌷'], ['пищ', '🍽️'],
  ['витамин', '🍊'], ['почв', '🪨'], ['змея', '🐍'], ['змеи', '🐍'], ['ящериц', '🦎'], ['лягушк', '🐸'], ['земновод', '🐸'], ['звер', '🐻'], ['волк', '🐺'], ['молок', '🥛'], ['яйц', '🥚'],
  ['кож', '🖐️'], ['почк', '🫘'], ['желуд', '🫃'], ['кишечн', '🌀'], ['дыхан', '🌬️'], ['воздух', '🌬️'], ['облак', '☁️'], ['дожд', '🌧️'], ['ветер', '🍃'], ['моллюск', '🐚'],
  ['паук', '🕷️'], ['ракообраз', '🦞'], ['кит', '🐋'], ['дельфин', '🐬'], ['медвед', '🐻'], ['олень', '🦌'], ['олени', '🦌'], ['верблюд', '🐫'], ['трав', '🌾'], ['гормон', '⚗️'], ['иммун', '🛡️'],
]
function findIcons(text: string, fallback: string) {
  const low = text.toLowerCase()
  const out: string[] = []
  for (const [stem, ic] of ICONS) if (low.includes(stem) && !out.includes(ic)) out.push(ic)
  return out.length ? out.slice(0, 4) : [fallback]
}

/** Правая «иллюстрация» кадра: формула (математика) или летающие значки (биология) */
function Visual({ topic, text, n }: { topic: Topic; text: string; n?: number }) {
  const f = topic.subject === 'math' ? findFormula(text) : undefined
  if (f) {
    const tokens = f.split(/(\s*[+\-−×·:=<>≤≥/≈→]\s*)/).filter((x) => x.trim())
    return (
      <div className="flex min-h-[150px] flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-3xl bg-white/[.06] p-5 ring-1 ring-mint/20">
        {tokens.map((tk, i) => (
          <motion.span
            key={`${f}-${i}`}
            initial={{ opacity: 0, scale: 0.4, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.25 + i * 0.22, type: 'spring', stiffness: 260, damping: 16 }}
            className={cn('font-display text-3xl font-black sm:text-4xl', /^[+\-−×·:=<>≤≥/≈→]$/.test(tk.trim()) ? 'text-mint' : 'text-white')}
          >
            {tk.trim()}
          </motion.span>
        ))}
      </div>
    )
  }
  const icons = topic.subject === 'math' ? [topic.emoji] : findIcons(text, topic.emoji)
  return (
    <div className="relative flex min-h-[150px] items-center justify-center rounded-3xl bg-white/[.06] p-5 ring-1 ring-mint/20">
      {n && <span className="absolute top-3 left-4 font-pixel text-3xl text-mint/50">{String(n).padStart(2, '0')}</span>}
      <div className="flex flex-wrap items-center justify-center gap-4">
        {icons.map((ic, i) => (
          <motion.span
            key={`${ic}-${i}`}
            className="text-5xl sm:text-6xl"
            initial={{ opacity: 0, scale: 0, rotate: -30 }}
            animate={{ opacity: 1, scale: 1, rotate: 0, y: [0, -8, 0] }}
            transition={{ delay: 0.2 + i * 0.25, type: 'spring', stiffness: 220, damping: 12, y: { delay: 1 + i * 0.3, duration: 2.4, repeat: Infinity, ease: 'easeInOut' } }}
          >
            {ic}
          </motion.span>
        ))}
      </div>
    </div>
  )
}

/** Фон «экрана»: мягкие светящиеся пятна и сетка, медленно плывут */
function Backdrop({ kind }: { kind: Kind }) {
  const hue = kind === 'mistake' ? 'rgba(255,90,90,.18)' : kind === 'quiz' ? 'rgba(120,150,255,.18)' : kind === 'remember' ? 'rgba(255,200,80,.18)' : 'rgba(124,255,178,.16)'
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <motion.div className="absolute -top-1/3 -left-1/4 size-[70%] rounded-full blur-3xl" style={{ background: hue }} animate={{ x: [0, 60, 0], y: [0, 30, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div className="absolute -right-1/4 -bottom-1/3 size-[60%] rounded-full blur-3xl" style={{ background: 'rgba(14,154,87,.2)' }} animate={{ x: [0, -50, 0], y: [0, -30, 0] }} transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }} />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] bg-[size:36px_36px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,.02)_0_1px,transparent_1px_3px)]" />
    </div>
  )
}

/* ===== Плеер ===== */

export function VideoLesson({ topic, onTest }: { topic: Topic; onTest: () => void }) {
  const { lang } = useLang()
  const T = TEXT[lang]
  const slides = useMemo(() => script(topic, T), [topic, T])
  const [idx, setIdx] = useState(0)
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [talking, setTalking] = useState(false)
  const [char, setChar] = useState(0)
  const [finished, setFinished] = useState(false)
  const [fs, setFs] = useState(false)
  const run = useRef(0) // токен отмены: старая озвучка не должна листать кадры
  const box = useRef<HTMLElement>(null)
  const s = slides[idx]
  const p = s.parts[Math.min(stage, s.parts.length - 1)]

  // Примерная длина урока: ~14 символов речи в секунду + паузы
  const minutes = Math.max(1, Math.round(slides.reduce((a, x) => a + x.parts.reduce((b, y) => b + y.say.length / 14 + (y.pause ?? 700) / 1000, 0), 0) / 60))

  const stop = () => { run.current++; stopSpeaking(); setTalking(false) }

  const playPart = (i: number, st: number) => {
    const id = ++run.current
    stopSpeaking()
    setIdx(i); setStage(st); setChar(0); setPlaying(true); setFinished(false)
    const sl = slides[i]
    const pt = sl.parts[st]
    // Заранее готовим только ближайшие реплики — не тратим кредиты голоса на весь урок сразу
    const ahead = slides.slice(i, i + 2).flatMap((x) => x.parts).map((x) => spoken(x.say))
    prefetchSpeech(ahead, 'ru')
    speak(spoken(pt.say), 'ru', {
      onStart: () => { if (id === run.current) setTalking(true) },
      // Озвучка идёт по «прочитанному» тексту, поэтому позицию переводим пропорционально
      onWord: (c) => { if (id === run.current) setChar(Math.max(0, (c / Math.max(1, spoken(pt.say).length)) * pt.say.length - pt.offset)) },
      onEnd: () => {
        if (id !== run.current) return
        setTalking(false)
        setChar(pt.text.length)
        setTimeout(() => {
          if (id !== run.current) return
          if (st + 1 < sl.parts.length) playPart(i, st + 1)
          else if (i + 1 < slides.length) playPart(i + 1, 0)
          else { setPlaying(false); setFinished(true) }
        }, pt.pause ?? 700)
      },
    })
  }

  const toggle = () => {
    if (playing) { stop(); setPlaying(false) } else playPart(finished ? 0 : idx, finished ? 0 : stage)
  }
  const go = (i: number) => {
    if (i < 0 || i >= slides.length) return
    if (playing) playPart(i, 0)
    else { stop(); setIdx(i); setStage(0); setChar(0); setFinished(false) }
  }
  const toggleFs = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void box.current?.requestFullscreen?.().catch(() => {})
  }

  useEffect(() => {
    const on = () => setFs(document.fullscreenElement === box.current)
    document.addEventListener('fullscreenchange', on)
    return () => { document.removeEventListener('fullscreenchange', on); run.current++; stopSpeaking() }
  }, [])

  // Пока урок не запущен, текст виден целиком
  const upto = playing ? Math.min(char, p.text.length) : p.text.length
  const revealed = !playing || stage > 0 || finished // для «ошибки» и «вопроса»: второй этап
  const mood: Emotion = finished ? 'proud' : s.kind === 'mistake' ? (stage ? 'understood' : 'surprised') : s.kind === 'quiz' ? (stage ? 'proud' : 'thinking') : s.kind === 'remember' ? 'wink' : s.kind === 'outro' ? 'love' : 'neutral'

  let body: ReactNode
  if (s.kind === 'title') {
    body = (
      <div className="flex flex-col items-center text-center">
        <div className="relative grid size-32 place-items-center sm:size-40">
          <motion.div className="absolute inset-0 rounded-full border-2 border-dashed border-mint/40" animate={{ rotate: 360 }} transition={{ duration: 24, repeat: Infinity, ease: 'linear' }} />
          <motion.div className="absolute inset-4 rounded-full bg-mint/10" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 3, repeat: Infinity }} />
          <motion.span className="text-6xl sm:text-7xl" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 0.15 }}>{s.icon}</motion.span>
        </div>
        <motion.p className="mt-4 text-xs font-bold tracking-[.3em] text-mint uppercase" initial={{ opacity: 0, letterSpacing: '.8em' }} animate={{ opacity: 1, letterSpacing: '.3em' }} transition={{ duration: 0.8 }}>{s.kicker}</motion.p>
        <h3 className="mt-2 font-display text-3xl font-black sm:text-5xl">
          {s.title.split(' ').map((w, i) => (
            <motion.span key={i} className="mr-[.25em] inline-block" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.1, type: 'spring', stiffness: 200, damping: 18 }}>{w}</motion.span>
          ))}
        </h3>
        <Kinetic text={p.text} upto={upto} className="mt-5 max-w-2xl text-lg text-white/90 sm:text-xl" />
      </div>
    )
  } else if (s.kind === 'section') {
    body = (
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <p className="text-xs font-bold tracking-widest text-mint/80 uppercase">{s.kicker}</p>
          <motion.h3 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }}>{s.title}</motion.h3>
          <motion.div className="mt-3 h-1 rounded-full bg-mint" initial={{ width: 0 }} animate={{ width: 64 }} transition={{ delay: 0.3, duration: 0.5 }} />
          <Kinetic text={p.text} upto={upto} className="mt-4 text-lg leading-relaxed sm:text-xl" />
        </div>
        <Visual topic={topic} text={p.text} n={s.n} />
      </div>
    )
  } else if (s.kind === 'mistake') {
    const wrong = s.parts[0].text
    body = (
      <div className="mx-auto max-w-2xl">
        <p className="text-center text-xs font-bold tracking-widest text-[#ff8a8a] uppercase">🔍 {s.kicker}</p>
        <div className="relative mt-4 rounded-3xl bg-white/[.07] p-5 text-xl ring-1 ring-white/10 sm:text-2xl">
          «{wrong}»
          {revealed && <motion.span className="absolute top-1/2 left-4 h-[3px] rounded bg-[#ff5d5d]" initial={{ width: 0 }} animate={{ width: 'calc(100% - 2rem)' }} transition={{ duration: 0.6 }} />}
          {revealed && <motion.span className="absolute -top-3 -right-3 grid size-10 place-items-center rounded-full bg-[#ff5d5d] text-white" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.4 }}><X className="size-5" /></motion.span>}
        </div>
        {stage > 0 || !playing ? (
          <motion.div className="mt-4 flex gap-3 rounded-3xl bg-mint/10 p-5 ring-1 ring-mint/30" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Check className="mt-1 size-6 shrink-0 text-mint" />
            <Kinetic text={s.parts[1].text} upto={stage > 0 ? upto : s.parts[1].text.length} className="text-lg sm:text-xl" />
          </motion.div>
        ) : null}
      </div>
    )
  } else if (s.kind === 'example') {
    // Пример — по шагам: делим по «→», «:» и точкам
    const steps = p.text.split(/\s*→\s*|(?<=[.!?])\s+/).filter(Boolean)
    let acc = 0
    body = (
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold tracking-widest text-mint/80 uppercase">🧩 {s.kicker}</p>
        <div className="mt-4 grid gap-3">
          {steps.map((st, i) => {
            const start = acc; acc += st.length + 3
            const on = start <= upto
            return (
              <motion.div key={i} className="flex items-start gap-3" initial={false} animate={on ? { opacity: 1, x: 0 } : { opacity: 0.2, x: 20 }} transition={{ duration: 0.35 }}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mint font-bold text-fg">{i + 1}</span>
                <p className="rounded-2xl bg-white/[.07] px-4 py-2.5 text-lg ring-1 ring-white/10 sm:text-xl">{st}</p>
              </motion.div>
            )
          })}
        </div>
      </div>
    )
  } else if (s.kind === 'quiz' && s.quiz) {
    const q = s.quiz
    body = (
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold tracking-widest text-[#9fb4ff] uppercase">❓ {s.kicker}</p>
        <h3 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">{s.title}</h3>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {q.options.map((o, i) => {
            const ok = i === q.answer
            const show = stage > 0 || finished
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: show && !ok ? 0.35 : 1, y: 0, scale: show && ok ? 1.05 : 1 }}
                transition={{ delay: show ? 0 : 0.2 + i * 0.15 }}
                className={cn('flex items-center gap-3 rounded-2xl px-4 py-3 text-lg font-semibold ring-1 transition-colors', show && ok ? 'bg-mint text-fg ring-mint' : 'bg-white/[.07] ring-white/15')}
              >
                <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-sm', show && ok ? 'bg-fg text-mint' : 'bg-white/15')}>{show && ok ? <Check className="size-4" /> : ['А', 'Б', 'В', 'Г'][i]}</span>
                {o}
              </motion.div>
            )
          })}
        </div>
        {/* Таймер «подумай» между вопросом и ответом */}
        {playing && stage === 0 && !talking && char >= p.text.length && (
          <motion.div className="mt-4 h-1.5 rounded-full bg-[#9fb4ff]" initial={{ width: '100%' }} animate={{ width: 0 }} transition={{ duration: (p.pause ?? 2000) / 1000, ease: 'linear' }} />
        )}
        {(stage > 0 || finished) && <Kinetic text={s.parts[1].text} upto={stage > 0 ? upto : 999} className="mt-5 text-lg text-white/90" />}
      </div>
    )
  } else if (s.kind === 'remember') {
    body = (
      <div className="flex flex-col items-center text-center">
        <motion.div className="relative grid size-24 place-items-center rounded-full bg-[#ffd35a]/15" animate={{ boxShadow: ['0 0 0 0 rgba(255,211,90,.5)', '0 0 0 28px rgba(255,211,90,0)'] }} transition={{ duration: 1.8, repeat: Infinity }}>
          <Lightbulb className="size-12 text-[#ffd35a]" />
        </motion.div>
        <p className="mt-4 text-xs font-bold tracking-[.3em] text-[#ffd35a] uppercase">{s.kicker}</p>
        <motion.div className="mt-3 max-w-2xl rounded-3xl bg-[linear-gradient(150deg,rgba(255,211,90,.18),rgba(255,211,90,.05))] px-6 py-5 ring-1 ring-[#ffd35a]/40" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 180, damping: 14 }}>
          <Kinetic text={p.text} upto={upto} className="font-display text-2xl font-extrabold sm:text-3xl" />
        </motion.div>
      </div>
    )
  } else {
    body = (
      <div className="flex flex-col items-center text-center">
        <TvAvatar state="love" talking={talking} track={false} className="w-36 sm:w-44" />
        <h3 className="mt-3 font-display text-3xl font-black sm:text-4xl">{s.title}</h3>
        <Kinetic text={p.text} upto={upto} className="mt-3 max-w-2xl text-lg text-white/85" />
        <button onClick={() => { if (fs) void document.exitFullscreen(); stop(); setPlaying(false); onTest() }} className="mt-5 inline-flex items-center gap-2 rounded-full bg-mint px-6 py-3 font-semibold text-fg hover:bg-mint/85">
          ✅ {T.test}
        </button>
      </div>
    )
  }

  return (
    <section ref={box} className={cn('mb-6 overflow-hidden bg-fg text-white ring-1 ring-fg/10', fs ? 'flex h-full flex-col rounded-none' : 'rounded-[2rem]')}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 sm:px-6">
        <div>
          <p className="flex items-center gap-2 font-display text-lg font-extrabold">🎬 {T.title} <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-white/70">~{minutes} {T.min}</span></p>
          <p className="text-xs text-white/55">{T.sub}</p>
        </div>
        <span className="font-pixel text-lg text-mint glowtxt">{T.slide} {idx + 1}/{slides.length}</span>
      </div>

      {/* «Экран» урока */}
      <div className={cn('relative mx-3 mt-3 overflow-hidden rounded-[1.5rem] bg-[#0b1510] sm:mx-4', fs ? 'flex flex-1 items-center' : 'min-h-[340px] sm:min-h-[400px]')}>
        <Backdrop kind={s.kind} />
        <AnimatePresence mode="wait">
          <motion.div
            key={idx}
            initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
            transition={{ duration: 0.45 }}
            className="relative w-full p-5 pb-20 sm:p-10 sm:pb-24"
          >
            {body}
          </motion.div>
        </AnimatePresence>
        {s.kind !== 'outro' && (
          <TvAvatar state={mood} talking={talking} track={false} className="absolute right-3 bottom-3 w-16 sm:w-24" />
        )}
        {/* Субтитр-индикатор: кто говорит */}
        {talking && (
          <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1 text-xs text-white/80 backdrop-blur">
            {[0, 1, 2].map((k) => <motion.span key={k} className="h-3 w-1 rounded bg-mint" animate={{ scaleY: [0.4, 1, 0.4] }} transition={{ duration: 0.6, repeat: Infinity, delay: k * 0.15 }} />)}
            Ретик
          </span>
        )}
      </div>

      {/* Управление */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
        <button onClick={toggle} className="inline-flex items-center gap-2 rounded-full bg-mint px-5 py-2.5 font-semibold text-fg transition hover:bg-mint/85">
          {playing ? <><Pause className="size-4" /> {T.pause}</> : finished ? <><RotateCcw className="size-4" /> {T.again}</> : <><Play className="size-4" /> {T.play}</>}
        </button>
        <button onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Назад" className="rounded-full bg-white/10 p-2.5 hover:bg-white/20 disabled:opacity-30"><ChevronLeft className="size-4" /></button>
        <button onClick={() => go(idx + 1)} disabled={idx === slides.length - 1} aria-label="Далее" className="rounded-full bg-white/10 p-2.5 hover:bg-white/20 disabled:opacity-30"><ChevronRight className="size-4" /></button>
        {/* Таймлайн по кадрам: можно перейти к любому */}
        <div className="flex min-w-[140px] flex-1 gap-1">
          {slides.map((x, k) => (
            <button key={k} onClick={() => go(k)} title={x.title} aria-label={`${T.slide} ${k + 1}: ${x.title}`} className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
              <span
                className={cn('block h-full transition-all', x.kind === 'quiz' ? 'bg-[#9fb4ff]' : x.kind === 'mistake' ? 'bg-[#ff8a8a]' : 'bg-mint', k < idx || finished ? 'w-full' : k > idx ? 'w-0' : '')}
                style={k === idx && !finished ? { width: `${((stage + upto / Math.max(1, p.text.length)) / s.parts.length) * 100}%` } : undefined}
              />
            </button>
          ))}
        </div>
        <button onClick={toggleFs} aria-label={T.fs} title={T.fs} className="rounded-full bg-white/10 p-2.5 hover:bg-white/20">
          {fs ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </div>
    </section>
  )
}
