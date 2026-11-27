import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { TvAvatar } from '@/components/TvAvatar'
import type { Emotion } from '@/components/tv/states'
import { prefersReducedMotion } from '@/lib/motion'

// 3D-телевизор — запасной вариант, пока нет кадров из Google Flow
const Hero3D = lazy(() => import('../three/Hero3D'))

/**
 * Описание кадров персонажа: public/character/manifest.json
 * rows — сколько рядов «взгляда» по вертикали (1 = только влево-вправо, 3 = верх/центр/низ)
 * cols — сколько кадров в каждом ряду (слева → направо)
 * src  — шаблон пути: {r} — ряд с 0, {c} — номер кадра с 001
 */
export interface CharacterManifest {
  rows?: number
  cols: number
  src: string
  reverse?: boolean // true, если в видео взгляд идёт справа налево
  clips?: { click?: string } // короткое видео-реакция на клик
}

interface Props {
  emotion: Emotion
  onClick: () => void
}

/** Персонаж главного экрана: кадры из Google Flow, если они есть, иначе 3D-модель */
export function Character({ emotion, onClick }: Props) {
  // undefined — ещё проверяем, null — кадров нет
  const [manifest, setManifest] = useState<CharacterManifest | null | undefined>(undefined)

  useEffect(() => {
    fetch('/character/manifest.json')
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
      .then((m) => setManifest(m?.cols ? m : null))
      .catch(() => setManifest(null))
  }, [])

  const placeholder = (
    <div className="flex size-full items-center justify-center">
      <TvAvatar state={emotion} className="w-44 opacity-90 md:w-72" />
    </div>
  )

  if (manifest === undefined) return placeholder
  if (manifest) return <FrameCharacter m={manifest} onClick={onClick} />
  return (
    <Suspense fallback={placeholder}>
      <Hero3D emotion={emotion} onTvClick={onClick} />
    </Suspense>
  )
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const frameUrl = (m: CharacterManifest, r: number, c: number) =>
  m.src.replace('{r}', String(r)).replace('{c}', String(c + 1).padStart(3, '0'))

/**
 * Убираем белый фон кадра прямо в пикселях: это обратная операция к «наложению на белое».
 * Белое становится прозрачным, серая тень — полупрозрачной, цветной персонаж не меняется.
 */
function keyOutWhite(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h)
  const px = d.data
  for (let i = 0; i < px.length; i += 4) {
    const m = Math.min(px[i], px[i + 1], px[i + 2])
    const a = 1 - m / 255
    if (a < 0.02) { px[i + 3] = 0; continue }
    px[i] = (px[i] - m) / a
    px[i + 1] = (px[i + 1] - m) / a
    px[i + 2] = (px[i + 2] - m) / a
    px[i + 3] = a * px[i + 3]
  }
  ctx.putImageData(d, 0, 0)
}

/**
 * Персонаж из кадров видео. Курсор выбирает кадр:
 * по горизонтали — номер кадра в ряду, по вертикали — ряд.
 * Клик проигрывает видео-реакцию (если она есть) на том же холсте.
 */
function FrameCharacter({ m, onClick }: { m: CharacterManifest; onClick: () => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const playing = useRef(false)

  useEffect(() => {
    const rows = Math.max(1, m.rows ?? 1)
    const cols = m.cols
    const mid = Math.floor(rows / 2)

    // Предзагрузка: сначала средний ряд, потом остальные
    const imgs: HTMLImageElement[][] = []
    const order = [mid, ...Array.from({ length: rows }, (_, r) => r).filter((r) => r !== mid)]
    for (const r of order) {
      imgs[r] = []
      for (let c = 0; c < cols; c++) {
        const img = new Image()
        img.decoding = 'async'
        img.src = frameUrl(m, r, c)
        imgs[r][c] = img
      }
    }

    const cv = canvas.current!
    const ctx = cv.getContext('2d', { willReadFrequently: true })!
    let drawn = ''

    // Холст под размер блока (с учётом плотности пикселей)
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      cv.width = Math.round(cv.clientWidth * dpr)
      cv.height = Math.round(cv.clientHeight * dpr)
      drawn = ''
    }
    resize()
    window.addEventListener('resize', resize)

    // Рисуем кадр «вписанным» в холст и убираем белый фон
    const draw = (src: CanvasImageSource, sw: number, sh: number) => {
      if (!sw || !sh) return
      const s = Math.min(cv.width / sw, cv.height / sh)
      const w = sw * s, h = sh * s
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.drawImage(src, (cv.width - w) / 2, (cv.height - h) / 2, w, h)
      keyOutWhite(ctx, cv.width, cv.height)
    }

    // Куда смотреть: 0..1 по каждой оси, 0.5 — прямо на зрителя
    let tx = 0.5, ty = 0.5, x = 0.5, y = 0.5
    let lastMove = 0
    let touch = false
    const onMove = (e: PointerEvent) => {
      const r = wrap.current!.getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height * 0.42
      tx = clamp01(0.5 + (e.clientX - cx) / window.innerWidth)
      ty = clamp01(0.5 + (e.clientY - cy) / window.innerHeight)
      lastMove = performance.now()
      touch = e.pointerType === 'touch'
    }
    const still = prefersReducedMotion()
    // Слежение — ответ на движение мыши, поэтому работает и при «уменьшить движение»
    window.addEventListener('pointermove', onMove, { passive: true })

    let raf = 0
    let prev = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000)
      prev = now
      // Касание на телефоне закончилось давно — персонаж снова смотрит на зрителя (мышь — продолжает смотреть на курсор)
      if (touch && now - lastMove > 4000) { tx = 0.5; ty = 0.5 }
      // Плавное догоняние, не зависящее от частоты кадров
      const k = 1 - Math.exp(-dt * 7)
      x += (tx - x) * k
      y += (ty - y) * k

      const v = video.current
      if (playing.current && v && v.readyState >= 2) {
        draw(v, v.videoWidth, v.videoHeight) // идёт клип-реакция
        drawn = ''
      } else {
        const c = Math.round((m.reverse ? 1 - x : x) * (cols - 1))
        const r = Math.round(y * (rows - 1))
        const key = `${r}_${c}`
        const img = imgs[r]?.[c]
        if (key !== drawn && img?.complete && img.naturalWidth) { draw(img, img.naturalWidth, img.naturalHeight); drawn = key }
      }
      // Лёгкий 3D-наклон всего блока добавляет глубины
      if (wrap.current && !still) wrap.current.style.transform = `perspective(1000px) rotateY(${(x - 0.5) * 10}deg) rotateX(${(0.5 - y) * 6}deg)`
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', resize)
    }
  }, [m])

  const click = () => {
    onClick()
    const v = video.current
    if (!v || playing.current) return
    v.currentTime = 0
    v.play().then(() => { playing.current = true }).catch(() => {})
  }

  return (
    <div ref={wrap} className="relative size-full will-change-transform">
      <canvas ref={canvas} onClick={click} className="relative size-full cursor-pointer" role="img" aria-label="ReTeach — ИИ-ученик" />
      {/* Видео-реакция: скрыто, кадры рисуются на холст с убранным белым фоном */}
      {m.clips?.click && (
        <video ref={video} src={m.clips.click} muted playsInline preload="auto" className="pointer-events-none absolute size-px opacity-0" onEnded={() => { playing.current = false }} />
      )}
    </div>
  )
}
