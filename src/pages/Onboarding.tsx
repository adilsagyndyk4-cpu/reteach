// Онбординг «в телевизоре»: робот Ретик знакомится с учеником прямо на экране ТВ.
// Язык → имя → класс → предметы → цель → минуты в день → диагностика → анализ → персональный план.
// Отвечать можно кликом по вариантам или печатая прямо в экран (номер варианта / текст + Enter).

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, CornerDownLeft } from 'lucide-react'
import { MiniFace, RetroTv } from '@/components/RetroTv'
import type { Emotion } from '@/components/tv/states'
import { ONB } from '@/data/onboarding'
import { TOPICS, type Subject, type Topic } from '@/data/topics'
import { useAuth } from '@/lib/auth'
import { useLang, type Lang } from '@/lib/i18n'
import { prefersReducedMotion } from '@/lib/motion'
import { buildPlan, diagnosticTopics, getProfile, levelOf, saveProfile, type Goal, type Level } from '@/lib/profile'
import { cn } from '@/lib/utils'
import { prefetchSpeech, speak, stopSpeaking } from '@/lib/voice'

type Step = 'boot' | 'lang' | 'name' | 'grade' | 'subj' | 'goal' | 'min' | 'diag' | 'q' | 'analyze' | 'result'
// Шаги, которые показываем в полоске прогресса
const BAR: Step[] = ['lang', 'name', 'grade', 'subj', 'goal', 'min', 'diag', 'result']
const MINUTES = [5, 10, 15, 20]
const GOALS: Goal[] = ['grades', 'exam', 'ahead', 'fun']
const GOAL_ICON: Record<Goal, string> = { grades: '📈', exam: '📝', ahead: '🚀', fun: '✨' }
const LANGS: { id: Lang; label: string; badge: string }[] = [
  { id: 'kz', label: 'Қазақша', badge: 'ҚАЗ' },
  { id: 'ru', label: 'Русский', badge: 'РУС' },
  { id: 'en', label: 'English', badge: 'ENG' },
]

interface Opt { id: string; label: string; sub?: string; icon?: ReactNode }

/** Текст «печатается» на экране, как в старом терминале */
function Type({ text, speed = 22, className }: { text: string; speed?: number; className?: string }) {
  const [n, setN] = useState(prefersReducedMotion() ? text.length : 0)
  useEffect(() => {
    if (prefersReducedMotion()) { setN(text.length); return }
    setN(0)
    const id = setInterval(() => setN((x) => (x >= text.length ? (clearInterval(id), x) : x + 1)), speed)
    return () => clearInterval(id)
  }, [text, speed])
  return (
    <span className={className} aria-label={text}>
      <span aria-hidden>{text.slice(0, n)}</span>
      {n < text.length && <span aria-hidden className="crt-caret">▌</span>}
    </span>
  )
}

