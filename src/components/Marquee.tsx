// Бегущая лента тем-«таблеток» (CSS-анимация, стоит при reduced-motion)
const ITEMS = ['Дроби', 'Фотосинтез', 'Закон Ома', 'Abai', 'Photosynthesis', 'Квадратные уравнения', 'Клетка', 'Present Perfect', 'Теорема Пифагора', 'Құрмалас сөйлем', 'Гравитация', 'Python: циклы']
const COLORS = ['bg-[#dff7ea]', 'bg-[#e6f1ff]', 'bg-[#fff3c4]', 'bg-[#ece6ff]', 'bg-[#ffe4ec]']

export function Marquee() {
  const row = [...ITEMS, ...ITEMS]
  return (
    <div className="relative overflow-hidden py-10 [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]" aria-hidden>
      <div className="marquee flex w-max gap-3">
        {row.map((s, i) => (
          <span key={i} className={`rounded-full px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-fg/80 ${COLORS[i % COLORS.length]}`}>
            {s}
          </span>
        ))}
      </div>
    </div>
  )
}
