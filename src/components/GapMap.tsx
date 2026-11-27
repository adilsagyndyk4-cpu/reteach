import { motion } from 'motion/react'
import type { GapStatus } from '@/lib/api'
import { useLang } from '@/lib/i18n'

// Цвет и ширина полоски для каждого статуса подтемы
const LOOK: Record<GapStatus, { color: string; width: string }> = {
  0: { color: 'rgba(0,0,0,.1)', width: '8%' },  // не разобрали
  1: { color: '#F2B705', width: '55%' },               // сомневаюсь
  2: { color: '#19C46B', width: '100%' },              // понял
}

// «Карта пробелов»: подтемы и полоски понимания
export function GapMap({ names, gaps }: { names: string[]; gaps: GapStatus[] }) {
  const { t } = useLang()
  return (
    <div className="glass rounded-3xl p-5">
      <h3 className="mb-1 font-semibold">{t.demo.gaps}</h3>
      <p className="mb-4 text-xs text-fg/40">{t.demo.gapsSub}</p>

      <ul className="space-y-3">
        {names.map((name, i) => (
          <li key={name}>
            <div className="mb-1 text-sm text-fg/80">{name}</div>
            <div className="h-2 overflow-hidden rounded-full bg-fg/5">
              <motion.div
                className="h-full rounded-full"
                initial={false}
                animate={{ width: LOOK[gaps[i] ?? 0].width, backgroundColor: LOOK[gaps[i] ?? 0].color }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          </li>
        ))}
      </ul>

      {/* Легенда */}
      <div className="mt-6 space-y-1 text-xs text-fg/50">
        <div><span className="mr-2 inline-block size-2.5 rounded-full bg-ok" />{t.demo.got}</div>
        <div><span className="mr-2 inline-block size-2.5 rounded-full bg-doubt" />{t.demo.doubt}</div>
        <div><span className="mr-2 inline-block size-2.5 rounded-full bg-fg/20" />{t.demo.none}</div>
      </div>
    </div>
  )
}
