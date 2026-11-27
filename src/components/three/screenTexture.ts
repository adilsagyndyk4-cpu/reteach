// Делает картинку экрана ТВ для 3D-сцены из тех же данных STATES, что и 2D-аватар.
// Собираем маленький SVG (фон + лицо + надпись + scanlines), превращаем в <img>,
// а 3D-сцена натягивает его как текстуру на экран телевизора.
import { STATES, type Emotion } from '@/components/tv/states'
// Шрифт VT323 встраиваем прямо в SVG (как data:URL), иначе в <img> он не подгрузится
import vt323 from '@fontsource/vt323/files/vt323-latin-400-normal.woff2?inline'

const W = 296
const H = 230

/** Слои экрана: фон, лицо (его двигаем за курсором) и «стекло» поверх (надпись, строки, виньетка) */
export type ScreenPart = 'base' | 'face' | 'over'

export function screenSvg(e: Emotion, part: ScreenPart): string {
  const s = STATES[e]
  // В лице координаты от исходного телевизора, поэтому сдвигаем на левый верхний угол экрана (62, 52)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="62 52 ${W} ${H}">
  <defs>
    <style>@font-face{font-family:'VT323';src:url(${vt323}) format('woff2')}</style>
    <filter id="g" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <pattern id="s" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.5" fill="#000" opacity=".3"/></pattern>
    <radialGradient id="v" cx="50%" cy="50%" r="70%">
      <stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".75"/>
    </radialGradient>
  </defs>
${part === 'base' ? `<rect x="62" y="52" width="${W}" height="${H}" fill="${s.bg}"/>` : ''}
${part === 'face' ? `<g filter="url(#g)" stroke="${s.fg}" fill="${s.fg}" stroke-width="7" stroke-linecap="round">${s.face}</g>` : ''}
${part === 'over' ? `<text x="340" y="82" text-anchor="end" font-family="VT323, monospace" font-size="24" fill="${s.fg}" filter="url(#g)">${s.osd}</text>
  <rect x="62" y="52" width="${W}" height="${H}" fill="url(#s)"/>
  <rect x="62" y="52" width="${W}" height="${H}" fill="url(#v)"/>` : ''}
</svg>`
}

export interface ScreenLayers { base: HTMLImageElement; face: HTMLImageElement; over: HTMLImageElement }

function loadImg(svg: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
}

/** Загружает три слоя экрана для эмоции (результат кэшируется) */
const cache = new Map<Emotion, Promise<ScreenLayers>>()
export function loadScreen(e: Emotion): Promise<ScreenLayers> {
  if (!cache.has(e)) {
    cache.set(
      e,
      Promise.all([loadImg(screenSvg(e, 'base')), loadImg(screenSvg(e, 'face')), loadImg(screenSvg(e, 'over'))])
        .then(([base, face, over]) => ({ base, face, over })),
    )
  }
  return cache.get(e)!
}
