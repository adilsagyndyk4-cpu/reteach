import { motion } from 'motion/react'
import type { ReactNode } from 'react'

// Обёртка «появление при прокрутке»: блок всплывает, когда попадает в экран.
// motion сам отключает движение при prefers-reduced-motion (через MotionConfig в App).
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}
