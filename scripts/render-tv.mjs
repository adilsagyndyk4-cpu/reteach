// Рендер TvAvatar в статичный SVG (без браузера) через vite SSR
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const root = process.argv[2]
const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const React = (await import('react')).default
const { renderToStaticMarkup } = await import('react-dom/server')
const { TvAvatar } = await vite.ssrLoadModule('/src/components/TvAvatar.tsx')
let svg = renderToStaticMarkup(React.createElement(TvAvatar, { state: 'neutral' }))
writeFileSync(process.argv[3], svg)
await vite.close()
