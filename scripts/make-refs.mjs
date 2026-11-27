// Готовит HTML-страницы референсов: базовый кадр и 9 положений взгляда (3×3).
// Двигаются только глаза; корпус, рот и свет — одинаковые во всех кадрах.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const [svgPath, outDir] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })
const base = readFileSync(svgPath, 'utf8')
  .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
  .replace(/<text[^>]*>▶ PLAY<\/text>/, '') // надпись в углу экрана не нужна
const DX = { left: -48, center: 0, right: 48 }
const DY = { up: -30, mid: 0, down: 30 }
const page = (svg) => `<!doctype html><html><body style="margin:0;background:#fff;width:1920px;height:1080px;display:flex;align-items:center;justify-content:center">
<div style="height:760px;aspect-ratio:420/410">${svg.replace('class="h-auto w-full"', 'width="100%" height="100%"')}</div></body></html>`
writeFileSync(`${outDir}/base.html`, page(base))
for (const [v, dy] of Object.entries(DY))
  for (const [h, dx] of Object.entries(DX)) {
    const svg = base.replace(/<line class="eye" x1="(\d+)" y1="(\d+)" x2="(\d+)" y2="(\d+)"\/>/g, (_, x1, y1, x2, y2) =>
      `<line class="eye" x1="${+x1 + dx}" y1="${+y1 + dy}" x2="${+x2 + dx}" y2="${+y2 + dy}"/>`)
    writeFileSync(`${outDir}/gaze_${v}_${h}.html`, page(svg))
  }
