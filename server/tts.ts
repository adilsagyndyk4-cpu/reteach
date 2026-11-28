// Дикторский голос робота: Vite-плагин отдаёт озвучку реплик.
//   GET /api/tts?text=...&lang=ru|kz|en&voice=male|female  → audio/mpeg (поток)
//
// Кто озвучивает (по очереди, пока кто-то не ответит):
//   1. ElevenLabs — лучший голос. Нужен ключ ELEVENLABS_API_KEY в .env (бесплатный тариф: 10 000 кредитов в месяц).
//   2. Microsoft Edge TTS — бесплатно и без ключа, но сервис неофициальный и бывает нестабилен.
//   3. Если не ответил никто — 502, и браузер говорит своим встроенным голосом.
//
// Готовое аудио сохраняется на диск (.tts-cache/): одна и та же фраза синтезируется один раз,
// поэтому вопросы онбординга не тратят кредиты ElevenLabs повторно и звучат мгновенно.

import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import type { Plugin } from 'vite'

type Lang = 'ru' | 'kz' | 'en'
type Gender = 'male' | 'female'

const MAX_TEXT = 600 // реплики робота короткие; длинный текст не синтезируем
const CACHE_DIR = path.resolve(process.cwd(), '.tts-cache')

/* ===== 1. ElevenLabs ===== */

const eleven = {
  key: () => process.env.ELEVENLABS_API_KEY,
  // Стандартные голоса ElevenLabs (доступны на бесплатном тарифе). Можно заменить своими в .env.
  voice: (g: Gender) =>
    g === 'female'
      ? process.env.ELEVENLABS_VOICE_FEMALE || 'Xb7hH8MSUJpSbSDYk0k2' // Alice — спокойная дикторша
      : process.env.ELEVENLABS_VOICE_MALE || 'onwK4e9ZLuTAKqWW03F9', // Daniel — голос диктора новостей
  // Flash v2.5 — быстрый (~75 мс) и в 2 раза дешевле, но казахского в нём нет → для kz берём Eleven v3
  model: (lang: Lang) => (lang === 'kz' ? 'eleven_v3' : 'eleven_flash_v2_5'),
  pausedUntil: 0, // кредиты кончились или ключ неверный — какое-то время не тратим время на запросы
}

async function synthEleven(text: string, lang: Lang, g: Gender): Promise<AsyncIterable<Uint8Array>> {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${eleven.voice(g)}/stream?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': eleven.key()!, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: eleven.model(lang),
      language_code: lang === 'kz' ? 'kk' : lang,
      voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
    }),
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok || !r.body) {
    const detail = await r.text().catch(() => '')
    // 401 — неверный ключ или кончились кредиты (quota_exceeded), 429 — слишком много запросов
    if (r.status === 401 || r.status === 402) eleven.pausedUntil = Date.now() + 10 * 60_000
    if (r.status === 429) eleven.pausedUntil = Date.now() + 20_000
    console.warn(`[tts] ElevenLabs ${r.status}: ${detail.slice(0, 200)}`)
    throw new Error(`eleven-${r.status}`)
  }
  return r.body as unknown as AsyncIterable<Uint8Array>
}

/* ===== 2. Microsoft Edge TTS (запасной) ===== */

const EDGE_VOICES = {
  ru: { male: 'ru-RU-DmitryNeural', female: 'ru-RU-SvetlanaNeural' },
  kz: { male: 'kk-KZ-DauletNeural', female: 'kk-KZ-AigulNeural' },
  en: { male: 'en-US-AndrewNeural', female: 'en-US-AvaNeural' },
} as const

/** Экранируем текст для SSML (msedge-tts вставляет его в XML) */
const escapeXml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)

async function* synthEdge(text: string, lang: Lang, g: Gender): AsyncIterable<Uint8Array> {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 6000, synthesisTimeoutMs: 15000 })
  try {
    await tts.setMetadata(EDGE_VOICES[lang][g], OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
    const { audioStream } = tts.toStream(escapeXml(text), { rate: '+4%' })
    for await (const c of audioStream) yield c as Buffer
  } finally {
    tts.close()
  }
}

