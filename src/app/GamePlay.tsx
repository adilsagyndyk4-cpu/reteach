import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Heart, RotateCcw, Timer, X } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import { GAME_META, type GameId } from './Games'
import { TOPICS, TOPIC_LIST, type Topic } from '@/data/topics'
import { useAuth } from '@/lib/auth'
import { confetti } from '@/lib/confetti'
import { useLang } from '@/lib/i18n'
import { saveGame, useProgress } from '@/lib/progress'
import { cn } from '@/lib/utils'

/* ===== Вспомогательные функции ===== */

const shuffle = <T,>(a: T[]) => {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

/** Темы для игры: одна тема (?topic) или фильтр по предмету и классу */
function pickTopics(params: URLSearchParams): Topic[] {
  const one = TOPICS[params.get('topic') ?? '']
  if (one) return [one]
  const s = params.get('subject')
  const g = Number(params.get('grade'))
  const list = TOPIC_LIST.filter((x) => (!s || x.subject === s) && (!g || x.grade === g))
  return list.length ? list : TOPIC_LIST
}

/** Обратный отсчёт; onEnd вызывается один раз, когда время вышло */
function useCountdown(seconds: number, running: boolean, onEnd: () => void, resetKey: unknown = 0) {
  const [left, setLeft] = useState(seconds)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => setLeft(seconds), [seconds, resetKey])
  useEffect(() => {
    if (!running) return
    if (left <= 0) { end.current(); return }
    const id = setTimeout(() => setLeft((v) => v - 1), 1000)
    return () => clearTimeout(id)
  }, [left, running])
  return left
}

/* ===== Общий каркас игры ===== */

