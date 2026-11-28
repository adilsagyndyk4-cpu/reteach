import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Mic, Search, X } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import { SectionTitle } from '@/components/Section'
import type { Emotion } from '@/components/tv/states'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const EMO: Emotion[] = ['listening', 'wink', 'understood', 'proud']
const GAPS: [string, number, boolean | null][] = [['Числитель и знаменатель', 95, true], ['Деление дробей', 55, null], ['Смешанные числа', 20, false]]

/** Мини-превью интерфейса для каждой вкладки */
function Preview({ step }: { step: number }) {
  if (step === 0)
    return (
      <div className="space-y-3">
        <div className="max-w-[80%] rounded-2xl rounded-bl-md bg-soft px-4 py-3 text-sm">А почему при делении на дробь её переворачивают? 🤔</div>
        <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-fg px-4 py-3 text-sm text-white">Потому что деление — это умножение на обратное число…</div>
        <div className="flex items-center gap-2 rounded-full border border-fg/10 px-4 py-2 text-sm text-fg/40">
          <Mic className="size-4 text-phos" /> Объясни своими словами…
        </div>
      </div>
    )
  if (step === 1)
    return (
      <div className="space-y-2 text-sm leading-relaxed">
        <p className="rounded-2xl bg-soft px-4 py-3">Растения поглощают кислород и выделяют углекислый газ.</p>
        <p className="flex items-center gap-2 rounded-2xl bg-[#fff3c4] px-4 py-3 font-medium"><Search className="size-4 shrink-0 text-doubt" /> Нашёл ошибку: наоборот!</p>
        <p className="inline-flex items-center gap-1 rounded-full bg-mint/60 px-3 py-1 text-xs font-bold">+10 очков</p>
      </div>
    )
  if (step === 3)
    return (
      <div className="space-y-3 text-sm">
        <div className="rounded-2xl rounded-bl-md bg-[#fff7d6] px-4 py-3">
          <p className="mb-1 font-pixel text-lg leading-none text-doubt">2 / 3</p>
          <p className="mb-3 font-semibold">Какой газ растение выделяет при фотосинтезе?</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <span className="flex items-center justify-between rounded-xl border-2 border-ok bg-[#e6f9ee] px-3 py-2 font-medium">кислород <Check className="size-4 text-ok" /></span>
            <span className="rounded-xl bg-white px-3 py-2 opacity-50">углекислый газ</span>
            <span className="rounded-xl bg-white px-3 py-2 opacity-50">азот</span>
          </div>
        </div>
        <p className="inline-flex items-center gap-1 rounded-full bg-mint/60 px-3 py-1 text-xs font-bold">Верно! +5</p>
      </div>
    )
  return (
    <div className="space-y-3 text-sm">
      {GAPS.map(([name, w, ok]) => (
        <div key={name}>
          <div className="mb-1 flex justify-between">
            <span>{name}</span>
            {ok === true ? <Check className="size-4 text-ok" /> : ok === false ? <X className="size-4 text-pink" /> : <span className="font-bold text-doubt">?</span>}
          </div>
          <div className="h-2.5 rounded-full bg-soft">
            <div className={cn('h-full rounded-full', ok === true ? 'bg-ok' : ok === false ? 'bg-pink' : 'bg-[#f2b705]')} style={{ width: `${w}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// «Как проходит занятие»: вкладки-«таблетки» слева, превью справа
export function Steps() {
  const { t } = useLang()
  const [tab, setTab] = useState(0)
  const [title, text] = t.steps.items[tab]

  return (
    <section id="how" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6">
      <SectionTitle>{t.land.stepsTitle}</SectionTitle>
      <div className="grid gap-6 rounded-[2rem] bg-soft p-4 sm:p-8 md:grid-cols-[1fr_1.2fr] md:gap-10">
        <div>
          <div className="mb-6 flex flex-wrap gap-2" role="tablist">
            {t.steps.items.map(([name], i) => (
              <button
                key={i}
                role="tab"
                aria-selected={tab === i}
                onClick={() => setTab(i)}
                className={cn('rounded-full px-4 py-2 text-sm font-semibold transition', tab === i ? 'bg-fg text-white' : 'bg-white text-fg/70 hover:text-fg')}
              >
                {i + 1}. {name}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
              <h3 className="mb-3 font-display text-2xl font-bold">{title}</h3>
              <p className="max-w-md leading-relaxed text-fg/65">{text}</p>
              <p className="mt-4 text-sm text-fg/45">{t.steps.sub}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="relative rounded-3xl bg-white p-5 shadow-[0_20px_60px_-30px_rgba(19,24,21,.35)] sm:p-7">
          <div className="mb-5 flex items-center gap-3 border-b border-fg/5 pb-4">
            <TvAvatar state={EMO[tab]} className="w-14" />
            <div>
              <p className="text-sm font-bold">ReTeach</p>
              <p className="text-xs text-fg/45">{t.steps.items[tab][0]}</p>
            </div>
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}>
              <Preview step={tab} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
