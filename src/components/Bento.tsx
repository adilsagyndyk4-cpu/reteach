import { motion } from 'motion/react'
import { Accessibility, Bot, Languages, ShieldCheck, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { TvAvatar } from '@/components/TvAvatar'
import { SectionTitle } from '@/components/Section'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Яркая градиентная карточка: иконка, заголовок, текст и (по желанию) картинка */
function Card({ title, text, icon, className, art, delay = 0 }: { title: string; text: string; icon: ReactNode; className: string; art?: ReactNode; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -6 }}
      className={cn('relative min-h-[230px] overflow-hidden rounded-[1.75rem] p-6 sm:p-7', className)}
    >
      <span className="mb-4 inline-flex size-10 items-center justify-center rounded-2xl bg-white/75">{icon}</span>
      <h3 className="mb-2 max-w-xs font-display text-xl font-bold">{title}</h3>
      <p className="relative z-10 max-w-sm text-sm leading-relaxed text-fg/75">{text}</p>
      {art}
    </motion.div>
  )
}

// «Почему ReTeach»: сетка ярких карточек — голубая, оранжевая, сиреневая, затем широкая и розовая
export function Bento() {
  const { t } = useLang()
  return (
    <section id="why" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6">
      <SectionTitle>{t.land.featTitle}</SectionTitle>
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-[linear-gradient(150deg,#e3f0ff,#a9cfff)]" icon={<Bot className="size-5 text-sky" />} title={t.why.partner[0]} text={t.why.partner[1]} />
        <Card className="bg-[linear-gradient(150deg,#ffe08a,#ffa63d)]" icon={<Sparkles className="size-5 text-sun" />} title={`0 ${t.why.zero.split('.')[0]}`} text={t.why.zero.split('.').slice(1).join('.').trim()} delay={0.08} />
        <Card className="bg-[linear-gradient(150deg,#efe8ff,#c3b1ff)]" icon={<Languages className="size-5 text-lilac" />} title="Қазақша · Русский · English" text={`3 ${t.why.langs}`} delay={0.16} />
        <Card
          className="bg-[linear-gradient(150deg,#e4fbef,#9df0c2)] md:col-span-2"
          icon={<Accessibility className="size-5 text-phos" />}
          title={t.why.access[0]}
          text={t.why.access[1]}
          art={
            <div className="pointer-events-none mt-4 flex items-end justify-end gap-2 sm:absolute sm:right-8 sm:-bottom-4 sm:mt-0">
              <TvAvatar state="thinking" className="w-20 sm:w-28" />
              <TvAvatar state="understood" className="w-28 sm:w-40" />
            </div>
          }
        />
        <Card className="bg-[linear-gradient(150deg,#ffe7ef,#ffb3cb)]" icon={<ShieldCheck className="size-5 text-pink" />} title={t.why.ethics[0]} text={t.why.ethics[1]} delay={0.08} />
      </div>
    </section>
  )
}
