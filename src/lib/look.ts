// Один общий слушатель курсора на всю страницу: все телевизоры подписываются сюда,
// а не вешают каждый свой обработчик. Слежение за мышью — реакция на действие пользователя,
// поэтому работает и при «уменьшить движение» (там лишь пропадает плавность).

type Listener = (x: number, y: number) => void

const subs = new Set<Listener>()
let last: { x: number; y: number } | null = null

const emit = () => { if (last) subs.forEach((f) => f(last!.x, last!.y)) }
const onMove = (e: PointerEvent) => { last = { x: e.clientX, y: e.clientY }; emit() }

/** Подписка на координаты курсора (clientX/Y). При прокрутке шлём последние координаты ещё раз. */
export function subscribePointer(fn: Listener) {
  if (subs.size === 0) {
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', emit, { passive: true })
  }
  subs.add(fn)
  if (last) fn(last.x, last.y)
  return () => {
    subs.delete(fn)
    if (subs.size === 0) {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', emit)
    }
  }
}

/**
 * Куда сдвинуть лицо на экране, чтобы оно «смотрело» на точку (x, y).
 * cx, cy — центр экрана телевизора в координатах окна. Возвращает −1…1 по каждой оси.
 * Чем дальше курсор, тем сильнее взгляд в его сторону (до упора на ~300 px).
 */
export function lookAt(x: number, y: number, cx: number, cy: number) {
  const dx = x - cx, dy = y - cy
  const d = Math.hypot(dx, dy) || 1
  const k = Math.min(1, d / 300)
  return { x: (dx / d) * k, y: (dy / d) * k }
}
