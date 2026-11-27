import { motion } from 'motion/react'
import { Navbar } from '@/components/Navbar'
import { DemoApp } from '@/components/DemoApp'
import { Footer } from '@/components/Footer'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'

// Кабинет: доступен только после входа (см. RequireAuth в App.tsx)
export default function AppPage() {
  const { t } = useLang()
  const { user } = useAuth()
  return (
    <>
      <Navbar />
      <main className="pt-24">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
                    <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t.auth.hello}, {user?.name}! 👋
          </h1>
          <p className="mt-1 text-fg/55">{t.auth.appSub}</p>
        </motion.div>
        <DemoApp />
      </main>
      <Footer />
    </>
  )
}
