import { Link, Navigate, useSearchParams } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, Flame, Sparkles, Trophy, Zap } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import { Ring } from './AppShell'
import { GameCards } from './Games'
import { DEFAULT_TOPIC, TOPICS, TOPIC_LIST, type Subject, type Topic } from '@/data/topics'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'
import { isDone, level, stepsDone, streak, today, useProgress, week, XP_PER_LEVEL, type Progress } from '@/lib/progress'
import { cn } from '@/lib/utils'
import { dailyGoalFor, useProfile } from '@/lib/profile'

/** Следующие темы: сначала незаконченные рядом с последней, потом остальные */
function recommend(p: Progress, n = 3): Topic[] {
  const last = TOPICS[p.last ?? ''] ?? TOPICS[DEFAULT_TOPIC]
  const open = TOPIC_LIST.filter((x) => !isDone(p.topics[x.id]) && x.id !== p.last)
  return open.sort((a, b) => score(a) - score(b)).slice(0, n)
  function score(x: Topic) { return (x.subject === last.subject ? 0 : 10) + Math.abs(x.grade - last.grade) }
}

/** Карточка темы: строка урока с прогрессом шагов */
export function TopicRow({ topic: x, p, index }: { topic: Topic; p: Progress; index?: number }) {
  const { t } = useLang()
  const n = stepsDone(p.topics[x.id])
  return (
    <Link to={`/app/topic/${x.id}`} className="group flex items-center gap-4 rounded-2xl bg-white p-3 pr-4 ring-1 ring-fg/[.06] transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_-18px_rgba(19,24,21,.35)]">
      <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl', x.subject === 'math' ? 'bg-[#eef3ff]' : 'bg-[#eaf8ef]')} aria-hidden>{x.emoji}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-fg/45">
          {index !== undefined ? `${index + 1}. ` : ''}{x.subject === 'math' ? t.cat.math : t.cat.bio} · {x.grade} {t.app.grade}
        </p>
        <p className="truncate font-semibold">{x.name}</p>
        <div className="mt-1.5 flex gap-1">
          {[0, 1, 2, 3].map((i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < n ? 'bg-phos' : 'bg-fg/10')} />)}
        </div>
      </div>
      <ArrowRight className="size-5 shrink-0 text-fg/30 transition group-hover:translate-x-1 group-hover:text-phos" />
    </Link>
  )
}

