import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Последнее слово строкового заголовка выделяем курсивом с засечками (как на motionsites) */
function withAccent(children: ReactNode) {
  if (typeof children !== 'string') return children
  const i = children.trimEnd().lastIndexOf(' ')
  if (i < 0) return children
  return (
    <>
      {children.slice(0, i + 1)}
      <span className="serif-accent">{children.slice(i + 1)}</span>
    </>
  )
}

// Общий заголовок секции: крупный шрифт с курсивным акцентом, всплывает при прокрутке
export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.h2
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className={cn('mb-10 font-display text-3xl font-extrabold tracking-[-0.04em] sm:mb-14 sm:text-5xl', className)}
    >
      {withAccent(children)}
    </motion.h2>
  )
}
