import { useEffect, useRef } from 'react'
import anime from 'animejs'
import { Chat } from './Chat'
import { GapMap } from './GapMap'
import { ModeSwitch } from './ModeSwitch'
import { Reveal } from './Reveal'
import { TopicSelect } from './TopicSelect'
import { TvAvatar } from './TvAvatar'
import { TOPICS } from '@/data/topics'
import { useReTeach } from '@/hooks/useReTeach'
import { confetti } from '@/lib/confetti'
import { useLang } from '@/lib/i18n'
import { prefersReducedMotion } from '@/lib/motion'

// Секция «Демо»: ТВ + счёт слева, чат в центре, карта пробелов справа
export function DemoApp() {
  const { t } = useLang()
  const app = useReTeach()
  const tvRef = useRef<HTMLDivElement>(null)
  const scoreRef = useRef<HTMLSpanElement>(null)
  const shown = useRef(0) // какое число сейчас нарисовано на табло

  // Счёт «докручивается» до нового значения, ТВ подпрыгивает
  useEffect(() => {
    const el = scoreRef.current
    if (!el || shown.current === app.score) return
    if (prefersReducedMotion()) { el.textContent = String(app.score); shown.current = app.score; return }
    const obj = { v: shown.current }
    anime({ targets: obj, v: app.score, round: 1, duration: 600, easing: 'easeOutExpo', update: () => { el.textContent = String(obj.v) } })
    anime({ targets: tvRef.current, scale: [1, 1.05, 1], duration: 500, easing: 'easeOutElastic(1,.5)' })
    shown.current = app.score
  }, [app.score])

  // Праздник → конфетти из телевизора
  useEffect(() => { if (app.celebrate) confetti(tvRef.current) }, [app.celebrate])

  return (
    <section id="app" className="scroll-mt-24 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="mb-3 text-4xl font-bold">{t.demo.title}</h2>
            <TopicSelect value={app.topic} onChange={app.setTopic} />
          </div>
          <ModeSwitch mode={app.mode} onChange={app.setMode} />
        </Reveal>

        <div className="grid gap-5 lg:grid-cols-[300px_1fr_250px]">
          {/* ТВ и счёт */}
          <Reveal className="glass flex flex-col items-center rounded-3xl p-5">
            <div ref={tvRef} className="w-full max-w-[300px]">
              <TvAvatar state={app.emotion} />
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="font-pixel text-2xl text-fg/50">SCORE</span>
              <span ref={scoreRef} className="glowtxt font-pixel text-4xl text-phos" aria-live="polite">0</span>
            </div>
          </Reveal>

          <Reveal delay={0.05}>
            <Chat
              topic={app.topic}
              messages={app.messages}
              busy={app.busy}
              onSend={app.send}
              onPick={app.pickSentence}
              onEmotion={app.setEmotion}
              canListen={app.mode === 'teach' && !app.busy}
            />
          </Reveal>

          <Reveal delay={0.1}>
            <GapMap names={TOPICS[app.topic].gaps} gaps={app.gaps} />
          </Reveal>
        </div>
        <p className="mt-3 text-xs text-fg/30">{t.demo.contentNote}</p>
      </div>
    </section>
  )
}