/* ===== Отдача аудио и кэш ===== */

const memory = new Map<string, Buffer>() // самые свежие фразы ещё и в памяти
const cacheFile = (key: string) => path.join(CACHE_DIR, `${createHash('sha1').update(key).digest('hex')}.mp3`)

async function fromCache(key: string): Promise<Buffer | null> {
  const m = memory.get(key)
  if (m) return m
  try { const b = await readFile(cacheFile(key)); memory.set(key, b); return b } catch { return null }
}

async function toCache(key: string, buf: Buffer) {
  if (memory.size > 200) memory.delete(memory.keys().next().value!)
  memory.set(key, buf)
  try { await mkdir(CACHE_DIR, { recursive: true }); await writeFile(cacheFile(key), buf) } catch { /* диск недоступен — живём с памятью */ }
}

function audioHeaders(res: ServerResponse, provider: string) {
  res.statusCode = 200
  res.setHeader('Content-Type', 'audio/mpeg')
  res.setHeader('Cache-Control', 'no-cache') // кэш живёт на сервере — браузер не держит старые записи голоса
  res.setHeader('X-TTS-Provider', provider)
}

/** Пересылаем поток в браузер по мере синтеза (робот начинает говорить быстрее) и копим его для кэша */
async function pipe(stream: AsyncIterable<Uint8Array>, res: ServerResponse, provider: string) {
  const chunks: Buffer[] = []
  for await (const c of stream) {
    const b = Buffer.from(c)
    if (!res.headersSent) audioHeaders(res, provider)
    chunks.push(b)
    res.write(b)
  }
  if (!chunks.length) throw new Error('empty')
  return Buffer.concat(chunks)
}

function middleware() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/tts')) return next()
    if (req.method !== 'GET') { res.statusCode = 405; return res.end() }
    const q = new URL(req.url, 'http://local').searchParams
    const text = (q.get('text') ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
    const lang: Lang = q.get('lang') === 'kz' ? 'kz' : q.get('lang') === 'en' ? 'en' : 'ru'
    const g: Gender = q.get('voice') === 'female' ? 'female' : 'male'
    if (!text) { res.statusCode = 400; return res.end() }

    const useEleven = Boolean(eleven.key()) && Date.now() > eleven.pausedUntil
    // Порядок поставщиков: ElevenLabs (если есть ключ) → Edge → Edge ещё раз (он иногда обрывает соединение)
    const providers: [string, string, () => Promise<AsyncIterable<Uint8Array>> | AsyncIterable<Uint8Array>][] = [
      ...(useEleven ? [['eleven', `eleven|${eleven.model(lang)}|${eleven.voice(g)}|${lang}`, () => synthEleven(text, lang, g)] as [string, string, () => Promise<AsyncIterable<Uint8Array>>]] : []),
      ['edge', `edge|${EDGE_VOICES[lang][g]}`, () => synthEdge(text, lang, g)],
      ['edge', `edge|${EDGE_VOICES[lang][g]}`, () => synthEdge(text, lang, g)],
    ]

    // Идём от лучшего поставщика к запасному: сначала его кэш, потом синтез.
    // Так старая запись Edge не мешает получить голос ElevenLabs, когда ключ уже есть.
    for (const [name, voiceKey, make] of providers) {
      const hit = await fromCache(`${voiceKey}|${text}`)
      if (hit) { audioHeaders(res, `${name}-cache`); return res.end(hit) }
      try {
        const buf = await pipe(await make(), res, name)
        res.end()
        void toCache(`${voiceKey}|${text}`, buf)
        return
      } catch {
        if (res.headersSent) return void res.end() // звук уже пошёл — обрывом займётся браузер
      }
    }
    // Никто не ответил: 502 → браузер включит встроенный голос
    res.statusCode = 502
    res.end()
  }
}

export function ttsPlugin(): Plugin {
  return {
    name: 'reteach-tts',
    configureServer(server) { server.middlewares.use(middleware()) },
    configurePreviewServer(server) { server.middlewares.use(middleware()) },
  }
}