export default function Onboarding() {
  const { lang, setLang } = useLang()
  const T = ONB[lang]
  const { user } = useAuth()
  const navigate = useNavigate()
  const prev = getProfile(user?.id)

  const [step, setStep] = useState<Step>('boot')
  const [history, setHistory] = useState<Step[]>([])
  const [name, setName] = useState(prev?.name ?? user?.name ?? '')
  const [grade, setGrade] = useState(prev?.grade ?? 0)
  const [subjects, setSubjects] = useState<Subject[]>(prev?.subjects ?? [])
  const [goal, setGoal] = useState<Goal | ''>(prev?.goal ?? '')
  const [minutes, setMinutes] = useState(prev?.minutes ?? 0)
  const [qs, setQs] = useState<Topic[]>([])
  const [qi, setQi] = useState(0)
  const [answers, setAnswers] = useState<boolean[]>([])
  const [picked, setPicked] = useState<number | null>(null)
  const [skipped, setSkipped] = useState(false)
  const [cmd, setCmd] = useState('')
  const [err, setErr] = useState('')
  const [sound, setSound] = useState(false)
  const [bootLine, setBootLine] = useState(0)
  const [analyzeLine, setAnalyzeLine] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const go = (s: Step) => { setHistory((h) => [...h, step]); setStep(s); setCmd(''); setErr('') }
  const back = () => {
    const h = [...history]
    let s = h.pop()
    // Внутри диагностики «назад» возвращает к её началу
    while (s === 'q' || s === 'analyze') s = h.pop()
    if (!s) return
    setHistory(h); setStep(s); setCmd(''); setErr(''); setPicked(null)
  }

  // На шаге имени в строке ввода уже стоит сохранённое имя — его можно поправить
  useEffect(() => { if (step === 'name') setCmd(name) }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  // Загрузка «операционной системы» робота
  useEffect(() => {
    if (step !== 'boot') return
    if (bootLine >= T.boot.length + 1) return
    const id = setTimeout(() => setBootLine((n) => n + 1), bootLine === 0 ? 900 : 420)
    return () => clearTimeout(id)
  }, [step, bootLine, T.boot.length])

  // Анализ ответов: строки появляются одна за другой, потом — план
  useEffect(() => {
    if (step !== 'analyze') return
    if (analyzeLine >= T.analyze.length) { const id = setTimeout(() => go('result'), 600); return () => clearTimeout(id) }
    const id = setTimeout(() => setAnalyzeLine((n) => n + 1), 650)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, analyzeLine])

  // Фокус всегда в «командной строке» телевизора
  useEffect(() => { inputRef.current?.focus({ preventScroll: true }) }, [step, qi, picked])

  const question = qs[qi]
  const title: string = {
    boot: T.hi, lang: T.langQ, name: T.nameQ, grade: T.gradeQ.replace('{n}', name.trim()), subj: T.subjQ, goal: T.goalQ,
    min: T.minQ, diag: T.diagQ, q: question?.quiz[0].q ?? '', analyze: '', result: T.resultT.replace('{n}', name.trim()),
  }[step]

  // Робот зачитывает вопрос вслух (если включён звук)
  useEffect(() => {
    if (!sound || !title || step === 'analyze') return
    speak(title, lang)
    return () => stopSpeaking()
  }, [sound, title, step, lang])
  useEffect(() => () => stopSpeaking(), [])

  // Заранее готовим озвучку следующих вопросов — чтобы дикторский голос звучал без паузы
  useEffect(() => {
    if (!sound || step === 'boot' || step === 'lang') return
    const n = name.trim()
    prefetchSpeech([
      T.nameQ, ...(n ? [T.gradeQ.replace('{n}', n), T.resultT.replace('{n}', n)] : []), T.subjQ, T.goalQ, T.minQ, T.diagQ,
      ...(step === 'diag' || step === 'q' ? qs.map((x) => x.quiz[0].q) : []),
    ], lang)
  }, [sound, step, lang, name, T, qs])

  /* ===== Варианты ответа для текущего шага ===== */
  const opts: Opt[] = useMemo(() => {
    switch (step) {
      case 'lang': return LANGS.map((l) => ({ id: l.id, label: l.label, icon: <span className="text-xs font-bold tracking-wider opacity-70">{l.badge}</span> }))
      case 'grade': return [1, 2, 3, 4, 5, 6, 7, 8].map((g) => ({ id: String(g), label: String(g), sub: T.grade }))
      case 'subj': return (['math', 'bio'] as Subject[]).map((s) => ({ id: s, label: T.subj[s][0], sub: T.subj[s][1], icon: s === 'math' ? '➗' : '🌿' }))
      case 'goal': return GOALS.map((g) => ({ id: g, label: T.goals[g][0], sub: T.goals[g][1], icon: GOAL_ICON[g] }))
      case 'min': return MINUTES.map((m, i) => ({ id: String(m), label: `${m} ${T.min}`, sub: `${T.minLabels[i]} · ${T.perMonth.replace('{n}', String(Math.round((m * 30) / 20)))}` }))
      case 'diag': return [{ id: 'go', label: T.diagGo, icon: '▶' }, { id: 'skip', label: T.diagSkip, icon: '»' }]
      case 'q': return question ? question.quiz[0].options.map((o, i) => ({ id: String(i), label: o })) : []
      default: return []
    }
  }, [step, T, question])

  const isOn = (id: string) =>
    (step === 'lang' && id === lang && history.includes('lang')) ||
    (step === 'grade' && id === String(grade)) ||
    (step === 'subj' && subjects.includes(id as Subject)) ||
    (step === 'goal' && id === goal) ||
    (step === 'min' && id === String(minutes)) ||
    (step === 'q' && picked !== null && (id === String(picked) || id === String(question?.quiz[0].answer)))

  const startDiag = (subs = subjects) => {
    const list = diagnosticTopics(grade, subs, subs.length > 1 ? 6 : 5)
    setQs(list); setQi(0); setAnswers([]); setPicked(null); setSkipped(false)
    go('q')
  }

  const choose = (id: string) => {
    switch (step) {
      case 'lang': setLang(id as Lang); return go('name')
      case 'grade': setGrade(Number(id)); return setTimeout(() => go('subj'), 180)
      case 'subj': return setSubjects((s) => (s.includes(id as Subject) ? s.filter((x) => x !== id) : [...s, id as Subject]))
      case 'goal': setGoal(id as Goal); return setTimeout(() => go('min'), 180)
      case 'min': setMinutes(Number(id)); return setTimeout(() => go('diag'), 180)
      case 'diag':
        if (id === 'go') return startDiag()
        setSkipped(true); setAnalyzeLine(0); return go('analyze')
      case 'q': {
        if (picked !== null || !question) return
        const i = Number(id)
        setPicked(i)
        setAnswers((a) => [...a, i === question.quiz[0].answer])
        return
      }
    }
  }

  const nextQuestion = () => {
    if (qi + 1 < qs.length) { setQi(qi + 1); setPicked(null); setCmd('') }
    else { setAnalyzeLine(0); go('analyze') }
  }

  /* ===== Итог: уровень, пробелы, план ===== */
  const result = useMemo(() => {
    if (step !== 'result' || !goal) return null
    const weak = skipped ? [] : qs.filter((_, i) => !answers[i]).map((t) => t.id)
    const level: Partial<Record<Subject, Level>> = {}
    for (const s of subjects) {
      const mine = qs.map((t, i) => [t, answers[i]] as const).filter(([t]) => t.subject === s)
      level[s] = skipped || !mine.length ? 'mid' : levelOf(mine.filter(([, ok]) => ok).length / mine.length)
    }
    return { weak, level, plan: buildPlan(grade, subjects, goal, weak), correct: answers.filter(Boolean).length }
  }, [step, qs, answers, skipped, subjects, grade, goal])

  const finish = () => {
    if (!result || !goal) return
    saveProfile({ name: name.trim(), lang, grade, subjects, goal, minutes, level: result.level, weak: result.weak, plan: result.plan, createdAt: new Date().toISOString() }, user?.id)
    stopSpeaking()
    if (user) navigate('/app', { replace: true })
    else navigate('/login?mode=register', { state: { from: '/app', name: name.trim() } })
  }

  /* ===== Ввод прямо в экран ===== */
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = cmd.trim()
    setErr('')
    if (step === 'boot') return go('lang')
    if (step === 'name') {
      const n = (v || name).trim()
      if (n.length < 2) return setErr(T.nameErr)
      setName(n)
      return go('grade')
    }
    if (step === 'result') return finish()
    if (step === 'q' && picked !== null) return nextQuestion()
    if (step === 'subj' && !v && subjects.length) return go('goal')
    if (!v) return
    // Номер варианта: «2», для предметов можно «1 2»
    const nums = v.split(/[\s,]+/).map(Number).filter((x) => x >= 1 && x <= opts.length)
    if (nums.length) {
      if (step === 'subj') { const ids = nums.map((x) => opts[x - 1].id as Subject); setSubjects(ids); setCmd(''); return go('goal') }
      setCmd('')
      return choose(opts[nums[0] - 1].id)
    }
    // Или текст варианта: «матем», «english», «7»
    const low = v.toLowerCase()
    const hit = opts.find((o) => o.label.toLowerCase().startsWith(low) || o.label.toLowerCase().includes(low))
    if (hit) { setCmd(''); return choose(hit.id) }
    setErr('?')
  }

  // Эмоция робота в углу экрана
  const face: Emotion =
    step === 'q' ? (picked === null ? 'thinking' : answers[answers.length - 1] ? 'proud' : 'sad')
      : ({ boot: bootLine > T.boot.length ? 'love' : 'idle', lang: 'listening', name: cmd || name ? 'love' : 'listening', grade: 'understood', subj: 'thinking', goal: 'proud', min: 'wink', diag: 'thinking', analyze: 'thinking', result: 'love' } as const)[step]

  const barIndex = BAR.indexOf(step === 'q' || step === 'analyze' ? 'diag' : step)
  const correctAnswer = question?.quiz[0]

  /* ===== Содержимое экрана ===== */
  let body: ReactNode
  if (step === 'boot') {
    body = (
      <div className="flex flex-1 flex-col justify-center">
        <div className="mb-6 space-y-1 text-xs opacity-70 sm:text-sm">
          {T.boot.slice(0, bootLine).map((l, i) => (
            <p key={i}>{l}{i === T.boot.length - 1 && bootLine > T.boot.length ? ' FOUND ✓' : ''}</p>
          ))}
        </div>
        {bootLine > T.boot.length && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h1 className="text-xl leading-snug font-bold sm:text-3xl"><Type text={T.hi} /></h1>
            <p className="mt-4 max-w-xl text-sm opacity-75 sm:text-base">{T.hiSub}</p>
            <button onClick={() => go('lang')} className="crt-opt mt-8 inline-flex items-center gap-3 rounded-xl px-6 py-3 text-lg font-bold" aria-pressed="true">
              {T.start} <CornerDownLeft className="size-5" />
            </button>
          </motion.div>
        )}
      </div>
    )
  } else if (step === 'analyze') {
    const pct = Math.round((analyzeLine / T.analyze.length) * 100)
    const filled = Math.round(pct / 5)
    body = (
      <div className="flex flex-1 flex-col justify-center gap-3">
        {T.analyze.slice(0, analyzeLine + 1).map((l, i) => (
          <p key={l} className="text-sm sm:text-lg">
            <span className="opacity-60">{'>'}</span> {l}{i < analyzeLine ? ' ........ ' : ' '}
            {i < analyzeLine ? <span className="font-bold">[OK]</span> : <span className="crt-caret">▌</span>}
          </p>
        ))}
        <p className="mt-4 text-sm tracking-widest sm:text-lg" aria-label={`${pct}%`}>
          [{'█'.repeat(filled)}{'░'.repeat(20 - filled)}] {pct}%
        </p>
      </div>
    )
  } else if (step === 'result' && result) {
    body = (
      <div>
        <h1 className="text-xl font-bold sm:text-3xl"><Type text={title} /></h1>
        <p className="mt-2 max-w-2xl text-sm opacity-75 sm:text-base">{T.resultSub}</p>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {subjects.map((s) => (
            <div key={s} className="rounded-xl border-2 border-[#7cffb2]/25 p-3">
              <p className="text-[11px] opacity-60 uppercase">{T.subj[s][0]}</p>
              <p className="mt-1 text-base font-bold sm:text-lg">{T.levels[result.level[s] ?? 'mid']}</p>
            </div>
          ))}
          {!skipped && (
            <div className="rounded-xl border-2 border-[#7cffb2]/25 p-3">
              <p className="text-[11px] opacity-60 uppercase">{T.score}</p>
              <p className="mt-1 text-base font-bold sm:text-lg">{result.correct}/{qs.length}</p>
            </div>
          )}
          <div className="rounded-xl border-2 border-[#7cffb2]/25 p-3">
            <p className="text-[11px] opacity-60 uppercase">{T.daily}</p>
            <p className="mt-1 text-base font-bold sm:text-lg">{minutes} {T.min} · {minutes * 5} XP</p>
          </div>
        </div>

        <p className="mt-6 mb-2 text-xs tracking-widest opacity-60 uppercase">{T.planT}</p>
        <ol className="space-y-1.5">
          {result.plan.slice(0, 6).map((id, i) => {
            const x = TOPICS[id]
            const weak = result.weak.includes(id)
            return (
              <motion.li key={id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.12 }}
                className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm sm:text-base">
                <span className="w-6 opacity-50">{String(i + 1).padStart(2, '0')}</span>
                <span aria-hidden>{x.emoji}</span>
                <span className="min-w-0 flex-1 truncate">{x.name}</span>
                <span className="shrink-0 text-[11px] opacity-50">{x.grade} {T.grade}</span>
                {weak && <span className="shrink-0 rounded bg-[#ffd66b] px-1.5 text-[10px] font-bold text-[#2a2000] [text-shadow:none]">!</span>}
              </motion.li>
            )
          })}
        </ol>
        {!skipped && result.weak.length === 0 && <p className="mt-3 text-sm opacity-70">{T.noTopics}</p>}
        <button onClick={finish} className="crt-opt mt-6 inline-flex items-center gap-3 rounded-xl px-6 py-3 text-base font-bold sm:text-lg" aria-pressed="true">
          {user ? T.finish : T.finishGuest} <CornerDownLeft className="size-5" />
        </button>
      </div>
    )
  } else {
    // Вопрос + варианты
    const cols = step === 'grade' ? 'grid-cols-4' : step === 'lang' || step === 'diag' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
    body = (
      <div>
        {step === 'q' && <p className="mb-2 text-xs tracking-widest opacity-60">{T.qOf.replace('{i}', String(qi + 1)).replace('{n}', String(qs.length))} · {question.emoji} {question.name}</p>}
        <h1 className={cn('leading-snug font-bold', step === 'lang' ? 'text-lg sm:text-2xl' : 'text-xl sm:text-3xl')}><Type key={title} text={title} /></h1>
        {step === 'subj' && <p className="mt-2 text-sm opacity-60">{T.subjHint}</p>}
        {step === 'diag' && <p className="mt-3 max-w-xl text-sm opacity-75 sm:text-base">{T.diagSub.replace('{n}', String(subjects.length > 1 ? 6 : 5))}</p>}

        {step === 'name' ? (
          // Настоящее поле ввода прямо на экране: нажал — и пишешь (на телефоне открывается клавиатура)
          <form onSubmit={submit} className="mt-8 max-w-xl">
            <label className="flex items-center gap-3 rounded-xl border-2 border-[#7cffb2]/40 px-4 py-3 transition focus-within:border-[#7cffb2] focus-within:bg-[#7cffb2]/[.06]">
              <span className="text-2xl font-bold opacity-70 sm:text-3xl">{'>'}</span>
              <input
                ref={inputRef}
                value={cmd}
                onChange={(e) => { setCmd(e.target.value); setErr('') }}
                maxLength={24}
                placeholder={T.namePh}
                aria-label={T.nameQ}
                autoComplete="given-name"
                enterKeyHint="next"
                className="min-w-0 flex-1 bg-transparent text-2xl font-bold text-[#c9ffe2] caret-[#7cffb2] placeholder:text-[#7cffb2]/30 focus:outline-none sm:text-4xl"
              />
            </label>
            {err && <p className="mt-2 text-sm text-[#ff9b9b]" role="alert">{err}</p>}
            <button type="submit" disabled={cmd.trim().length < 2} className="crt-opt mt-5 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 font-bold disabled:opacity-40" aria-pressed="true">
              {T.next} <CornerDownLeft className="size-4" />
            </button>
          </form>
        ) : (
          <div className={cn('mt-5 grid gap-2 sm:mt-6 sm:gap-3', cols)}>
            {opts.map((o, i) => {
              const wrong = step === 'q' && picked === i && i !== correctAnswer?.answer
              return (
                <motion.button
                  key={`${step}-${qi}-${o.id}`}
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * i + 0.15 }}
                  onClick={() => choose(o.id)}
                  aria-pressed={isOn(o.id) && !wrong}
                  className={cn('crt-opt flex items-center gap-3 rounded-xl px-3 py-2.5 text-left sm:px-4 sm:py-3', step === 'grade' && 'flex-col justify-center gap-0 py-3 text-center', wrong && 'is-wrong')}
                >
                  {step !== 'grade' && <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-current/40 text-xs font-bold opacity-80">{i + 1}</span>}
                  {o.icon && step !== 'grade' && <span className="shrink-0 text-lg [text-shadow:none]" aria-hidden>{o.icon}</span>}
                  <span className="min-w-0">
                    <span className={cn('block font-bold', step === 'grade' ? 'text-2xl sm:text-3xl' : 'text-sm sm:text-base')}>{o.label}</span>
                    {o.sub && <span className="block text-[11px] opacity-60 sm:text-xs">{o.sub}</span>}
                  </span>
                </motion.button>
              )
            })}
          </div>
        )}

        {step === 'q' && picked !== null && correctAnswer && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl border-2 border-dashed border-[#7cffb2]/30 p-3 text-sm">
            <p className="font-bold">{picked === correctAnswer.answer ? T.right : T.wrong.replace('{a}', correctAnswer.options[correctAnswer.answer])}</p>
            <p className="mt-1 opacity-70">{correctAnswer.explain}</p>
            <button onClick={nextQuestion} className="crt-opt mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 font-bold" aria-pressed="true">
              {T.next} <CornerDownLeft className="size-4" />
            </button>
          </motion.div>
        )}
        {step === 'subj' && subjects.length > 0 && (
          <button onClick={() => go('goal')} className="crt-opt mt-4 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 font-bold" aria-pressed="true">
            {T.next} <CornerDownLeft className="size-4" />
          </button>
        )}
      </div>
    )
  }

  return (
    <main className="relative min-h-[100svh] overflow-hidden bg-[#0a0f0c] text-white">
      {/* Комната: свечение экрана, сетка пола */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_40%,rgba(14,154,87,.35),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-[linear-gradient(rgba(124,255,178,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(124,255,178,.07)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:linear-gradient(to_top,black,transparent)] [transform:perspective(500px)_rotateX(55deg)] origin-bottom" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link to="/" className="font-display text-lg font-black tracking-tight">Re<span className="text-mint">Teach</span></Link>
        {/* Прогресс онбординга */}
        <div className="hidden flex-1 justify-center gap-1.5 sm:flex" aria-hidden>
          {BAR.map((s, i) => (
            <span key={s} className={cn('h-1.5 w-8 rounded-full transition-colors duration-500', i <= barIndex ? 'bg-mint shadow-[0_0_10px_#7cffb2]' : 'bg-white/15')} />
          ))}
        </div>
        {!user && (
          <p className="text-sm text-white/50">
            <span className="hidden sm:inline">{T.haveAcc} </span>
            <Link to="/login" className="font-semibold text-mint hover:underline">{T.login}</Link>
          </p>
        )}
        {user && <Link to="/app" className="text-sm font-semibold text-white/60 hover:text-white">✕</Link>}
      </header>

      <div className="relative z-10 mx-auto max-w-[940px] px-3 pt-2 pb-8 sm:px-6 sm:pt-16">
        <RetroTv
          sound={sound}
          onSound={() => { setSound((x) => !x); if (sound) stopSpeaking() }}
          soundLabel={T.sound}
          screenClassName="h-[calc(100svh-190px)] min-h-[440px] sm:h-[min(600px,calc(100svh-230px))] sm:min-h-[480px]"
          footer={
            step !== 'analyze' && step !== 'name' && (
              <form onSubmit={submit} className="flex items-center gap-2 border-t-2 border-dashed border-[#7cffb2]/20 px-4 py-3 sm:px-6">
                <span className="font-bold opacity-80">{'>'}</span>
                <input
                  ref={inputRef}
                  value={cmd}
                  onChange={(e) => { setCmd(e.target.value); setErr('') }}
                  maxLength={60}
                  placeholder={step === 'boot' || (step === 'q' && picked !== null) || step === 'result' ? 'Enter ↵' : T.cmdPh}
                  aria-label={title || T.cmdPh}
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent text-base text-[#c9ffe2] caret-[#7cffb2] placeholder:text-[#7cffb2]/30 focus:outline-none sm:text-lg"
                />
                {err && <span className="text-sm text-[#ff9b9b]" role="alert">{err}</span>}
                <button type="submit" className="flex items-center gap-1 rounded-md border border-[#7cffb2]/40 px-2 py-1 text-xs opacity-80 hover:opacity-100" aria-label="Enter">
                  Enter <CornerDownLeft className="size-3.5" />
                </button>
              </form>
            )
          }
        >
          {/* Верхняя строка экрана: назад, шаг, лицо робота */}
          <div className="flex items-center gap-3 px-4 pt-3 text-xs sm:px-6 sm:pt-4">
            {history.length > 0 && step !== 'analyze' ? (
              <button onClick={back} className="inline-flex items-center gap-1 opacity-60 hover:opacity-100"><ArrowLeft className="size-3.5" /> {T.back}</button>
            ) : <span className="opacity-50">RETEACH OS</span>}
            <span className="flex-1" />
            {barIndex >= 0 && <span className="tracking-widest opacity-50">{T.step} {barIndex + 1}/{BAR.length}</span>}
            <MiniFace state={face} className="h-9 w-11 text-[#7cffb2] sm:h-11 sm:w-14" />
          </div>
          <div className="crt-scroll min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-5 sm:px-10 sm:pt-4">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${step}-${qi}`}
                initial={{ opacity: 0, filter: 'blur(4px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(4px)' }}
                transition={{ duration: 0.25 }}
                className="flex min-h-full flex-col"
              >
                {body}
              </motion.div>
            </AnimatePresence>
          </div>
        </RetroTv>
        <p className="mt-5 hidden text-center text-sm text-white/35 sm:block">⌨ {T.typeHint}</p>
      </div>
    </main>
  )
}
