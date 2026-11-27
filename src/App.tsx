import { lazy, Suspense, type ReactNode } from 'react'
import { MotionConfig } from 'motion/react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Navbar } from '@/components/Navbar'
import { Hero } from '@/components/Hero'
import { Marquee } from '@/components/Marquee'
import { Steps } from '@/components/Steps'
import { DemoTeaser } from '@/components/DemoTeaser'
import { Bento } from '@/components/Bento'
import { Cta } from '@/components/Cta'
import { Footer } from '@/components/Footer'
import { Audience } from '@/components/Audience'
import { Stats } from '@/components/Stats'
import { Faq } from '@/components/Faq'
import { AuthProvider, useAuth } from '@/lib/auth'
import { LangProvider } from '@/lib/i18n'

// Страницы входа и кабинета грузятся отдельно — главная остаётся лёгкой
const Login = lazy(() => import('@/pages/Login'))
const AppPage = lazy(() => import('@/pages/AppPage'))

function Landing() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Marquee />
        <Audience />
        <Steps />
        <Bento />
        <Stats />
        <DemoTeaser />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </>
  )
}

/** Пускает только вошедших; остальных отправляет на /login и запоминает, куда они шли */
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return null
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

// Корень сайта. MotionConfig reducedMotion="user" — motion уважает системную настройку.
export default function App() {
  return (
    <LangProvider>
      <AuthProvider>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <Suspense fallback={null}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/app" element={<RequireAuth><AppPage /></RequireAuth>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </MotionConfig>
      </AuthProvider>
    </LangProvider>
  )
}
