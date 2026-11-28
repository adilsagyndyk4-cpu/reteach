// «Мозг» робота для живого разговора без ИИ (демо-режим, когда нет ключа Claude).
// Понимает, чего хочет ученик, и ведёт себя как живой собеседник:
//   «не понял», «объясни»     → робот сам объясняет подтему, потом задаёт вопрос;
//   «пример», «ещё раз»       → пример или повтор последней фразы;
//   «да» / «нет»              → отвечает по ситуации (понял — проверяем, нет — объясняет проще);
//   вопрос ученика            → ищет ответ в теории темы и возвращает вопрос ученику;
//   объяснение ученика        → хвалит, отмечает подтему на «карте пробелов» и спрашивает дальше.

import type { Emotion } from '@/components/tv/states'
import { BRAIN } from '@/data/brainText'
import { THEORY } from '@/data/theory'
import type { Topic } from '@/data/topics'
import type { Lang } from './i18n'

export interface BrainState {
  covered: Set<number> // подтемы, которые ученик уже объяснил
  part: number // подтема, о которой сейчас разговор
  explained: Record<number, number> // сколько раз робот сам объяснял подтему
  lastAi: string // последняя фраза робота — для «повтори»
  asked: boolean // робот только что спросил «понятно?» / задал вопрос после объяснения
  turn: number
}

export interface Reply { text: string; emotion: Emotion; learned: number[] }

export const newBrain = (): BrainState => ({ covered: new Set(), part: 0, explained: {}, lastAi: '', asked: false, turn: 0 })

/* ===== Распознавание намерений (ru / kz / en) ===== */

const END = '(?=$|[\\s,.!?…])' // \b не работает с кириллицей
const re = (s: string) => new RegExp(s, 'iu')
const INTENT = {
  bye: re(`(^|\\s)(пока|до свидания|хватит|закончим|сау бол|bye|goodbye|that'?s all)${END}`),
  thanks: re('(спасиб|благодар|рахмет|thank)'),
  repeat: re(`(повтори|ещё раз|еще раз|не расслышал|не услышал|что ты сказал|қайтала|тағы бір|repeat|say again|pardon)|^(что|а|чего|шо|what|не)\\?*$`),
  confused: re('(не понял|не поняла|не понимаю|непонятн|не ясно|неясно|объясни|объясните|расскажи|поясни|что это|о чём|о чем|про что|сложно|трудно|запутал|помоги|түсінбед|түсінбей|түсіндір|айтып бер|көмектес|қиын|don\'?t understand|didn\'?t get|explain|confus|help me|what is it|what does it mean)'),
  example: re('(пример|например|мысал|example|for instance)'),
  dunno: re('(не знаю|незнаю|без понятия|хз|не помню|білмеймін|білмейм|есімде жоқ|don\'?t know|no idea|not sure)'),
  yes: re(`^(да|ага|угу|ок|окей|хорошо|понял|поняла|понятно|ясно|конечно|точно|верно|иә|ия|жарайды|түсіндім|түсінікті|yes|yeah|yep|ok|okay|sure|got it|i see)${END}`),
  no: re(`^(нет|не-а|неа|не очень|не совсем|не понятно|жоқ|онша емес|no|nope|not really)${END}`),
  hello: re(`^(привет|здравствуй|здрасте|хай|салют|сәлем|салем|сәлеметсіз|hello|hi|hey)${END}`),
  laugh: re('^(ха)+|^(лол|lol|хех|ахах)'),
  question: re('(\\?$|^((а|и|ну|так|and|so)\\s+)?(почему|зачем|как|что|кто|где|когда|сколько|какой|какая|какие|можно ли|а если|неге|қалай|не үшін|қашан|қанша|қандай|why|how|what|who|where|when|which|can|is|are|does|do)\\s)'),
}

const pick = <T,>(a: readonly T[], seed = Math.random()) => a[Math.floor(seed * a.length) % a.length]
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w)\}/g, (_, k: string) => v[k] ?? '')
const noEmoji = (s: string) => s.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s{2,}/g, ' ').trim()

/** Грубый «стеммер»: слова от 4 букв, обрезанные до 5 символов */
const stems = (s: string) => new Set((s.toLowerCase().match(/[\p{L}\d]+/gu) ?? []).filter((w) => w.length >= 4 || /\d/.test(w)).map((w) => w.slice(0, 5)))

/** Все проверенные факты темы — по ним робот отвечает на вопросы ученика */
function facts(T: Topic) {
  const th = THEORY[T.id]
  return [
    ...(th ? [...th.sections, th.example, th.remember] : []),
    ...T.lesson.filter((l) => l.ok).map((l) => l.t),
    ...T.quiz.map((q) => `${q.explain}`),
  ]
}

/** Найти факт, лучше всего подходящий к вопросу ученика */
function answerFor(T: Topic, question: string) {
  const q = stems(question)
  let best = ''
  let score = 0
  for (const f of facts(T)) {
    const s = [...stems(f)].filter((w) => q.has(w)).length
    if (s > score) { score = s; best = f }
  }
  return score >= 1 ? best : ''
}

/** Первая ещё не объяснённая подтема */
const firstOpen = (T: Topic, s: BrainState) => T.gaps.findIndex((_, i) => !s.covered.has(i))

