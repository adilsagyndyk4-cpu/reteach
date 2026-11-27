import { motion } from 'motion/react'
import type { Mode } from '@/hooks/useReTeach'
import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

// Переключатель режимов. Зелёная «таблетка» переезжает за активной кнопкой
// на пружине (motion layoutId — одна и та же плашка анимируется между кнопками).
export function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const { t } = useLang()
  const items: [Mode, string][] = [['teach', t.demo.teach], ['catch', t.demo.catch]]
  return (
    <div className="glass flex rounded-2xl p-1" role="tablist">
      {items.map(([m, label]) => (
        <button
          key={m}
          role="tab"
          aria-selected={mode === m}
          onClick={() => mode !== m && onChange(m)}
          className={cn(
            'relative px-4 py-2 text-sm font-semibold transition-colors sm:px-5',
            mode === m ? 'text-white' : 'text-fg/70 hover:text-fg',
          )}
        >
          {mode === m && (
            <motion.span
              layoutId="mode-pill"
              className="absolute inset-0 rounded-xl bg-phos"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            />
          )}
          <span className="relative z-10">{label}</span>
        </button>
      ))}
    </div>
  )
}
