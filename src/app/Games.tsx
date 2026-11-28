import { Link, useSearchParams } from 'react-router'
import { motion } from 'motion/react'
import { Play, Trophy } from 'lucide-react'
import { GRADES, TOPICS, type Subject } from '@/data/topics'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'
import { useProgress, type Progress } from '@/lib/progress'
import { cn } from '@/lib/utils'

export type GameId = 'tf' | 'match' | 'blitz' | 'mental'

/** Оформление карточек игр: эмодзи и цвет */
export const GAME_META: Record<GameId, { emoji: string; bg: string; ring: string }> = {
  tf: { emoji: '⚖️', bg: 'bg-[linear-gradient(150deg,#e9fbf1,#c9f3dc)]', ring: 'ring-[#9fe6bf]' },
  match: { emoji: '🧩', bg: 'bg-[linear-gradient(150deg,#eef3ff,#d6e0ff)]', ring: 'ring-[#b4c4ff]' },
  blitz: { emoji: '⚡', bg: 'bg-[linear-gradient(150deg,#fff7df,#ffe7a8)]', ring: 'ring-[#ffd66b]' },
  mental: { emoji: '🧮', bg: 'bg-[linear-gradient(150deg,#f4efff,#e1d6ff)]', ring: 'ring-[#c8b6ff]' },
}

/**
 * Карточки игр. Если передан topic — игры по этой теме,
 * иначе по фильтру (query) — например «?subject=bio&grade=5».
 */
export function GameCards({ p, topic, query = '' }: { p: Progress; topic?: string; query?: string }) {
  const { t } = useLang()
  const T = topic ? TOPICS[topic] : undefined
  // Устный счёт — только для математики
  const bio = T ? T.subject !== 'math' : query.includes('subject=bio')
  const ids: GameId[] = bio ?['tf', 'match', 'blitz'] : ['tf', 'match', 'blitz', 'mental']
  const qs = topic ? `?topic=${topic}` : query

  return (
    <div className={cn('grid gap-3 sm:grid-cols-2', ids.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
      {ids.map((id, i) => {
        const [title, desc] = t.app.gamesList[id]
        const m = GAME_META[id]
        const best = p.games[id]
        return (
          <motion.div key={id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Link
              to={`/app/games/${id}${qs}`}
              className={cn('group flex h-full flex-col rounded-3xl p-5 ring-1 transition hover:-translate-y-1 hover:shadow-[0_18px_40px_-22px_rgba(19,24,21,.45)]', m.bg, m.ring)}
            >
              <span className="flex size-14 items-center justify-center rounded-2xl bg-white text-3xl shadow-sm transition group-hover:scale-110 group-hover:-rotate-6" aria-hidden>{m.emoji}</span>
              <p className="mt-4 font-display text-lg font-extrabold">{title}</p>
              <p className="mt-1 flex-1 text-sm text-fg/60">{desc}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-white">
                  <Play className="size-3.5 fill-current" /> {t.app.play}
                </span>
                {best ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-fg/60"><Trophy className="size-3.5" /> {best}</span>
                ) : null}
              </div>
            </Link>
          </motion.div>
        )
      })}
    </div>
  )
}

// Игровой центр: фильтр по предмету и классу + карточки игр
export default function Games() {
  const { t } = useLang()
  const { user } = useAuth()
  const p = useProgress(user?.id)
  const [params, setParams] = useSearchParams()
  const subject = (params.get('subject') as Subject | null) ?? ''
  const grade = params.get('grade') ?? ''

  const set = (s: string, g: string) => {
    const next: Record<string, string> = {}
    if (s) next.subject = s
    if (g) next.grade = g
    setParams(next, { replace: true })
  }
  const query = params.toString() ? `?${params.toString()}` : ''

  const pill = (active: boolean) =>
    cn('rounded-full px-4 py-2 text-sm font-semibold transition', active ? 'bg-fg text-white' : 'bg-white text-fg/60 ring-1 ring-fg/[.06] hover:text-fg')

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">{t.app.gamesTitle}</h1>
      <p className="mt-1 mb-6 max-w-2xl text-fg/55">{t.app.gamesSub}</p>

      <div className="mb-3 flex flex-wrap gap-2">
        <button className={pill(!subject)} onClick={() => set('', grade)}>{t.cat.all}</button>
        <button className={pill(subject === 'math')} onClick={() => set('math', grade)}>➗ {t.cat.math}</button>
        <button className={pill(subject === 'bio')} onClick={() => set('bio', grade)}>🌿 {t.cat.bio}</button>
      </div>
      <div className="mb-6 flex flex-wrap gap-1.5">
        <button className={pill(!grade)} onClick={() => set(subject, '')}>1–8</button>
        {GRADES.map((g) => (
          <button key={g} className={cn(pill(grade === String(g)), 'min-w-10 px-3')} onClick={() => set(subject, String(g))}>{g}</button>
        ))}
      </div>

      <GameCards p={p} query={query} />
    </div>
  )
}
