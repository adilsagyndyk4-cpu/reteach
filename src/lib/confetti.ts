import anime from 'animejs'
import { prefersReducedMotion } from './motion'

// Конфетти из центра элемента (например, из ТВ). 24 цветных квадратика разлетаются и тают.
export function confetti(from: Element | null) {
  if (!from || prefersReducedMotion()) return
  const box = from.getBoundingClientRect()
  const colors = ['#7CFFB2', '#FFD447', '#FF6FA0', '#6FB8FF']
  for (let i = 0; i < 24; i++) {
    const p = document.createElement('div')
    p.style.cssText = `position:fixed;left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;width:8px;height:8px;border-radius:2px;z-index:99;pointer-events:none;background:${colors[i % 4]}`
    document.body.appendChild(p)
    anime({
      targets: p,
      translateX: anime.random(-180, 180),
      translateY: anime.random(-200, 60),
      rotate: anime.random(-360, 360),
      opacity: [1, 0],
      duration: 1100,
      easing: 'easeOutCubic',
      complete: () => p.remove(),
    })
  }
}
