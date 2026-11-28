import { Link } from 'react-router'
import { useSyncExternalStore } from 'react'
import { LogOut, RotateCcw, Tv, Volume2 } from 'lucide-react'
import { Ring } from './AppShell'
import { TOPIC_LIST } from '@/data/topics'
import { useAuth } from '@/lib/auth'
import { useLang, type Lang } from '@/lib/i18n'
import { achievements, isDone, level, resetProgress, streak, useProgress, XP_PER_LEVEL } from '@/lib/progress'
import { cn } from '@/lib/utils'
import { getVoicePref, setVoicePref, speak, subscribeVoicePref, type VoicePref } from '@/lib/voice'

const LANGS: [Lang, string][] = [['kz', 'Қазақша'], ['ru', 'Русский'], ['en', 'English']]
const VOICES: VoicePref[] = ['male', 'female', 'browser']

// Профиль: уровень, статистика, достижения, язык, сброс и выход
export default function Profile() {
  const { t, lang, setLang } = useLang()
  const { user, logout } = useAuth()
  const p = useProgress(user?.id)
  const ach = achievements(p)
  const lvl = level(p.xp)
  const voice = useSyncExternalStore(subscribeVoicePref, getVoicePref)

  const stats = [
    [t.app.topicsDone, TOPIC_LIST.filter((x) => isDone(p.topics[x.id])).length],
    [t.app.caught, p.caught],
    [t.app.perfect, p.perfect],
    [t.app.gamesPlayed, Object.keys(p.games).length],
    [t.dash.streak, streak(p.days)],
    [t.dash.xp, p.xp],
  ] as const

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center gap-5 rounded-[2rem] bg-white p-6 ring-1 ring-fg/[.06] sm:p-8">
        <Ring value={(p.xp % XP_PER_LEVEL) / XP_PER_LEVEL} size={96} stroke={7} color="#8b6cff">
          <span className="flex size-[70px] items-center justify-center rounded-full bg-mint font-display text-3xl font-black">{user?.name.slice(0, 1).toUpperCase()}</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl font-extrabold sm:text-3xl">{user?.name}</h1>
          <p className="truncate text-sm text-fg/50">{user?.email}</p>
          <p className="mt-2 inline-flex rounded-full bg-[#f1ecff] px-3 py-1 text-sm font-bold text-[#5a3fd1]">
            {t.dash.level} {lvl} · {p.xp % XP_PER_LEVEL}/{XP_PER_LEVEL} XP
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-extrabold">{t.app.stats}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-3xl bg-white p-4 ring-1 ring-fg/[.06]">
              <p className="font-display text-2xl font-black">{value}</p>
              <p className="text-xs text-fg/50">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-extrabold">
          {t.dash.achTitle} <span className="text-fg/35">{ach.filter((a) => a.got).length}/{ach.length}</span>
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {ach.map((a, i) => {
            const [name, desc] = t.dash.ach[i]
            return (
              <li key={i} className={cn('rounded-3xl p-4 ring-1 transition', a.got ? 'bg-[linear-gradient(160deg,#fff7d6,#ffe9b0)] ring-[#ffd66b]' : 'bg-white ring-fg/[.06]')}>
                <span className={cn('flex size-12 items-center justify-center rounded-2xl text-2xl', a.got ? 'bg-white shadow-sm' : 'bg-soft grayscale')} aria-hidden>{a.emoji}</span>
                <p className={cn('mt-3 font-semibold', !a.got && 'text-fg/55')}>{name}</p>
                <p className="text-xs text-fg/50">{desc}</p>
                <span className="sr-only">{a.got ? '✓' : '✗'}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-3xl bg-white p-5 ring-1 ring-fg/[.06]">
          <p className="mb-3 font-semibold">{t.app.lang}</p>
          <div className="flex flex-wrap gap-2">
            {LANGS.map(([l, name]) => (
              <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={cn('rounded-full px-4 py-2 text-sm font-semibold transition', lang === l ? 'bg-fg text-white' : 'bg-soft text-fg/70 hover:text-fg')}>
                {name}
              </button>
            ))}
          </div>
        </div>
        {/* Голос робота: дикторский (с сервера) или встроенный в браузер */}
        <div className="rounded-3xl bg-white p-5 ring-1 ring-fg/[.06]">
          <p className="mb-3 font-semibold">{t.app.voiceLbl}</p>
          <div className="flex flex-wrap gap-2">
            {VOICES.map((v, i) => (
              <button key={v} onClick={() => { setVoicePref(v); speak(t.app.voiceSample, lang) }} aria-pressed={voice === v} className={cn('rounded-full px-4 py-2 text-sm font-semibold transition', voice === v ? 'bg-fg text-white' : 'bg-soft text-fg/70 hover:text-fg')}>
                {t.app.voiceOpts[i]}
              </button>
            ))}
            <button onClick={() => speak(t.app.voiceSample, lang)} className="inline-flex items-center gap-1.5 rounded-full bg-mint px-4 py-2 text-sm font-semibold text-fg hover:bg-mint/80">
              <Volume2 className="size-4" /> {t.app.voiceTry}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-3xl bg-white p-5 ring-1 ring-fg/[.06] sm:col-span-2 lg:col-span-1">
          <button onClick={() => { if (window.confirm(t.dash.resetAsk)) resetProgress(user?.id) }} className="inline-flex items-center gap-2 rounded-full bg-soft px-4 py-2 text-sm font-semibold text-fg/70 hover:text-fg">
            <RotateCcw className="size-4" /> {t.dash.reset}
          </button>
          <Link to="/start" className="inline-flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-sm font-semibold text-fg hover:bg-mint/80">
            <Tv className="size-4" /> {t.app.redo}
          </Link>
          <button onClick={logout} className="inline-flex items-center gap-2 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-white hover:bg-fg/85">
            <LogOut className="size-4" /> {t.app.logout}
          </button>
        </div>
      </section>
    </div>
  )
}
