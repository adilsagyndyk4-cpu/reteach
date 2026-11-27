// Включена ли у пользователя системная настройка «уменьшить движение».
// Все JS-анимации (anime.js) проверяют этот флаг, CSS-анимации гасятся в index.css.
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
