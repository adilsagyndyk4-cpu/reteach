import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Общий заголовок секции: крупный жирный шрифт, всплывает при прокрутке
export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.h2
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className={cn('mb-10 font-display text-3xl font-extrabold tracking-tight sm:mb-14 sm:text-5xl', className)}
    >
      {children}
    </motion.h2>
  )
}
