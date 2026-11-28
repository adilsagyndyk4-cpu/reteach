import { useEffect, useId, useRef } from 'react'
import anime from 'animejs'
import { STATES, type Emotion } from './tv/states'
import { prefersReducedMotion } from '@/lib/motion'
import { lookAt, subscribePointer } from '@/lib/look'
import { subscribeMouth } from '@/lib/voice'
import { cn } from '@/lib/utils'

interface Props {
  state: Emotion
  className?: string
  /** Следить глазами за курсором (по умолчанию — да) */
  track?: boolean
  /** Робот говорит: рот открывается в такт голосу */
  talking?: boolean
  /** Робот слушает: экран мягко пульсирует */
  hearing?: boolean
}

// Насколько далеко лицо может сдвинуться по экрану (в единицах SVG; экран 296×230)
const LOOK_X = 38
const LOOK_Y = 24

/**
 * Ретро-ЭЛТ-телевизор — лицо ИИ-ученика.
 * SVG перенесён из прототипа. Чтобы на странице могли жить несколько ТВ сразу,
 * все id внутри SVG (градиенты, фильтры) получают уникальный префикс из useId().
 */
export function TvAvatar({ state, className, track = true, talking = false, hearing = false }: Props) {
  const p = useId().replace(/:/g, '') // префикс для id внутри SVG
  const faceRef = useRef<SVGGElement>(null)
  const lookRef = useRef<SVGGElement>(null) // обёртка лица, которую двигаем за курсором
  const mouthRef = useRef<SVGEllipseElement>(null) // «живой» рот во время речи
  // Пока говорит, «спящее»/пустое лицо заменяем обычным
  const s = STATES[talking && (state === 'idle' || state === 'sleeping') ? 'neutral' : state]
  const u = (id: string) => `url(#${p}${id})` // ссылка на элемент из <defs>

  // При смене эмоции лицо «выпрыгивает» на экране
  useEffect(() => {
    if (!faceRef.current || prefersReducedMotion()) return
    anime({ targets: faceRef.current, scale: [0.85, 1], opacity: [0, 1], duration: 350, easing: 'easeOutBack' })
  }, [state])

  // Глаза следят за курсором: сдвигаем всё лицо в сторону мыши (без перерисовки React)
  useEffect(() => {
    const g = lookRef.current
    const svg = g?.ownerSVGElement
    if (!track || !g || !svg) return
    return subscribePointer((x, y) => {
      const r = svg.getBoundingClientRect()
      // центр экрана: по ширине — середина, по высоте — ~41% (экран в верхней части корпуса)
      const l = lookAt(x, y, r.left + r.width / 2, r.top + r.height * 0.41)
      g.style.transform = `translate(${l.x * LOOK_X}px, ${l.y * LOOK_Y}px)`
    })
  }, [track])

  // Липсинк: уровень открытия рта приходит из voice.ts ~60 раз в секунду, меняем атрибуты напрямую
  useEffect(() => {
    const m = mouthRef.current
    if (!talking || !m) return
    return subscribeMouth((v) => {
      m.setAttribute('ry', String(3 + v * 22))
      m.setAttribute('rx', String(24 - v * 8))
    })
  }, [talking])

  return (
    <svg
      viewBox="0 0 420 410"
      className={cn('h-auto w-full', talking && 'tv-talking', className)}
      role="img"
      aria-label={`ИИ-ученик: ${s.label}`}
    >
      <defs>
        {/* Свечение люминофора */}
        <filter id={`${p}glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        {/* Затемнение по краям кинескопа */}
        <radialGradient id={`${p}vignette`} cx="50%" cy="50%" r="65%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity=".7" />
        </radialGradient>
        {/* Строки развёртки (scanlines) */}
        <pattern id={`${p}scan`} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="1.5" fill="#000" opacity=".28" />
        </pattern>
        {/* Пластик корпуса */}
        <linearGradient id={`${p}plastic`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6dfd0" /><stop offset=".45" stopColor="#cfc7b6" /><stop offset="1" stopColor="#a69d8b" />
        </linearGradient>
        <linearGradient id={`${p}plasticSide`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" /><stop offset=".12" stopColor="#fff" stopOpacity="0" />
          <stop offset=".88" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".22" />
        </linearGradient>
        <linearGradient id={`${p}depth`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8c8472" /><stop offset="1" stopColor="#5e5849" />
        </linearGradient>
        <linearGradient id={`${p}bezel`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c1c1c" /><stop offset="1" stopColor="#4a4a4a" />
        </linearGradient>
        <linearGradient id={`${p}bezelRim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a8373" /><stop offset="1" stopColor="#f2ecdf" />
        </linearGradient>
        <linearGradient id={`${p}panel`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9c9482" /><stop offset="1" stopColor="#c4bcab" />
        </linearGradient>
        <radialGradient id={`${p}knob`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#f4efe4" /><stop offset=".6" stopColor="#9d9583" /><stop offset="1" stopColor="#5e5849" />
        </radialGradient>
        <radialGradient id={`${p}led`} cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#ffb3ad" /><stop offset=".5" stopColor="#ff3b30" /><stop offset="1" stopColor="#8a0f08" />
        </radialGradient>
        {/* Выпуклость стекла */}
        <radialGradient id={`${p}bulge`} cx="50%" cy="45%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity=".06" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        {/* Тень под телевизором */}
        <filter id={`${p}drop`} x="-20%" y="-20%" width="140%" height="150%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="10" />
          <feOffset dy="14" />
          <feComponentTransfer><feFuncA type="linear" slope=".55" /></feComponentTransfer>
          <feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        {/* Зерно пластика */}
        <filter id={`${p}grain`}>
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .09 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <clipPath id={`${p}clip`}><rect x="62" y="52" width="296" height="230" rx="48" /></clipPath>
      </defs>

      {/* Корпус */}
      <g filter={u('drop')}>
        <path d="M104 350 h46 l-6 30 h-34 z" fill={u('depth')} />
        <path d="M270 350 h46 l-6 30 h-34 z" fill={u('depth')} />
        <rect x="20" y="26" width="380" height="344" rx="36" fill={u('depth')} />
        <rect x="20" y="16" width="380" height="344" rx="36" fill={u('plastic')} />
        <rect x="20" y="16" width="380" height="344" rx="36" fill={u('plasticSide')} />
        <rect x="20" y="16" width="380" height="344" rx="36" filter={u('grain')} fill="#000" />
        <rect x="22" y="18" width="376" height="340" rx="34" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" />
        <g stroke="#8c8472" strokeWidth="3" strokeLinecap="round" opacity=".7">
          <line x1="300" y1="28" x2="370" y2="28" /><line x1="300" y1="33" x2="370" y2="33" />
        </g>
        <rect x="42" y="32" width="336" height="270" rx="62" fill={u('bezelRim')} />
        <rect x="48" y="38" width="324" height="258" rx="58" fill={u('bezel')} />
      </g>

      {/* Экран: фон, лицо, OSD-надпись, затем стеклянные эффекты поверх */}
      <g clipPath={u('clip')}>
        <g className="tv-screen">
          <rect x="62" y="52" width="296" height="230" fill={s.bg} style={{ transition: 'fill .3s' }} />
          <g ref={lookRef} style={{ transition: 'transform .2s ease-out' }}>
          <g className="tv-head">
          <g
            ref={faceRef}
            className="tv-face"
            filter={u('glow')}
            stroke={s.fg}
            fill={s.fg}
            strokeWidth="7"
            strokeLinecap="round"
            style={{ transformOrigin: '210px 170px' }}
            // разметка лица — статичная строка из STATES, не пользовательский ввод
            dangerouslySetInnerHTML={{ __html: s.face }}
          />
          {talking && (
            <ellipse ref={mouthRef} cx="210" cy="218" rx="24" ry="3" fill={s.fg} fillOpacity=".25" stroke={s.fg} strokeWidth="7" filter={u('glow')} />
          )}
          </g>
          </g>
          <text x="340" y="82" textAnchor="end" fontFamily="VT323, monospace" fontSize="24" fill={s.fg} filter={u('glow')}>
            {s.osd}
          </text>
        </g>
        {hearing && <rect className="tv-hear" x="62" y="52" width="296" height="230" fill={s.fg} />}
        <rect x="62" y="52" width="296" height="230" fill={u('scan')} />
        <rect x="62" y="52" width="296" height="230" fill={u('vignette')} />
        <rect x="62" y="52" width="296" height="230" fill={u('bulge')} />
        <ellipse cx="128" cy="84" rx="70" ry="20" fill="#fff" opacity=".13" transform="rotate(-16 128 84)" />
        <ellipse cx="300" cy="258" rx="40" ry="8" fill="#fff" opacity=".05" transform="rotate(-16 300 258)" />
        <rect x="62" y="52" width="296" height="230" rx="48" fill="none" stroke="#000" strokeOpacity=".6" strokeWidth="10" />
      </g>

      {/* Панель: щель DVD, ручки, светодиод */}
      <rect x="48" y="310" width="324" height="36" rx="10" fill={u('panel')} />
      <rect x="48" y="310" width="324" height="36" rx="10" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" />
      <rect x="68" y="321" width="110" height="10" rx="5" fill="#2a2721" />
      <rect x="68" y="331" width="110" height="3" rx="1.5" fill="#fff" opacity=".35" />
      <text x="188" y="331" fontFamily="VT323, monospace" fontSize="14" fill="#5e5849">DVD</text>
      <circle cx="282" cy="328" r="10" fill={u('knob')} />
      <circle cx="310" cy="328" r="10" fill={u('knob')} />
      <line x1="282" y1="321" x2="282" y2="326" stroke="#5e5849" strokeWidth="2" />
      <line x1="310" y1="321" x2="314" y2="325" stroke="#5e5849" strokeWidth="2" />
      <circle cx="346" cy="328" r="7" fill="#3a1210" />
      <circle cx="346" cy="328" r="5" fill={u('led')} filter={u('glow')} />
    </svg>
  )
}
