import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link } from 'react-router'
import { Dices, Search, Star } from 'lucide-react'
import { GRADES, TOPIC_LIST, type Subject, type Topic } from '@/data/topics'
import { useLang } from '@/lib/i18n'
import { stars, type Progress } from '@/lib/progress'
import { cn } from '@/lib/utils'

/** Три звезды прогресса темы */
export function Stars({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn('inline-flex gap-0.5', className)} aria-label={`${n}/3`}>
      {[0, 1, 2].map((i) => (
        <Star key={i} className={cn('size-4', i < n ? 'fill-[#ffc23d] text-[#ffc23d]' : 'text-fg/15')} />
      ))}
    </span>
  )
}

// Цвета карточек по предметам
const TONE: Record<Subject, string> = {
  math: 'bg-[#eef3ff] hover:bg-[#e2eaff]',
  bio: 'bg-[#eaf8ef] hover:bg-[#dcf3e5]',
}

interface Props {
  current?: string
  progress?: Progress
  onPick?: (id: string) => void // в кабинете — выбрать тему; без него карточки ведут на /app/topic/:id
  compact?: boolean // на главной: без поиска и звёзд
}

// Каталог тем: предмет, класс, поиск, случайная тема
export function Catalog({ current, progress, onPick, compact }: Props) {
  const { t } = useLang()
  const [subject, setSubject] = useState<Subject>(() => (current && TOPIC_LIST.find((x) => x.id === current)?.subject) || 'math')
  const [grade, setGrade] = useState<number | null>(null)
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return TOPIC_LIST.filter((x) => (s ? x.name.toLowerCase().includes(s) || x.gaps.some((g) => g.toLowerCase().includes(s)) : x.subject === subject && (grade === null || x.grade === grade)))
  }, [subject, grade, q])

  function random() {
    const pool = list.length ? list : TOPIC_LIST
    const pick = pool[Math.floor(Math.random() * pool.length)]
    onPick?.(pick.id)
  }

  const chip = (active: boolean) =>
    cn('rounded-full px-4 py-2 text-sm font-semibold transition', active ? 'bg-fg text-white' : 'bg-white text-fg/70 hover:text-fg')

  return (
    <div className="rounded-[2rem] bg-soft p-4 sm:p-6">
      {/* Фильтры */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex rounded-full bg-white p-1" role="tablist">
          {(['math', 'bio'] as Subject[]).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={subject === s && !q}
              onClick={() => { setSubject(s); setQ('') }}
              className={cn('relative rounded-full px-4 py-2 text-sm font-semibold transition-colors', subject === s && !q ? 'text-white' : 'text-fg/70 hover:text-fg')}
            >
              {subject === s && !q && <motion.span layoutId={`subj-${compact ? 'l' : 'a'}`} className="absolute inset-0 rounded-full bg-fg" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <span className="relative z-10">{s === 'math' ? `➗ ${t.cat.math}` : `🌿 ${t.cat.bio}`}</span>
            </button>
          ))}
        </div>
        {!compact && (
          <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-full bg-white px-4 py-2 focus-within:ring-2 focus-within:ring-phos/50">
            <Search className="size-4 text-fg/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.cat.search} aria-label={t.cat.search} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </label>
        )}
        {onPick && (
          <button onClick={random} className="inline-flex items-center gap-2 rounded-full border-2 border-fg bg-white px-4 py-1.5 text-sm font-semibold transition hover:bg-fg hover:text-white">
            <Dices className="size-4" /> {t.cat.random}
          </button>
        )}
      </div>

      {!q && (
        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => setGrade(null)} className={chip(grade === null)}>{t.cat.all}</button>
          {GRADES.map((g) => (
            <button key={g} onClick={() => setGrade(g)} className={cn(chip(grade === g), 'shrink-0 whitespace-nowrap')}>
              {g} {t.cat.grade}
            </button>
          ))}
        </div>
      )}

      {/* Карточки тем */}
      <motion.div layout className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {list.map((x) => (
            <motion.div key={x.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.2 }}>
              <Card topic={x} active={x.id === current} n={stars(progress?.topics[x.id])} onPick={onPick} compact={compact} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {list.length === 0 && <p className="py-10 text-center text-fg/50">{t.cat.empty}</p>}
    </div>
  )
}

function Card({ topic: x, active, n, onPick, compact }: { topic: Topic; active: boolean; n: number; onPick?: (id: string) => void; compact?: boolean }) {
  const { t } = useLang()
  const body = (
    <>
      <div className="mb-3 flex items-start justify-between gap-2">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm" aria-hidden>{x.emoji}</span>
        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-fg/60">{x.grade} {t.cat.grade}</span>
      </div>
      <p className="mb-1 font-semibold leading-snug">{x.name}</p>
      <p className="line-clamp-2 text-xs text-fg/50">{x.gaps.join(' · ')}</p>
      {!compact && (
        <div className="mt-3 flex items-center justify-between">
          <Stars n={n} />
          {active && <span className="rounded-full bg-phos px-2 py-0.5 text-[11px] font-bold text-white">{t.cat.current}</span>}
        </div>
      )}
    </>
  )
  const cls = cn('block h-full w-full rounded-3xl p-4 text-left transition hover:-translate-y-0.5', TONE[x.subject], active && 'ring-2 ring-phos')
  return onPick ? (
    <button type="button" onClick={() => onPick(x.id)} className={cls} aria-pressed={active}>{body}</button>
  ) : (
    <Link to={`/app/topic/${x.id}`} className={cls}>{body}</Link>
  )
}
