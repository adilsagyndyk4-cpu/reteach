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
import { TopicsSection } from '@/components/TopicsSection'
import { AuthProvider, useAuth } from '@/lib/auth'
import { LangProvider } from '@/lib/i18n'

// Страницы входа и кабинета грузятся отдельно — главная остаётся лёгкой
const Login = lazy(() => import('@/pages/Login'))
const Onboarding = lazy(() => import('@/pages/Onboarding'))
const Intro = lazy(() => import('@/pages/Intro'))
const AppShell = lazy(() => import('@/app/AppShell').then((m) => ({ default: m.AppShell })))
const Home = lazy(() => import('@/app/Home'))
const Courses = lazy(() => import('@/app/Courses'))
const TopicPage = lazy(() => import('@/app/TopicPage'))
const Games = lazy(() => import('@/app/Games'))
const GamePlay = lazy(() => import('@/app/GamePlay'))
const Profile = lazy(() => import('@/app/Profile'))

function Landing() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Marquee />
        <Audience />
        <Steps />
        <TopicsSection />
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
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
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
                {/* Знакомство с роботом: язык, имя, класс, цель, диагностика → персональный план */}
                <Route path="/start" element={<Onboarding />} />
                {/* Видео «о нас» голосом Ретика перед знакомством (можно пропустить) */}
                <Route path="/intro" element={<Intro />} />
                {/* Веб-приложение ученика: общий каркас + вложенные страницы */}
                <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
                  <Route index element={<Home />} />
                  <Route path="courses" element={<Courses />} />
                  <Route path="topic/:id" element={<TopicPage />} />
                  <Route path="games" element={<Games />} />
                  <Route path="games/:game" element={<GamePlay />} />
                  <Route path="profile" element={<Profile />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </MotionConfig>
      </AuthProvider>
    </LangProvider>
  )
}
