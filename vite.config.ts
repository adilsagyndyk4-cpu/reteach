import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Конфиг Vite: React + Tailwind v4, алиас "@" → src
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  // three.js и так грузится отдельным ленивым куском (Hero3D), поэтому поднимаем порог предупреждения
  build: { chunkSizeWarningLimit: 1400 },
})
