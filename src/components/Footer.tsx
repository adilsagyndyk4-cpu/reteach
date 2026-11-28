import { useLang } from '@/lib/i18n'
import { Logo } from '@/components/Logo'

// Тёмный подвал: логотип, навигация, подпись проекта
export function Footer() {
  const { t } = useLang()
  const cols: [string, [string, string][]][] = [
    ['ReTeach', [[t.nav.how, '/#how'], [t.cat.title, '/#topics'], [t.nav.demo, '/#app'], [t.nav.why, '/#why'], ['FAQ', '/#faq']]],
    [t.auth.cabinet, [[t.auth.signIn, '/login'], [t.auth.register, '/start'], [t.auth.cabinet, '/app']]],
  ]
  return (
    <footer className="mt-10 bg-fg px-4 pt-14 pb-10 text-white sm:px-6">
      <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <p className="text-2xl">
            <Logo accent="text-mint" dark />
          </p>
          <p className="mt-3 max-w-xs text-sm text-white/55">Minds and Machines in Rethinking Learning</p>
        </div>
        {cols.map(([title, items]) => (
          <div key={title}>
            <p className="mb-3 font-semibold">{title}</p>
            <ul className="space-y-2 text-sm text-white/60">
              {items.map(([label, href]) => (
                <li key={href}><a href={href} className="hover:text-white">{label}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mx-auto mt-12 max-w-7xl border-t border-white/10 pt-6 text-xs text-white/40">{t.land.footer}</p>
    </footer>
  )
}
