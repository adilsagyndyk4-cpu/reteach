// Живой разговор с роботом: Vite-плагин добавляет к dev- и preview-серверу
//   GET  /api/talk  → { ai: true|false } — подключён ли настоящий ИИ (Claude)
//   POST /api/talk  → { text, emotion }  — ответ робота на реплику ученика
// Ключ берётся из переменной окружения ANTHROPIC_API_KEY (файл .env рядом с проектом).
// Если ключа нет, сервер отвечает 503 и браузер переключается на локальный демо-режим.

import type { IncomingMessage, ServerResponse } from 'node:http'
import Anthropic from '@anthropic-ai/sdk'
import type { Plugin } from 'vite'

const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5'

const EMOTIONS = ['neutral', 'thinking', 'confused', 'understood', 'surprised', 'sad', 'listening', 'wink', 'proud', 'love'] as const

interface TalkBody {
  lang: 'ru' | 'kz' | 'en'
  topic: { name: string; subject: string; grade: number; gaps: string[]; facts: string[] }
  history: { who: 'me' | 'ai'; text: string }[]
}

const LANG_NAME = { ru: 'русском', kz: 'казахском', en: 'английском' }

/** Характер робота: любопытный ИИ-ученик, которого учит школьник */
function systemPrompt(b: TalkBody) {
  return `Ты — Ретик, добрый и любопытный робот-ученик из старого телевизора на платформе ReTeach.
Школьник ${b.topic.grade} класса объясняет тебе тему «${b.topic.name}» (${b.topic.subject === 'math' ? 'математика' : 'биология'}). Принцип: кто объясняет — тот понимает. Твоя задача — чтобы ученик сам объяснил тему своими словами.

Как ты говоришь:
- Это живой голосовой разговор: твои слова зачитывает синтезатор речи. Обычно отвечай 1–2 короткими живыми фразами, как настоящий собеседник (объяснение — до 4 фраз). Никаких эмодзи, списков, markdown и формул в LaTeX — пиши числа и знаки словами, если их трудно прочитать вслух.
- Говори на ${LANG_NAME[b.lang]} языке.
- Реагируй на смысл: радуйся понятному объяснению, честно признавайся, когда запутался, переспрашивай непонятное, задавай по одному вопросу за раз — про подтемы, которые ученик ещё не объяснил: ${b.topic.gaps.join('; ')}.
- Понимай любую реплику, даже из одного-двух слов («да», «нет», «что?», «ещё раз», «а почему?»), и отвечай по смыслу, как живой человек. Никогда не отвечай «слишком коротко».
- Если ученик говорит, что не понял тему, просит объяснить, говорит «не знаю» или запутался — на время стань учителем: «Ладно, давай я объясню» — и объясни нужную подтему простыми словами в 2–4 коротких фразах с примером из жизни. Затем задай ОДИН проверочный вопрос, чтобы ученик объяснил это обратно своими словами.
- Если ученик задаёт вопрос — коротко и честно ответь (1–3 фразы), а потом верни ему вопрос.
- «Повтори» / «что?» — повтори свою последнюю мысль другими, более простыми словами.
- Если ученик ошибся, не исправляй прямо — удивись и задай наводящий вопрос. Если он ошибся второй раз — мягко объясни.
- Можно немного шутить и говорить о себе как о роботе, но возвращай разговор к теме.

Проверенные факты по теме (для тебя, чтобы замечать ошибки ученика):
${b.topic.facts.map((f) => `- ${f}`).join('\n')}

Поле emotion — эмоция на экране, пока ты говоришь: understood — понял, proud — ученик молодец, love — восторг, surprised — заметил ошибку или удивлён, confused — запутался, thinking — размышляешь, sad — расстроен, wink — подсказка или шутка, listening — внимательно слушаешь, neutral — обычное состояние.`
}

const client = () => new Anthropic()
const hasKey = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN)

async function readJson(req: IncomingMessage): Promise<TalkBody> {
  const chunks: Buffer[] = []
  for await (const c of req) chunks.push(c as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

async function talk(b: TalkBody) {
  // История диалога: робот всегда начинает, поэтому первым должен идти ученик
  const turns = b.history.slice(-16)
  while (turns.length && turns[0].who === 'ai') turns.shift()
  const messages: Anthropic.Beta.BetaMessageParam[] = turns.map((m) => ({ role: m.who === 'me' ? 'user' : 'assistant', content: m.text }))

  const r = await client().beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    // Короткие разговорные ответы: низкое усилие = быстрее ответ
    output_config: {
      effort: 'low',
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: { text: { type: 'string' }, emotion: { type: 'string', enum: [...EMOTIONS] } },
          required: ['text', 'emotion'],
          additionalProperties: false,
        },
      },
    },
    // Если модель откажется отвечать, сервер сам повторит запрос на запасной модели
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: systemPrompt(b),
    messages,
  } as Anthropic.Beta.MessageCreateParamsNonStreaming)

  if (r.stop_reason === 'refusal') return { text: '', emotion: 'confused' }
  const block = r.content.find((c) => c.type === 'text')
  const out = JSON.parse(block && block.type === 'text' ? block.text : '{}') as { text?: string; emotion?: string }
  const emotion = (EMOTIONS as readonly string[]).includes(out.emotion ?? '') ? out.emotion : 'neutral'
  return { text: (out.text ?? '').trim(), emotion }
}

function middleware() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/talk')) return next()
    if (req.method === 'GET') return send(res, 200, { ai: hasKey(), model: hasKey() ? MODEL : null })
    if (req.method !== 'POST') return send(res, 405, { error: 'method' })
    if (!hasKey()) return send(res, 503, { error: 'no-key' })
    try {
      const body = await readJson(req)
      const out = await talk(body)
      if (!out.text) return send(res, 502, { error: 'empty' })
      send(res, 200, out)
    } catch (e) {
      // Ошибки API: браузер получит код и переключится на демо-ответ
      if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'rate-limit' })
      if (e instanceof Anthropic.AuthenticationError) return send(res, 401, { error: 'auth' })
      if (e instanceof Anthropic.APIError) return send(res, 502, { error: `api-${e.status}` })
      send(res, 500, { error: 'server' })
    }
  }
}

export function talkPlugin(): Plugin {
  return {
    name: 'reteach-talk',
    configureServer(server) { server.middlewares.use(middleware()) },
    configurePreviewServer(server) { server.middlewares.use(middleware()) },
  }
}
