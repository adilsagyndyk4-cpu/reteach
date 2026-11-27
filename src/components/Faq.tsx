import { useState } from 'react'
import { Plus } from 'lucide-react'
import { SectionTitle } from '@/components/Section'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

// Частые вопросы: заголовок слева, серые раскрывающиеся плашки справа
export function Faq() {
  const { t } = useLang()
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="mx-auto grid max-w-7xl scroll-mt-24 gap-6 px-4 py-20 sm:px-6 md:grid-cols-[1fr_1.4fr]">
      <SectionTitle>{t.land.faqTitle}</SectionTitle>
      <div className="space-y-3">
        {t.land.faq.map(([q, a], i) => {
          const isOpen = open === i
          return (
            <div key={i} className={cn('rounded-3xl bg-soft transition-colors', isOpen && 'faq-open bg-[#eef9f2]')}>
              <button onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-semibold">
                {q}
                <Plus className={cn('size-5 shrink-0 transition-transform', isOpen && 'rotate-45')} />
              </button>
              <div className="faq-body">
                <p className="overflow-hidden px-6 text-fg/65">
                  <span className="block pb-5">{a}</span>
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
