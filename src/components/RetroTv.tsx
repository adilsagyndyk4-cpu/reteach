// Большой ретро-телевизор, внутри которого живёт HTML: вопросы, варианты, ввод.
// Корпус, кинескоп, развёртка и свечение люминофора — на CSS (классы .tv-body, .crt в index.css).

import type { ReactNode } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { STATES, type Emotion } from './tv/states'
import { cn } from '@/lib/utils'

/** Маленькое лицо робота для угла экрана (берём ту же разметку, что и у большого ТВ) */
export function MiniFace({ state, className }: { state: Emotion; className?: string }) {
  return (
    <svg viewBox="120 100 180 150" className={className} aria-hidden>
      <g
        className="tv-face"
        stroke="currentColor"
        fill="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        dangerouslySetInnerHTML={{ __html: STATES[state].face }}
      />
    </svg>
  )
}

interface Props {
  children: ReactNode
  /** Нижняя строка экрана — поле ввода прямо в телевизоре */
  footer?: ReactNode
  sound?: boolean
  onSound?: () => void
  soundLabel?: string
  className?: string
  screenClassName?: string
}

export function RetroTv({ children, footer, sound, onSound, soundLabel, className, screenClassName }: Props) {
  return (
    <div className={cn('relative mx-auto w-full', className)}>
      {/* Антенны */}
      <svg className="pointer-events-none absolute -top-16 left-1/2 hidden h-20 w-64 -translate-x-1/2 sm:block" viewBox="0 0 256 80" aria-hidden>
        <line x1="128" y1="78" x2="40" y2="6" stroke="#9a937f" strokeWidth="4" strokeLinecap="round" />
        <line x1="128" y1="78" x2="214" y2="12" stroke="#9a937f" strokeWidth="4" strokeLinecap="round" />
        <circle cx="40" cy="6" r="5" fill="#cfc7b6" />
        <circle cx="214" cy="12" r="5" fill="#cfc7b6" />
        <ellipse cx="128" cy="76" rx="26" ry="9" fill="#6e6756" />
      </svg>

      <div className="tv-body relative rounded-[30px] p-2.5 pb-2 sm:rounded-[44px] sm:p-5 sm:pb-3">
        <div className="tv-bezel rounded-[24px] p-2 sm:rounded-[34px] sm:p-3.5">
          <div className={cn('crt crt-on relative flex flex-col overflow-hidden rounded-[18px] sm:rounded-[26px]', screenClassName)}>
            <div className="relative z-10 flex min-h-0 flex-1 flex-col">{children}</div>
            {footer && <div className="relative z-10 shrink-0">{footer}</div>}
          </div>
        </div>

        {/* Панель под экраном: шильдик, динамик, ручки, светодиод */}
        <div className="flex items-center gap-3 px-2 pt-2.5 sm:gap-5 sm:px-4 sm:pt-3.5">
          <span className="rounded-md bg-[#2a2721] px-2.5 py-1 font-display text-[11px] font-black tracking-wider text-[#e8e0cf] sm:text-xs">ReTeach</span>
          <span className="tv-grille hidden h-6 flex-1 rounded-md sm:block" aria-hidden />
          <span className="flex-1 sm:hidden" />
          {onSound && (
            <button
              type="button"
              onClick={onSound}
              className="tv-knob flex size-9 items-center justify-center rounded-full text-[#4a4538] transition hover:rotate-12 sm:size-10"
              aria-label={soundLabel}
              aria-pressed={sound}
              title={soundLabel}
            >
              {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </button>
          )}
          <span className="tv-knob hidden size-10 rounded-full sm:block" aria-hidden />
          <span className="size-3 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffb3ad,#ff3b30_50%,#8a0f08)] shadow-[0_0_10px_#ff3b30]" aria-hidden />
        </div>
      </div>

      {/* Ножки */}
      <div className="flex justify-between px-[18%]" aria-hidden>
        <span className="h-4 w-14 rounded-b-xl bg-[#6e6756] sm:h-5 sm:w-20" />
        <span className="h-4 w-14 rounded-b-xl bg-[#6e6756] sm:h-5 sm:w-20" />
      </div>
    </div>
  )
}
