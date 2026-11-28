import { useEffect } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Flame, Gamepad2, Home, LogOut, User, Zap } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import { useAuth } from '@/lib/auth'
import { useLang, type Lang } from '@/lib/i18n'
import { level, streak, today, useProgress } from '@/lib/progress'
import { claimGuestProfile, dailyGoalFor, useProfile } from '@/lib/profile'
import { cn } from '@/lib/utils'

const LANGS: Lang[] = ['ru', 'kz', 'en']

/** Кольцо прогресса (цель дня, прогресс темы) */
export function Ring({ value, size = 44, stroke = 5, color = '#0e9a57', children }: { value: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-fg/10" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - v) }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">{children}</span>
    </span>
  )
}

// Каркас веб-приложения: слева меню (на телефоне — нижние вкладки),
// сверху — серия дней, опыт, язык и профиль. Страницы рендерятся в <Outlet/>.
export function AppShell() {
  const { t, lang, setLang } = useLang()
  const { user, logout } = useAuth()
  const p = useProgress(user?.id)
  const { pathname } = useLocation()
  const todayXp = p.daily[today()] ?? 0
  const days = streak(p.days)
  const profile = useProfile(user?.id)
  const DAILY_GOAL = dailyGoalFor(profile) // цель дня — из минут, выбранных в онбординге
  // Онбординг прошли до регистрации — переносим план в аккаунт
  useEffect(() => { if (user) claimGuestProfile(user.id) }, [user])

  const nav = [
    { to: '/app', end: true, icon: Home, label: t.app.home },
    { to: '/app/courses', icon: BookOpen, label: t.app.courses },
    { to: '/app/games', icon: Gamepad2, label: t.app.games },
    { to: '/app/profile', icon: User, label: t.app.profile },
  ]
  // «Курсы» подсвечиваем и на странице темы
  const isActive = (to: string, active: boolean) => active || (to === '/app/courses' && pathname.startsWith('/app/topic'))

  // Новичок без профиля сначала знакомится с роботом
  if (!profile) return <Navigate to="/start" replace />

  return (
    <div className="min-h-dvh bg-[#f7f8f6]">
      {/* ===== Боковое меню (компьютер) ===== */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-fg/[.07] bg-white px-4 py-6 lg:flex">
        <Link to="/app" className="mb-8 px-3 font-display text-2xl font-black tracking-tight">
          Re<span className="text-phos">Teach</span>
        </Link>
        <nav className="flex flex-col gap-1" aria-label={t.app.home}>
          {nav.map(({ to, end, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive: a }) =>
                cn(
                  'relative flex items-center gap-3 rounded-2xl px-3 py-3 font-semibold transition',
                  isActive(to, a) ? 'bg-[#e8f7ef] text-phos' : 'text-fg/60 hover:bg-soft hover:text-fg',
                )
              }
            >
              {({ isActive: a }) => (
                <>
                  {isActive(to, a) && <motion.span layoutId="side-pill" className="absolute top-2 bottom-2 left-0 w-1 rounded-full bg-phos" />}
                  <Icon className="size-5" /> {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Цель дня + робот */}
        <div className="mt-auto rounded-3xl bg-[linear-gradient(160deg,#e8f7ef,#f3fbf6)] p-4">
          <div className="flex items-center gap-3">
            <Ring value={todayXp / DAILY_GOAL} size={52} stroke={6}>{Math.min(100, Math.round((todayXp / DAILY_GOAL) * 100))}%</Ring>
            <div>
              <p className="text-sm font-bold">{t.app.goal}</p>
              <p className="text-xs text-fg/55">{todayXp} / {DAILY_GOAL} XP</p>
            </div>
          </div>
          <TvAvatar state={todayXp >= DAILY_GOAL ? 'love' : 'neutral'} className="mx-auto mt-3 w-24" />
        </div>
        <Link to="/" className="mt-3 px-3 text-sm text-fg/45 hover:text-fg">← {t.app.site}</Link>
      </aside>

      {/* ===== Верхняя панель ===== */}
      <header className="sticky top-0 z-30 border-b border-fg/[.07] bg-white/85 backdrop-blur-md lg:ml-64">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link to="/app" className="font-display text-xl font-black tracking-tight lg:hidden">
            Re<span className="text-phos">Teach</span>
          </Link>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <span className="flex items-center gap-1 rounded-full bg-[#fff3e2] px-3 py-1.5 text-sm font-bold text-[#c45f00]" title={t.dash.streak}>
              <Flame className="size-4" /> {days}
            </span>
            <span className="flex items-center gap-1 rounded-full bg-[#eef3ff] px-3 py-1.5 text-sm font-bold text-[#4a5bd4]" title={t.dash.xp}>
              <Zap className="size-4" /> {p.xp}
            </span>
            <span className="hidden rounded-full bg-[#f1ecff] px-3 py-1.5 text-sm font-bold text-[#5a3fd1] sm:inline" title={t.dash.level}>
              Lv {level(p.xp)}
            </span>
            <div className="ml-1 hidden rounded-full bg-soft p-1 text-xs md:flex" role="group" aria-label={t.app.lang}>
              {LANGS.map((l) => (
                <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={cn('rounded-full px-2.5 py-1 font-semibold uppercase transition', lang === l ? 'bg-white shadow-sm' : 'text-fg/45 hover:text-fg')}>
                  {l}
                </button>
              ))}
            </div>
            <Link to="/app/profile" className="ml-1 flex size-9 items-center justify-center rounded-full bg-mint font-bold" title={user?.email}>
              {(profile.name || user?.name || '?').slice(0, 1).toUpperCase()}
            </Link>
            <button onClick={logout} className="hidden rounded-full p-2 text-fg/45 hover:bg-soft hover:text-fg sm:block" aria-label={t.auth.logout} title={t.auth.logout}>
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      {/* ===== Страница ===== */}
      <main className="pb-24 lg:ml-64 lg:pb-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* ===== Нижние вкладки (телефон) ===== */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-fg/[.07] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden" aria-label={t.app.home}>
        {nav.map(({ to, end, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive: a }) => cn('flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold', isActive(to, a) ? 'text-phos' : 'text-fg/45')}>
            <Icon className="size-5" /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
