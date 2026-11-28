import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/** Лицо робота в логотипе: обычно ^_^, иногда моргает (-_-), при наведении радуется (^o^) */
function Face({ dark }: { dark?: boolean }) {
  const [blink, setBlink] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let t: ReturnType<typeof setTimeout>
    const loop = () => {
      t = setTimeout(() => {
        setBlink(true)
        t = setTimeout(() => { setBlink(false); loop() }, 160)
      }, 2500 + Math.random() * 3500)
    }
    loop()
    return () => clearTimeout(t)
  }, [])

  return (
    <span
      aria-hidden
      className={cn(
        // маленький экран телевизора: тёмный, со скруглением и зелёным свечением текста
        'relative inline-flex h-[1.1em] items-center rounded-[.28em] px-[.28em] pb-[.06em] font-pixel text-[.95em] leading-none font-normal tracking-normal text-mint glowtxt',
        'shadow-[inset_0_0_0_1.5px_rgba(124,255,178,.18),0_4px_14px_-6px_rgba(14,154,87,.7)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110',
        dark ? 'bg-white/10' : 'bg-fg',
      )}
    >
      <span className="group-hover:hidden">{blink ? '-_-' : '^_^'}</span>
      <span className="hidden group-hover:inline">^o^</span>
    </span>
  )
}

/** Логотип ReTeach с лицом робота */
export function Logo({ accent = 'text-phos', dark, className }: { accent?: string; dark?: boolean; className?: string }) {
  return (
    <span className={cn('group inline-flex items-center gap-[.3em] font-display font-black tracking-tight', className)}>
      <span>
        Re<span className={accent}>Teach</span>
      </span>
      <Face dark={dark} />
    </span>
  )
}
