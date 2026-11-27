import { motion } from 'motion/react'
import { SectionTitle } from '@/components/Section'
import { useLang } from '@/lib/i18n'

// Цвета объёмных цифр: [светлый верх, низ, «бок»]
const TONES = [
  ['#c9ffdf', '#18b866', '#0b7a43'],
  ['#ffe29a', '#ff9a1f', '#c45f00'],
  ['#d9ccff', '#8b6cff', '#5a3fd1'],
  ['#ffd0de', '#ff5c8d', '#c2265a'],
]

// «ReTeach в цифрах»: сиреневый фон, белые карточки с крупными объёмными цифрами
export function Stats() {
  const { t } = useLang()
  return (
    <section className="px-3 py-10 sm:px-4">
      <div className="mx-auto max-w-[90rem] rounded-[2.5rem] bg-[radial-gradient(800px_400px_at_20%_0%,#f4efff,transparent),linear-gradient(160deg,#efe9ff,#e2dcff_50%,#f3f0ff)] px-4 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-7xl">
          <SectionTitle className="text-center">{t.land.statsTitle}</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {t.land.stats.map(([n, label], i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 40, rotate: i % 2 ? 3 : -3 }}
                whileInView={{ opacity: 1, y: 0, rotate: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.8, delay: i * 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col items-center rounded-3xl bg-white/85 px-4 pt-4 pb-6 text-center shadow-[0_20px_50px_-30px_rgba(60,40,140,.45)]"
              >
                <span
                  className="num3d -mt-10 mb-4 text-[5.5rem] sm:-mt-14 sm:text-[8rem]"
                  style={{ '--c1': TONES[i][0], '--c2': TONES[i][1], '--c3': TONES[i][2] } as React.CSSProperties}
                >
                  {n}
                </span>
                <span className="text-sm text-fg/70">{label}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
