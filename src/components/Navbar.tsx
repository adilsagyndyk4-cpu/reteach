import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useLocation } from 'react-router'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { useLang, type Lang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const LANGS: Lang[] = ['ru', 'kz', 'en']

// Верхняя панель в стиле онлайн-школы: белая полоса, логотип, тёмная кнопка-«таблетка» меню,
// справа — язык, «Войти» с обводкой и чёрная кнопка. При прокрутке появляется тень.
export function Navbar() {
  const { t, lang, setLang } = useLang()
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // На главной — якоря, на других страницах — ссылки на якоря главной
  const home = pathname === '/' ? '' : '/'
  const links = [[`${home}#how`, t.nav.how], [`${home}#app`, t.nav.demo], [`${home}#why`, t.nav.why], [`${home}#faq`, 'FAQ']] as const
  const primary = user ? { to: '/app', label: t.auth.cabinet } : { to: '/login?mode=register', label: t.land.try }

  return (
    <header className={cn('fixed inset-x-0 top-0 z-50 bg-white/90 backdrop-blur-md transition-shadow', scrolled && 'shadow-[0_6px_24px_-12px_rgba(19,24,21,.18)]')}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:h-[72px] sm:px-6" aria-label="Главное меню">
        <Link to="/" className="mr-2 font-display text-xl font-black tracking-tight sm:text-2xl">
          Re<span className="text-phos">Teach</span>
        </Link>

        {/* Тёмная «таблетка» с меню, как у онлайн-школ */}
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center gap-2 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-white transition hover:bg-fg/85 lg:hidden"
        >
          {open ? <X className="size-4" /> : <Menu className="size-4" />} Меню
        </button>

        <div className="hidden items-center gap-1 text-sm font-medium lg:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="rounded-full px-4 py-2 text-fg/70 transition hover:bg-soft hover:text-fg">
              {label}
            </a>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden rounded-full bg-soft p-1 text-xs sm:flex" role="group" aria-label="Язык">
            {LANGS.map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={cn('rounded-full px-2.5 py-1 font-semibold uppercase transition', lang === l ? 'bg-white text-fg shadow-sm' : 'text-fg/45 hover:text-fg')}
              >
                {l}
              </button>
            ))}
          </div>

          {user ? (
            <div className="hidden items-center gap-1 sm:flex">
              <span className="flex size-9 items-center justify-center rounded-full bg-mint font-bold text-fg" title={user.email}>
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <button onClick={logout} className="rounded-full p-2 text-fg/50 hover:bg-soft hover:text-fg" aria-label={t.auth.logout} title={t.auth.logout}>
                <LogOut className="size-4" />
              </button>
            </div>
          ) : (
            <Link to="/login" className="hidden rounded-full border-2 border-sun px-4 py-1.5 text-sm font-semibold transition hover:bg-sun/10 sm:inline-block">
              {t.auth.signIn}
            </Link>
          )}
          <Link to={primary.to} className="hidden rounded-full bg-fg px-5 py-2 text-sm font-semibold text-white transition hover:bg-fg/85 md:inline-block">
            {primary.label}
          </Link>
        </div>
      </nav>

      {/* Выпадающее меню (телефон и планшет) */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mx-3 mb-3 flex flex-col gap-1 rounded-3xl bg-soft p-3 lg:hidden"
          >
            {links.map(([href, label]) => (
              <a key={href} href={href} onClick={() => setOpen(false)} className="rounded-2xl px-4 py-3 font-medium hover:bg-white">
                {label}
              </a>
            ))}
            <div className="flex gap-1 px-2 py-2 sm:hidden">
              {LANGS.map((l) => (
                <button key={l} onClick={() => setLang(l)} className={cn('rounded-full px-3 py-1 text-xs font-semibold uppercase', lang === l ? 'bg-fg text-white' : 'bg-white text-fg/60')}>
                  {l}
                </button>
              ))}
            </div>
            <Link to={primary.to} onClick={() => setOpen(false)} className="rounded-full bg-fg px-4 py-3 text-center font-semibold text-white">
              {primary.label}
            </Link>
            {user ? (
              <button onClick={() => { logout(); setOpen(false) }} className="rounded-full px-4 py-3 text-fg/60 hover:bg-white">
                {t.auth.logout}
              </button>
            ) : (
              <Link to="/login" onClick={() => setOpen(false)} className="rounded-full border-2 border-sun px-4 py-2.5 text-center font-semibold">
                {t.auth.signIn}
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
