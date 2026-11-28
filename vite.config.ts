import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { talkPlugin } from './server/talk.ts'
import { ttsPlugin } from './server/tts.ts'

// Конфиг Vite: React + Tailwind v4, алиас "@" → src
export default defineConfig(({ mode }) => {
  // Ключи для живого разговора (ANTHROPIC_API_KEY) и голоса (ELEVENLABS_API_KEY) читаем из .env на сервере.
  // В браузер он не попадает: у переменной нет префикса VITE_.
  const env = loadEnv(mode, process.cwd(), '')
  for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_MODEL', 'ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_MALE', 'ELEVENLABS_VOICE_FEMALE']) if (env[k] && !process.env[k]) process.env[k] = env[k]
  return {
  plugins: [react(), tailwindcss(), talkPlugin(), ttsPlugin()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  // three.js и так грузится отдельным ленивым куском (Hero3D), поэтому поднимаем порог предупреждения
  build: { chunkSizeWarningLimit: 1400 },
  }
})