function Hud({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>
}
function Chip({ icon, children, warn }: { icon: ReactNode; children: ReactNode; warn?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold tabular-nums', warn ? 'bg-[#ffe4e4] text-[#c42b2b]' : 'bg-white ring-1 ring-fg/[.06]')}>
      {icon} {children}
    </span>
  )
}

/** Экран результата: счёт, рекорд, опыт; сохраняет игру один раз */
function Result({ game, score, xp, onAgain }: { game: GameId; score: number; xp: number; onAgain: () => void }) {
  const { t } = useLang()
  const { user } = useAuth()
  const p = useProgress(user?.id)
  const prevBest = useRef(p.games[game] ?? 0)
  const saved = useRef(false)
  const box = useRef<HTMLDivElement>(null)
  const record = score > prevBest.current && score > 0

  useEffect(() => {
    if (saved.current) return
    saved.current = true
    saveGame(user?.id, game, score, xp)
    if (record) confetti(box.current)
  }, [user?.id, game, score, xp, record])

  return (
    <motion.div ref={box} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-md rounded-[2rem] bg-white p-8 text-center ring-1 ring-fg/[.06]">
      <TvAvatar state={score > 0 ? (record ? 'love' : 'proud') : 'sad'} className="mx-auto w-40" />
      <p className="mt-4 text-sm font-semibold text-fg/50">{t.app.result}</p>
      <p className="font-display text-5xl font-black">{score}</p>
      {record && <p className="mt-1 font-bold text-phos">🏆 {t.app.best}!</p>}
      <div className="mt-5 grid grid-cols-2 gap-3 text-left">
        <div className="rounded-2xl bg-soft p-3"><p className="text-xs text-fg/50">{t.app.best}</p><p className="font-display text-xl font-black">{Math.max(prevBest.current, score)}</p></div>
        <div className="rounded-2xl bg-[#eaf8ef] p-3"><p className="text-xs text-fg/50">{t.app.earned}</p><p className="font-display text-xl font-black text-phos">+{xp} XP</p></div>
      </div>
      <div className="mt-6 flex justify-center gap-2">
        <button onClick={onAgain} className="inline-flex items-center gap-2 rounded-full bg-fg px-6 py-3 font-semibold text-white hover:bg-fg/85">
          <RotateCcw className="size-4" /> {t.app.again}
        </button>
        <Link to="/app/games" className="rounded-full bg-soft px-6 py-3 font-semibold text-fg/70 hover:text-fg">{t.app.exit}</Link>
      </div>
    </motion.div>
  )
}

const xpFor = (score: number) => Math.min(40, Math.round(score / 5))

/* ===== 1. Правда или ложь ===== */

interface Statement { text: string; ok: boolean; why?: string }

function buildStatements(topics: Topic[]): Statement[] {
  const out: Statement[] = []
  for (const x of topics) {
    for (const s of x.lesson) out.push({ text: s.t, ok: s.ok, why: s.why })
    for (const q of x.quiz) {
      const right = Math.random() < 0.5
      const wrong = q.options.filter((_, i) => i !== q.answer)
      const opt = right || !wrong.length ? q.options[q.answer] : wrong[Math.floor(Math.random() * wrong.length)]
      out.push({ text: `${q.q} — ${opt}`, ok: right || !wrong.length, why: q.explain })
    }
  }
  return shuffle(out)
}

function TrueFalse({ topics, onEnd }: { topics: Topic[]; onEnd: (score: number) => void }) {
  const { lang } = useLang()
  const deck = useMemo(() => buildStatements(topics), [topics])
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [flash, setFlash] = useState<null | { good: boolean; why?: string }>(null)
  const left = useCountdown(60, true, () => onEnd(score))
  const s = deck[i % deck.length]

  const answer = (v: boolean) => {
    if (flash) return
    const good = v === s.ok
    if (good) setScore((x) => x + 10)
    setFlash({ good, why: good ? undefined : s.why })
    setTimeout(() => { setFlash(null); setI((x) => x + 1) }, good ? 450 : 1400)
  }

  // ← ложь, → правда
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') answer(false)
      if (e.key === 'ArrowRight') answer(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="mx-auto max-w-2xl">
      <Hud>
        <Chip icon={<Timer className="size-4" />} warn={left <= 10}>{left}s</Chip>
        <Chip icon="⭐">{score}</Chip>
      </Hud>
      <div className="relative mt-5 min-h-[220px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, x: flash?.good === false ? -40 : 40 }}
            className={cn('flex min-h-[220px] flex-col items-center justify-center rounded-[2rem] bg-white p-8 text-center ring-2 transition-colors',
              flash ? (flash.good ? 'ring-phos' : 'ring-[#ff6b6b]') : 'ring-fg/[.06]')}
          >
            <p className="text-xl leading-snug font-semibold sm:text-2xl">{s.text}</p>
            {flash && !flash.good && flash.why && <p className="mt-4 text-sm text-fg/60">💡 {flash.why}</p>}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button onClick={() => answer(false)} className="flex items-center justify-center gap-2 rounded-2xl bg-[#ffe4e4] py-5 text-lg font-bold text-[#c42b2b] transition hover:-translate-y-0.5">
          <X className="size-5" /> {lang === 'en' ? 'False' : lang === 'kz' ? 'Жалған' : 'Ложь'}
        </button>
        <button onClick={() => answer(true)} className="flex items-center justify-center gap-2 rounded-2xl bg-[#dff7ea] py-5 text-lg font-bold text-phos transition hover:-translate-y-0.5">
          <Check className="size-5" /> {lang === 'en' ? 'True' : lang === 'kz' ? 'Шын' : 'Правда'}
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-fg/40">← / →</p>
    </div>
  )
}

/* ===== 2. Найди пару ===== */

interface Pair { id: number; q: string; a: string }

function buildRounds(topics: Topic[]): Pair[][] {
  const all = shuffle(topics.flatMap((x) => x.quiz.map((q) => ({ q: q.q, a: q.options[q.answer] }))))
  const rounds: Pair[][] = []
  let cur: Pair[] = []
  let id = 0
  for (const p of all) {
    // В одном раунде ответы не повторяются (например, два «Да»)
    if (cur.some((c) => c.a === p.a)) continue
    cur.push({ id: id++, ...p })
    if (cur.length === 4) { rounds.push(cur); cur = [] }
    if (rounds.length === 3) break
  }
  if (cur.length >= 2 && rounds.length < 3) rounds.push(cur)
  return rounds
}

function Match({ topics, onEnd }: { topics: Topic[]; onEnd: (score: number) => void }) {
  const rounds = useMemo(() => buildRounds(topics), [topics])
  const [r, setR] = useState(0)
  const [score, setScore] = useState(0)
  const [selQ, setSelQ] = useState<number | null>(null)
  const [done, setDone] = useState<number[]>([])
  const [bad, setBad] = useState<number | null>(null)
  const pairs = rounds[r] ?? []
  const answers = useMemo(() => shuffle(pairs), [pairs])
  const left = useCountdown(90, true, () => onEnd(score))

  const pick = (id: number) => {
    if (selQ === null || done.includes(id)) return
    if (id === selQ) {
      const nextDone = [...done, id]
      setDone(nextDone)
      setScore((s) => s + 10)
      setSelQ(null)
      if (nextDone.length === pairs.length) {
        setTimeout(() => {
          if (r + 1 >= rounds.length) onEnd(score + 10 + left)
          else { setR(r + 1); setDone([]) }
        }, 500)
      }
    } else {
      setBad(id)
      setScore((s) => Math.max(0, s - 2))
      setTimeout(() => setBad(null), 500)
    }
  }

  const card = 'w-full rounded-2xl p-4 text-left text-sm font-semibold ring-1 transition sm:text-base'
  return (
    <div>
      <Hud>
        <Chip icon={<Timer className="size-4" />} warn={left <= 10}>{left}s</Chip>
        <Chip icon="⭐">{score}</Chip>
        <Chip icon="🧩">{r + 1}/{rounds.length}</Chip>
      </Hud>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5">
        <div className="space-y-2">
          {pairs.map((p) => (
            <button
              key={p.id}
              disabled={done.includes(p.id)}
              onClick={() => setSelQ(p.id)}
              className={cn(card, done.includes(p.id) ? 'bg-[#dff7ea] text-fg/40 ring-phos/30' : selQ === p.id ? 'bg-fg text-white ring-fg' : 'bg-white ring-fg/[.06] hover:ring-fg/25')}
            >
              {p.q}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {answers.map((p) => (
            <motion.button
              key={p.id}
              animate={bad === p.id ? { x: [0, -6, 6, -4, 0] } : { x: 0 }}
              disabled={done.includes(p.id)}
              onClick={() => pick(p.id)}
              className={cn(card, done.includes(p.id) ? 'bg-[#dff7ea] text-fg/40 ring-phos/30' : bad === p.id ? 'bg-[#ffe4e4] ring-[#ff6b6b]' : selQ !== null ? 'bg-white ring-phos/40 hover:bg-[#f3fbf6]' : 'bg-white ring-fg/[.06]')}
            >
              {p.a}
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ===== 3. Блиц-викторина ===== */

function Blitz({ topics, onEnd }: { topics: Topic[]; onEnd: (score: number) => void }) {
  const qs = useMemo(() => shuffle(topics.flatMap((x) => x.quiz)).slice(0, 10), [topics])
  const [i, setI] = useState(0)
  const [lives, setLives] = useState(3)
  const [score, setScore] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const q = qs[i]

  const next = (s: number, l: number) => {
    setTimeout(() => {
      setPicked(null)
      if (l <= 0 || i + 1 >= qs.length) onEnd(s)
      else setI(i + 1)
    }, 1100)
  }
  const choose = (k: number) => {
    if (picked !== null) return
    setPicked(k)
    const good = k === q.answer
    const s = good ? score + 10 + left : score
    const l = good ? lives : lives - 1
    setScore(s)
    setLives(l)
    next(s, l)
  }
  // 15 секунд на вопрос; время вышло — минус жизнь
  const left = useCountdown(15, picked === null, () => choose(-1), i)

  return (
    <div className="mx-auto max-w-2xl">
      <Hud>
        <Chip icon={<Timer className="size-4" />} warn={left <= 5}>{left}s</Chip>
        <Chip icon="⭐">{score}</Chip>
        <Chip icon={<Heart className="size-4 fill-[#ff6b6b] text-[#ff6b6b]" />}>{lives}</Chip>
        <span className="ml-auto text-sm font-semibold text-fg/45">{i + 1}/{qs.length}</span>
      </Hud>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-fg/10">
        <motion.div className="h-full bg-[#ffb020]" animate={{ width: `${(left / 15) * 100}%` }} transition={{ ease: 'linear', duration: 1 }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} className="mt-5 rounded-[2rem] bg-white p-6 ring-1 ring-fg/[.06] sm:p-8">
          <p className="text-xl font-semibold sm:text-2xl">{q.q}</p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {q.options.map((o, k) => (
              <button
                key={k}
                onClick={() => choose(k)}
                className={cn('rounded-2xl px-4 py-3.5 text-left font-semibold ring-1 transition',
                  picked === null ? 'bg-soft ring-transparent hover:ring-fg/20' : k === q.answer ? 'bg-[#dff7ea] text-phos ring-phos' : k === picked ? 'bg-[#ffe4e4] text-[#c42b2b] ring-[#ff6b6b]' : 'bg-soft text-fg/40 ring-transparent')}
              >
                {o}
              </button>
            ))}
          </div>
          {picked !== null && picked !== q.answer && <p className="mt-4 text-sm text-fg/60">💡 {q.explain}</p>}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* ===== 4. Устный счёт ===== */

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1))

/** Пример по классу: чем старше класс — тем больше числа и сложнее действия */
function makeTask(grade: number): { text: string; answer: number } {
  const kinds = grade <= 1 ? ['+', '-'] : grade <= 2 ? ['+', '-', '×'] : ['+', '-', '×', '÷']
  const k = kinds[rnd(0, kinds.length - 1)]
  const max = grade <= 1 ? 10 : grade <= 2 ? 50 : grade <= 4 ? 100 : 500
  if (k === '+') { const a = rnd(1, max), b = rnd(1, max); return { text: `${a} + ${b}`, answer: a + b } }
  if (k === '-') { const a = rnd(2, max), b = rnd(1, a); return { text: `${a} − ${b}`, answer: a - b } }
  const lim = grade <= 3 ? 9 : grade <= 5 ? 12 : 20
  const a = rnd(2, lim), b = rnd(2, lim)
  if (k === '×') return { text: `${a} × ${b}`, answer: a * b }
  // Отрицательные числа с 6 класса
  if (grade >= 6 && Math.random() < 0.4) return { text: `(−${a}) × ${b}`, answer: -a * b }
  return { text: `${a * b} ÷ ${a}`, answer: b }
}

function Mental({ grade, onEnd }: { grade: number; onEnd: (score: number) => void }) {
  const [task, setTask] = useState(() => makeTask(grade))
  const [val, setVal] = useState('')
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const left = useCountdown(60, true, () => onEnd(score))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!val.trim()) return
    const good = Number(val.replace('−', '-')) === task.answer
    setFlash(good ? 'ok' : 'bad')
    if (good) { setScore((s) => s + 10 + Math.min(streak, 5) * 2); setStreak((s) => s + 1) } else setStreak(0)
    setTimeout(() => setFlash(null), 350)
    setTask(makeTask(grade))
    setVal('')
    input.current?.focus()
  }

  return (
    <div className="mx-auto max-w-md">
      <Hud>
        <Chip icon={<Timer className="size-4" />} warn={left <= 10}>{left}s</Chip>
        <Chip icon="⭐">{score}</Chip>
        {streak >= 2 && <Chip icon="🔥">×{streak}</Chip>}
      </Hud>
      <form onSubmit={submit} className={cn('mt-5 rounded-[2rem] bg-white p-8 text-center ring-2 transition-colors', flash === 'ok' ? 'ring-phos' : flash === 'bad' ? 'ring-[#ff6b6b]' : 'ring-fg/[.06]')}>
        <AnimatePresence mode="wait">
          <motion.p key={task.text} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="font-display text-4xl font-black tabular-nums sm:text-5xl">
            {task.text} = ?
          </motion.p>
        </AnimatePresence>
        <input
          ref={input}
          autoFocus
          inputMode="numeric"
          value={val}
          onChange={(e) => setVal(e.target.value.replace(/[^\d\-−]/g, ''))}
          aria-label="="
          className="mt-6 w-full rounded-2xl bg-soft px-4 py-4 text-center font-display text-3xl font-black outline-none focus:ring-2 focus:ring-phos/50"
        />
        <button className="mt-3 w-full rounded-2xl bg-fg py-3.5 font-semibold text-white hover:bg-fg/85">OK ↵</button>
      </form>
    </div>
  )
}

/* ===== Страница игры ===== */

const GAMES: GameId[] = ['tf', 'match', 'blitz', 'mental']

export default function GamePlay() {
  const { t } = useLang()
  const { game } = useParams()
  const [params] = useSearchParams()
  const [round, setRound] = useState(0) // новый раунд — новый ключ, игра пересоздаётся
  const [final, setFinal] = useState<number | null>(null)
  const topics = useMemo(() => pickTopics(params), [params])

  if (!GAMES.includes(game as GameId)) return <Navigate to="/app/games" replace />
  const id = game as GameId
  const [title, desc] = t.app.gamesList[id]
  const one = TOPICS[params.get('topic') ?? '']
  const grade = one?.grade ?? (Number(params.get('grade')) || 4)
  const scope = one ? `${one.emoji} ${one.name}` : `${params.get('subject') === 'bio' ? t.cat.bio : params.get('subject') === 'math' ? t.cat.math : t.cat.all}${params.get('grade') ? ` · ${params.get('grade')} ${t.app.grade}` : ''}`

  const end = (s: number) => setFinal(s)
  const again = () => { setFinal(null); setRound((r) => r + 1) }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <span className={cn('flex size-14 items-center justify-center rounded-2xl text-3xl ring-1', GAME_META[id].bg, GAME_META[id].ring)} aria-hidden>{GAME_META[id].emoji}</span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{title}</h1>
          <p className="text-sm text-fg/55">{desc} · <span className="font-semibold">{id === 'mental' ? `${grade} ${t.app.grade}` : scope}</span></p>
        </div>
        <Link to={one ? `/app/topic/${one.id}?tab=games` : '/app/games'} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-fg/60 ring-1 ring-fg/[.06] hover:text-fg">
          ✕ {t.app.exit}
        </Link>
      </div>

      {final !== null ? (
        <Result key={round} game={id} score={final} xp={xpFor(final)} onAgain={again} />
      ) : id === 'tf' ? (
        <TrueFalse key={round} topics={topics} onEnd={end} />
      ) : id === 'match' ? (
        <Match key={round} topics={topics} onEnd={end} />
      ) : id === 'blitz' ? (
        <Blitz key={round} topics={topics} onEnd={end} />
      ) : (
        <Mental key={round} grade={grade} onEnd={end} />
      )}
    </div>
  )
}