// Главная ученика: продолжить урок, цель дня, неделя, рекомендации, прогресс по предметам
export default function Home() {
  const { t } = useLang()
  const { user } = useAuth()
  const p = useProgress(user?.id)
  const [params] = useSearchParams()
  const profile = useProfile(user?.id)
  const DAILY_GOAL = dailyGoalFor(profile)
  // Персональный план из онбординга (если его нет — общие рекомендации)
  const plan = (profile?.plan ?? []).map((id) => TOPICS[id]).filter(Boolean)
  const nextInPlan = plan.find((x) => !isDone(p.topics[x.id]))

  // Старые ссылки вида /app?topic=photo ведут в новый урок
  const legacy = params.get('topic')
  if (legacy && TOPICS[legacy]) return <Navigate to={`/app/topic/${legacy}`} replace />

  const cont = TOPICS[p.last ?? ''] ?? nextInPlan ?? TOPICS[DEFAULT_TOPIC]
  const contSteps = stepsDone(p.topics[cont.id])
  const todayXp = p.daily[today()] ?? 0
  const days = week(p)
  const maxDay = Math.max(DAILY_GOAL, ...days.map((d) => d.xp))
  const fmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' })

  const subj = (s: Subject) => {
    const list = TOPIC_LIST.filter((x) => x.subject === s)
    const done = list.reduce((a, x) => a + stepsDone(p.topics[x.id]), 0)
    return { pct: Math.round((done / (list.length * 4)) * 100), done: list.filter((x) => isDone(p.topics[x.id])).length, total: list.length }
  }

  return (
    <div className="space-y-6">
      {/* Приветствие + «Продолжить» */}
      <section className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,#0f1a14_0%,#163d29_60%,#0e9a57_140%)] p-6 text-white sm:p-8"
        >
          <div className="relative z-10 max-w-md">
            <p className="text-sm text-white/60">{t.auth.hello}, {profile?.name || user?.name}! 👋</p>
            <p className="mt-4 text-xs font-semibold tracking-wide text-mint uppercase">{p.last ? t.app.continue : t.app.startFirst}</p>
            <h1 className="mt-1 font-display text-2xl leading-tight font-extrabold sm:text-3xl">{cont.emoji} {cont.name}</h1>
            <p className="mt-1 text-sm text-white/60">{cont.subject === 'math' ? t.cat.math : t.cat.bio} · {cont.grade} {t.app.grade}</p>
            <div className="mt-5 flex max-w-xs items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
                <motion.div className="h-full rounded-full bg-mint" initial={{ width: 0 }} animate={{ width: `${contSteps * 25}%` }} transition={{ duration: 0.8 }} />
              </div>
              <span className="text-xs text-white/70">{contSteps}/4</span>
            </div>
            <Link to={`/app/topic/${cont.id}`} className="mt-6 inline-flex items-center gap-2 rounded-full bg-mint px-6 py-3 font-semibold text-fg transition hover:-translate-y-0.5 hover:bg-white">
              {p.last ? t.app.continue : t.app.startFirst} <ArrowRight className="size-4" />
            </Link>
          </div>
          <TvAvatar state="wink" className="absolute right-6 bottom-4 hidden w-52 opacity-95 sm:block" />
        </motion.div>

        {/* Цель дня */}
        <div className="flex flex-col rounded-[2rem] bg-white p-6 ring-1 ring-fg/[.06]">
          <p className="font-semibold">{t.app.goal}</p>
          <div className="mt-4 flex items-center gap-5">
            <Ring value={todayXp / DAILY_GOAL} size={104} stroke={10}>
              <span className="text-center">
                <span className="block font-display text-2xl font-black">{todayXp}</span>
                <span className="text-[11px] font-medium text-fg/45">/ {DAILY_GOAL} XP</span>
              </span>
            </Ring>
            <p className="text-sm text-fg/60">{todayXp >= DAILY_GOAL ? t.app.goalDone : <>🎯 <b>{DAILY_GOAL - todayXp} XP</b></>}</p>
          </div>
          {/* Неделя */}
          <p className="mt-6 mb-2 text-xs font-semibold text-fg/45">{t.app.week}</p>
          <div className="mt-auto flex h-24 items-end gap-2">
            {days.map((d, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <motion.div
                  className={cn('w-full rounded-lg', d.xp >= DAILY_GOAL ? 'bg-phos' : d.xp > 0 ? 'bg-mint' : 'bg-fg/10')}
                  initial={{ height: 4 }} animate={{ height: Math.max(4, (d.xp / maxDay) * 72) }} transition={{ duration: 0.6, delay: i * 0.04 }}
                  title={`${d.xp} XP`}
                />
                <span className={cn('text-[10px] capitalize', i === 6 ? 'font-bold text-fg' : 'text-fg/40')}>{fmt.format(d.date)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Показатели */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: Flame, label: t.dash.streak, value: streak(p.days), tone: 'bg-[#fff3e2] text-[#c45f00]' },
          { icon: Sparkles, label: t.dash.level, value: level(p.xp), tone: 'bg-[#f1ecff] text-[#5a3fd1]', sub: `${p.xp % XP_PER_LEVEL}/${XP_PER_LEVEL} XP` },
          { icon: Zap, label: t.dash.xp, value: p.xp, tone: 'bg-[#eef3ff] text-[#4a5bd4]' },
          { icon: Trophy, label: t.app.topicsDone, value: `${TOPIC_LIST.filter((x) => isDone(p.topics[x.id])).length}/${TOPIC_LIST.length}`, tone: 'bg-[#eaf8ef] text-phos' },
        ].map(({ icon: Icon, label, value, tone, sub }) => (
          <div key={label} className="flex items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-fg/[.06]">
            <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-2xl', tone)}><Icon className="size-5" /></span>
            <div className="min-w-0">
              <p className="font-display text-xl font-black">{value}</p>
              <p className="truncate text-xs text-fg/50">{label}{sub ? ` · ${sub}` : ''}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Следующие уроки */}
        <div>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold">{plan.length ? t.app.planTitle : t.app.next}</h2>
              {plan.length > 0 && <p className="text-sm text-fg/50">{t.app.planSub}</p>}
            </div>
            <Link to="/app/courses" className="shrink-0 text-sm font-semibold text-phos hover:underline">{t.app.allCourses} →</Link>
          </div>
          {profile && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-fg px-3 py-1 text-xs font-semibold text-white">{profile.grade} {t.app.grade}</span>
              {profile.subjects.map((s) => (
                <span key={s} className="rounded-full bg-white px-3 py-1 text-xs font-semibold ring-1 ring-fg/[.08]">
                  {s === 'math' ? `➗ ${t.cat.math}` : `🌿 ${t.cat.bio}`} · {t.app.levelLbl[profile.level[s] ?? 'mid']}
                </span>
              ))}
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold ring-1 ring-fg/[.08]">⏱ {profile.minutes} min</span>
            </div>
          )}
          <div className="space-y-2">
            {(plan.length ? plan : recommend(p)).map((x, i) => (
              <div key={x.id} className="relative">
                <TopicRow topic={x} p={p} index={plan.length ? i : undefined} />
                {profile?.weak.includes(x.id) && !isDone(p.topics[x.id]) && (
                  <span className="pointer-events-none absolute top-2 right-11 rounded-full bg-[#fff3d6] px-2 py-0.5 text-[10px] font-bold text-[#a06a00]">{t.app.weakTag}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* По предметам */}
        <div>
          <h2 className="mb-3 font-display text-xl font-extrabold">{t.app.bySubject}</h2>
          <div className="space-y-3">
            {(['math', 'bio'] as Subject[]).map((s) => {
              const r = subj(s)
              return (
                <Link key={s} to={`/app/courses?subject=${s}`} className="flex items-center gap-4 rounded-3xl bg-white p-4 ring-1 ring-fg/[.06] transition hover:-translate-y-0.5">
                  <Ring value={r.pct / 100} size={56} stroke={6} color={s === 'math' ? '#4a5bd4' : '#0e9a57'}>{r.pct}%</Ring>
                  <div>
                    <p className="font-semibold">{s === 'math' ? `➗ ${t.cat.math}` : `🌿 ${t.cat.bio}`}</p>
                    <p className="text-xs text-fg/50">{r.done}/{r.total} {t.app.topicsN} · 1–8 {t.app.grade}</p>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      {/* Игры */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold">{t.app.games}</h2>
          <Link to="/app/games" className="text-sm font-semibold text-phos hover:underline">{t.app.gamesTitle} →</Link>
        </div>
        <GameCards p={p} />
      </section>
    </div>
  )
}