/** Какие подтемы затронуты в объяснении ученика (по ключевым словам) */
const learnedIn = (T: Topic, low: string, s: BrainState) =>
  T.keys.map((ks, i) => (!s.covered.has(i) && ks.some((k) => low.includes(k)) ? i : -1)).filter((i) => i >= 0)

export function think(T: Topic, lang: Lang, input: string, s: BrainState): Reply {
  const L = BRAIN[lang]
  const th = THEORY[T.id]
  const text = input.trim()
  const low = text.toLowerCase()
  s.turn++
  const seed = Math.random()

  // Вопрос по подтеме без вводного «Интересно!» — после «объясни мне:» оно звучит странно
  const q = (i = s.part) => noEmoji(T.questions[i % T.questions.length]).replace(/^[^.!?]{1,24}!\s+/u, '')
  const section = (i: number) => th?.sections[i] ?? T.lesson.filter((l) => l.ok)[i]?.t ?? T.hint
  const out = (txt: string, emotion: Emotion, learned: number[] = []): Reply => {
    s.lastAi = txt
    return { text: txt, emotion, learned }
  }

  /** Робот сам объясняет подтему, а потом задаёт вопрос (ученик объясняет обратно) */
  const explain = (i: number, lead?: string) => {
    s.part = i
    const n = (s.explained[i] = (s.explained[i] ?? 0) + 1)
    s.asked = true
    let body: string
    if (n === 1) body = `${lead ?? pick(L.explainIntro, seed)} ${section(i)}`
    else if (n === 2 && th) body = `${pick(L.explainMore, seed)} ${fill(L.example, { x: th.example })}`
    else body = `${L.noGo} ${fill(L.remember, { x: th?.remember ?? T.hint })}`
    return out(`${body} ${fill(pick(L.afterExplain, seed), { q: q(i) })}`, n === 1 ? 'understood' : 'wink')
  }

  // 1. Прощание и благодарность
  if (INTENT.bye.test(low)) return out(L.bye, 'love')
  if (INTENT.thanks.test(low) && low.length < 40) return out(pick(L.thanks, seed), 'love')

  // 2. «Повтори», «что?»
  if (INTENT.repeat.test(low) && low.length < 30) return out(s.lastAi ? `${L.repeat} ${s.lastAi}` : fill(L.repeatNothing, { q: q() }), 'listening')

  // 3. «Не понял тему», «объясни» — робот становится учителем
  if (INTENT.confused.test(low)) {
    // Просят объяснить всю тему в начале разговора — коротко называем её части
    const whole = s.covered.size === 0 && !s.explained[0] && /(тем|topic|тақырып)/i.test(low)
    const i = s.asked ? s.part : Math.max(0, firstOpen(T, s))
    if (whole) {
      const intro = fill(L.wholeTopic, { t: T.name, g: T.gaps.join(', ') })
      return explain(0, `${pick(L.explainIntro, seed)} ${th?.intro ?? ''} ${intro}`)
    }
    return explain(i)
  }

  // 4. «Не знаю» в ответ на вопрос — тоже объясняем
  if (INTENT.dunno.test(low) && low.length < 40) return explain(s.part, pick(L.dunno, seed))

  // 5. «Приведи пример»
  if (INTENT.example.test(low) && th) {
    s.asked = true
    return out(`${fill(L.example, { x: th.example })} ${fill(pick(L.afterExplain, seed), { q: q() })}`, 'wink')
  }

  // 6. Короткие «да» / «нет»
  if (INTENT.yes.test(low) && low.length < 25) {
    s.asked = false
    return out(fill(pick(L.yesGo, seed), { q: q() }), 'understood')
  }
  if (INTENT.no.test(low) && low.length < 25) return explain(s.part)

  // 7. Приветствие
  if (INTENT.hello.test(low) && low.length < 30) return out(fill(pick(L.hello, seed), { q: q() }), 'love')
  if (INTENT.laugh.test(low)) return out(fill(pick(L.laugh, seed), { q: q() }), 'wink')

  // 8. Ученик объясняет — отмечаем понятые подтемы (вопрос ученика объяснением не считается)
  const isQuestion = INTENT.question.test(low)
  const learned = isQuestion ? [] : learnedIn(T, low, s)
  if (learned.length) {
    s.asked = false
    learned.forEach((i) => s.covered.add(i))
    const open = firstOpen(T, s)
    if (open < 0) return out(L.done, 'proud', learned)
    s.part = open
    return out(`${pick(L.praise, seed)} ${fill(L.next, { g: T.gaps[open] })} ${q(open)}`, pick(['understood', 'proud', 'love'] as const, seed), learned)
  }

  // 9. Вопрос ученика — отвечаем по теории темы и возвращаем вопрос
  if (isQuestion) {
    const a = answerFor(T, text)
    if (a) return out(`${pick(L.answerIntro, seed)} ${a} ${fill(pick(L.answerOutro, seed), { q: q() })}`, 'thinking')
    return out(fill(L.noAnswer, { x: section(s.part), q: q() }), 'confused')
  }

  // 10. Коротко и непонятно — просим подробнее, но с конкретным вопросом
  if (low.length < 15) return out(fill(pick(L.short, seed), { q: q() }), 'confused')

  // 11. Длинно, но мимо подтем — мягко направляем подсказкой
  return out(`${pick(L.partial, seed)} ${fill(L.hintAsk, { h: noEmoji(T.hint) })}`, pick(['thinking', 'confused'] as const, seed))
}
