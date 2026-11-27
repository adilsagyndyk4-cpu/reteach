import { motion } from 'motion/react'
import { TvAvatar } from '@/components/TvAvatar'
import { SectionTitle } from '@/components/Section'
import { useLang } from '@/lib/i18n'

// Иконки-«стикеры» к карточкам аудитории: [эмодзи, градиент]
const ICONS = [['🎒', 'from-[#c9f5dc] to-[#7be3a8]'], ['🎓', 'from-[#d7e8ff] to-[#8ab8ff]'], ['🧑‍🏫', 'from-[#fff0bf] to-[#ffc94d]'], ['👪', 'from-[#ece4ff] to-[#b9a2ff]']]

// «Кому подойдёт»: светло-серые карточки по бокам, персонаж в центре
export function Audience() {
  const { t } = useLang()
  const card = (i: number) => {
    const [title, text] = t.land.aud[i]
    return (
      <motion.div
        key={i}
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.6, delay: (i % 2) * 0.1 }}
        className="flex items-start gap-4 rounded-3xl bg-soft p-5 transition-shadow hover:shadow-[0_16px_40px_-20px_rgba(19,24,21,.3)]"
      >
        <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-2xl ${ICONS[i][1]}`}>{ICONS[i][0]}</span>
        <div>
          <h3 className="font-bold">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-fg/60">{text}</p>
        </div>
      </motion.div>
    )
  }
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <SectionTitle className="mx-auto max-w-3xl text-center">{t.land.audTitle}</SectionTitle>
      <div className="grid items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <div className="grid gap-4">{card(0)}{card(1)}</div>
        <motion.div initial={{ scale: 0.8, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.8 }} className="mx-auto w-44 py-4 md:w-60">
          <TvAvatar state="proud" className="drop-shadow-[0_24px_40px_rgba(19,24,21,.2)]" />
        </motion.div>
        <div className="grid gap-4">{card(2)}{card(3)}</div>
      </div>
    </section>
  )
}
