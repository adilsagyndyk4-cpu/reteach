import { motion } from 'motion/react'
import { Link } from 'react-router'
import { ArrowRight, Lock } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'

// Секция «Демо» на главной: размытое превью интерфейса и замок.
// Само демо доступно на /app после входа.
export function DemoTeaser() {
  const { t } = useLang()
  const { user } = useAuth()

  return (
    <section id="app" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden rounded-[2rem] bg-soft p-4 sm:p-6"
      >
        {/* Превью: ТВ, чат и карта — нарочно размыто */}
        <div className="pointer-events-none grid gap-4 opacity-70 blur-[3px] select-none md:grid-cols-[220px_1fr_200px]" aria-hidden>
          <div className="rounded-3xl bg-white p-4"><TvAvatar state="thinking" /></div>
          <div className="space-y-3 rounded-3xl bg-white p-4">
            <div className="h-12 w-3/4 rounded-2xl bg-fg/10" />
            <div className="ml-auto h-16 w-2/3 rounded-2xl bg-phos/70" />
            <div className="h-10 w-1/2 rounded-2xl bg-fg/10" />
            <div className="ml-auto h-10 w-1/3 rounded-2xl bg-phos/70" />
          </div>
          <div className="space-y-4 rounded-3xl bg-white p-4">
            {[90, 55, 20, 70].map((w, i) => (
              <div key={i} className="h-2 rounded-full bg-fg/10"><div className="h-full rounded-full bg-ok" style={{ width: `${w}%` }} /></div>
            ))}
          </div>
        </div>

        {/* Замок поверх превью */}
        <div className="absolute inset-0 flex items-center justify-center bg-soft/40 p-6">
          <div className="max-w-md text-center">
            <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-fg text-white shadow-xl">
              <Lock className="size-6" />
            </span>
            <h2 className="mb-2 font-display text-2xl font-extrabold sm:text-3xl">{user ? t.auth.appSub : t.auth.locked}</h2>
            {!user && <p className="mb-6 text-fg/60">{t.auth.lockedSub}</p>}
            <div className="flex flex-wrap justify-center gap-3">
              <Link to={user ? '/app' : '/login?mode=register'} className="group inline-flex items-center gap-2 rounded-full bg-fg px-6 py-3 font-semibold text-white hover:bg-fg/85">
                {user ? t.auth.cabinet : t.auth.submitRegister} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              {!user && (
                <Link to="/login" className="rounded-full border-2 border-fg bg-white px-6 py-2.5 font-semibold hover:bg-fg hover:text-white">
                  {t.auth.signIn}
                </Link>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  )
}
