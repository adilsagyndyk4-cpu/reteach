import { SectionTitle } from '@/components/Section'
import { Catalog } from '@/components/Catalog'
import { useLang } from '@/lib/i18n'

// Секция «Темы 1–8 классов» на главной: карточки ведут прямо в урок (/app/topic/…)
export function TopicsSection() {
  const { t } = useLang()
  return (
    <section id="topics" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6">
      <SectionTitle className="mb-3 sm:mb-4">{t.cat.title}</SectionTitle>
      <p className="mb-8 max-w-xl text-fg/60">{t.cat.sub}</p>
      <Catalog compact />
    </section>
  )
}
