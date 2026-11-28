import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useAnimate } from 'motion/react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import type { Emotion } from '@/components/tv/states'
import { AuthFail, IS_DEMO_AUTH, useAuth } from '@/lib/auth'
import { getProfile } from '@/lib/profile'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/**
 * Страница входа/регистрации. Телевизор реагирует на форму:
 * слушает, пока вводишь email, закрывает глаза на пароле, грустит при ошибке, влюбляется при успехе.
 */
export default function Login() {
  const { t } = useLang()
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const mode = params.get('mode') === 'register' ? 'register' : 'login'
  const from = (location.state as { from?: string } | null)?.from || '/app'

  // Имя уже назвали роботу в онбординге — подставляем его
  const [name, setName] = useState(() => (location.state as { name?: string } | null)?.name ?? getProfile()?.name ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [mood, setMood] = useState<Emotion>('idle')
  const [formRef, animate] = useAnimate<HTMLFormElement>()

  if (user && !busy) return <Navigate to={from} replace />

  const switchMode = () => {
    // Регистрация без знакомства: сначала видео «о нас» → знакомство → обратно сюда
    if (mode === 'login' && !getProfile()) return navigate('/intro')
    setParams(mode === 'login' ? { mode: 'register' } : {}, { replace: true, state: location.state })
    setError('')
    setMood('idle')
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMood('thinking')
    try {
      if (mode === 'register') await register(name, email, password)
      else await login(email, password)
      setMood('love')
      setTimeout(() => navigate(from, { replace: true }), 700) // даём увидеть «любовь» на экране
    } catch (err) {
      const code = err instanceof AuthFail ? err.code : 'network'
      setError(t.auth.errors[code])
      setMood(code === 'invalid' ? 'sad' : 'confused')
      animate(formRef.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.4 }) // «нет-нет» формой
      setBusy(false)
    }
  }

  const field = 'w-full rounded-2xl border border-fg/10 bg-soft px-4 py-3 outline-none transition focus:border-phos focus:ring-4 focus:ring-mint/40'

  return (
    <main className="relative grid min-h-[100svh] overflow-hidden md:grid-cols-2">
      {/* Левая половина: персонаж на мятном фоне */}
      <div className="relative hidden items-center justify-center m-3 rounded-[2.5rem] bg-[linear-gradient(140deg,#d9fbe8,#e6f1ff_50%,#efe8ff)] md:flex">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(0,0,0,.045)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,.045)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <motion.div animate={{ y: [0, -12, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }} className="relative w-[min(380px,70%)]">
          <TvAvatar state={mood} className="drop-shadow-[0_30px_40px_rgba(20,30,25,.18)]" />
          <AnimatePresence>
            {mood === 'sleeping' && (
              <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass absolute -top-4 right-0 rounded-full px-3 py-1 text-sm">
                {t.auth.peek}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Правая половина: форма */}
      <div className="flex items-center justify-center px-5 py-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="w-full max-w-sm">
          <Link to="/" className="mb-10 inline-flex items-center gap-2 text-sm text-fg/50 hover:text-fg">
            <ArrowLeft className="size-4" /> {t.auth.back}
          </Link>

          <div className="mb-6 w-24 md:hidden"><TvAvatar state={mood} /></div>

          <h1 className="mb-2 font-display text-3xl font-extrabold tracking-tight">{mode === 'login' ? t.auth.welcomeTitle : t.auth.joinTitle}</h1>
          <p className="mb-8 text-fg/55">{mode === 'login' ? t.auth.welcomeSub : t.auth.joinSub}</p>

          <form ref={formRef} onSubmit={submit} onInput={() => setError('')} className="space-y-4" noValidate>
            {mode === 'register' && (
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">{t.auth.name}</span>
                <input className={field} value={name} onChange={(e) => setName(e.target.value)} onFocus={() => setMood('neutral')} autoComplete="name" />
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">{t.auth.email}</span>
              <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} onFocus={() => setMood('listening')} autoComplete="email" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">{t.auth.password}</span>
              <input
                className={field}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setMood('sleeping')}
                onBlur={() => setMood('neutral')}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </label>

            <AnimatePresence>
              {error && (
                <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="rounded-xl bg-pink/10 px-4 py-2.5 text-sm text-pink" role="alert">
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <button disabled={busy} className={cn('shine flex w-full items-center justify-center gap-2 rounded-full bg-fg py-3.5 font-semibold text-white transition', busy && 'opacity-70')}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {mode === 'login' ? t.auth.submitLogin : t.auth.submitRegister}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-fg/55">
            {mode === 'login' ? t.auth.noAccount : t.auth.haveAccount}{' '}
            <button onClick={switchMode} className="font-semibold text-phos hover:underline">
              {mode === 'login' ? t.auth.register : t.auth.login}
            </button>
          </p>
          {IS_DEMO_AUTH && <p className="mt-8 text-center text-xs text-fg/35">{t.auth.demoNote}</p>}
        </motion.div>
      </div>
    </main>
  )
}
