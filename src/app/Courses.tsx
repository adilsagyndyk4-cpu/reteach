import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { motion } from 'motion/react'
import { Search } from 'lucide-react'
import { TopicRow } from './Home'
import { GRADES, TOPICS, TOPIC_LIST, type Subject } from '@/data/topics'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'
import { stepsDone, useProgress } from '@/lib/progress'
import { cn } from '@/lib/utils'

// Курсы: предмет → класс (карточки курса с прогрессом) → список уроков
export default function Courses() {
  const { t } = useLang()
  const { user } = useAuth()
  const p = useProgress(user?.id)
  const [params, setParams] = useSearchParams()
  const last = TOPICS[p.last ?? '']
  const subject = (params.get('subject') as Subject) || last?.subject || 'math'
  const grade = Number(params.get('grade')) || last?.grade || 1
  const [q, setQ] = useState('')

  const set = (s: Subject, g: number) => setParams({ subject: s, grade: String(g) }, { replace: true })
  const s = q.trim().toLowerCase()
  const found = s ? TOPIC_LIST.filter((x) => x.name.toLowerCase().includes(s) || x.gaps.some((g) => g.toLowerCase().includes(s))) : []
  const lessons = TOPIC_LIST.filter((x) => x.subject === subject && x.grade === grade)

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">{t.app.courses}</h1>
      <p className="mt-1 mb-6 max-w-2xl text-fg/55">{t.app.coursesSub}</p>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex rounded-full bg-white p-1 ring-1 ring-fg/[.06]" role="tablist">
          {(['math', 'bio'] as Subject[]).map((x) => (
            <button key={x} role="tab" aria-selected={subject === x} onClick={() => set(x, grade)} className={cn('relative rounded-full px-5 py-2 text-sm font-semibold transition-colors', subject === x ? 'text-white' : 'text-fg/60 hover:text-fg')}>
              {subject === x && <motion.span layoutId="course-subj" className="absolute inset-0 rounded-full bg-fg" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <span className="relative z-10">{x === 'math' ? `➗ ${t.cat.math}` : `🌿 ${t.cat.bio}`}</span>
            </button>
          ))}
        </div>
        <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-full bg-white px-4 py-2.5 ring-1 ring-fg/[.06] focus-within:ring-2 focus-within:ring-phos/50 sm:max-w-sm">
          <Search className="size-4 text-fg/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.cat.search} aria-label={t.cat.search} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
      </div>

      {s ? (
        <div className="space-y-2">
          {found.map((x) => <TopicRow key={x.id} topic={x} p={p} />)}
          {!found.length && <p className="py-10 text-center text-fg/50">{t.cat.empty}</p>}
        </div>
      ) : (
        <>
          {/* Курсы по классам */}
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {GRADES.map((g) => {
              const list = TOPIC_LIST.filter((x) => x.subject === subject && x.grade === g)
              const pct = Math.round((list.reduce((a, x) => a + stepsDone(p.topics[x.id]), 0) / (list.length * 4)) * 100)
              const active = g === grade
              return (
                <button
                  key={g}
                  onClick={() => set(subject, g)}
                  aria-pressed={active}
                  className={cn(
                    'rounded-3xl p-4 text-left transition hover:-translate-y-0.5',
                    active ? 'bg-fg text-white shadow-[0_16px_40px_-20px_rgba(19,24,21,.6)]' : 'bg-white ring-1 ring-fg/[.06]',
                  )}
                >
                  <p className={cn('text-xs font-semibold', active ? 'text-white/55' : 'text-fg/45')}>{t.app.courseOf}</p>
                  <p className="font-display text-2xl font-black">{g} <span className="text-base font-bold">{t.app.grade}</span></p>
                  <p className={cn('mb-3 text-xs', active ? 'text-white/60' : 'text-fg/50')}>{list.length} {t.app.topicsN} · {list.map((x) => x.emoji).join(' ')}</p>
                  <div className={cn('h-1.5 overflow-hidden rounded-full', active ? 'bg-white/15' : 'bg-fg/10')}>
                    <div className={cn('h-full rounded-full', active ? 'bg-mint' : 'bg-phos')} style={{ width: `${pct}%` }} />
                  </div>
                </button>
              )
            })}
          </div>

          <h2 className="mb-3 font-display text-xl font-extrabold">
            {subject === 'math' ? t.cat.math : t.cat.bio} · {grade} {t.app.grade}
          </h2>
          <div className="space-y-2">
            {lessons.map((x, i) => <TopicRow key={x.id} topic={x} p={p} index={i} />)}
          </div>
        </>
      )}
    </div>
  )
}
