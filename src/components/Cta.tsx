import { motion } from 'motion/react'
import { Link } from 'react-router'
import { TvAvatar } from '@/components/TvAvatar'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'

// Финальный призыв: тёпло-жёлтый градиентный блок, слева текст и кнопка, справа влюблённый ТВ
export function Cta() {
  const { t } = useLang()
  const { user } = useAuth()
  return (
    <section className="px-3 py-10 sm:px-4">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="relative mx-auto grid max-w-[90rem] items-center gap-8 overflow-hidden rounded-[2.5rem] bg-[linear-gradient(110deg,#ffe46b_0%,#ffc23d_45%,#ff9a1f_100%)] px-6 py-14 sm:px-14 md:grid-cols-[1.3fr_1fr]"
      >
        <div>
          <h2 className="mb-4 font-display text-3xl leading-tight font-black uppercase sm:text-5xl">{t.cta.title}</h2>
          <p className="mb-8 max-w-lg text-fg/75">{t.cta.sub}</p>
          <Link to={user ? '/app' : '/login?mode=register'} className="inline-block rounded-full bg-fg px-8 py-4 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-fg/85">
            {user ? t.auth.cabinet : t.land.try}
          </Link>
        </div>
        <motion.div animate={{ y: [0, -12, 0], rotate: [-2, 2, -2] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }} className="mx-auto w-48 sm:w-64">
          <TvAvatar state="love" className="drop-shadow-[0_30px_40px_rgba(120,60,0,.3)]" />
        </motion.div>
      </motion.div>
    </section>
  )
}
