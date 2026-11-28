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
  lastQ: string // последний вопрос робота — чтобы понять короткий ответ ученика
  lastQi: number // номер этого вопроса (он же номер подтемы)
  turn: number
}

export interface Reply { text: string; emotion: Emotion; learned: number[] }

export const newBrain = (): BrainState => ({ covered: new Set(), part: 0, explained: {}, lastAi: '', asked: false, lastQ: '', lastQi: -1, turn: 0 })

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

/* ===== Числа словами → цифры (чтобы «пять» и «5» считались одним ответом) ===== */
const NUM: Record<string, number> = {}
;[
  'ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать двадцать',
  'нөл бір екі үш төрт бес алты жеті сегіз тоғыз он',
  'zero one two three four five six seven eight nine ten eleven twelve',
].forEach((row) => row.split(' ').forEach((w, i) => { NUM[w] = i }))
Object.assign(NUM, { одна: 1, одно: 1, две: 2, тридцать: 30, сорок: 40, пятьдесят: 50, сто: 100, жиырма: 20, отыз: 30, twenty: 20, thirty: 30, hundred: 100 })

/** Все числа в тексте — цифрами и словами («пяти», «пятью» → 5; дроби вроде 3/4 тоже) */
function numbers(s: string) {
  const low = s.toLowerCase()
  const out = new Set<string>(low.match(/\d+(?:[.,/]\d+)?/g)?.map((x) => x.replace(',', '.')) ?? [])
  for (const w of low.match(/\p{L}+/gu) ?? []) {
    const n = NUM[w] ?? NUM[w.replace(/(ью|и)$/u, 'ь')]
    if (n !== undefined) out.add(String(n))
  }
  return out
}

/** Факт темы: find — по чему искать, say — что сказать, у вопросов теста ещё варианты ответа */
interface Fact { find: string; say: string; options?: string[]; right?: string }

/** Все проверенные факты темы — по ним робот отвечает на вопросы и проверяет ответы ученика */
function facts(T: Topic): Fact[] {
  const th = THEORY[T.id]
  return [
    ...T.quiz.map((q) => {
      const right = q.options[q.answer]
      return { find: q.q, say: `${right[0].toUpperCase()}${right.slice(1)}. ${q.explain}`, options: q.options, right }
    }),
    ...(th ? [...th.sections, th.example, th.remember] : []).map((x) => ({ find: x, say: x })),
    ...T.lesson.filter((l) => l.ok).map((l) => ({ find: l.t, say: l.t })),
  ]
}

/** Слишком общие слова — совпадение по ним ничего не значит */
const STOP = new Set(['такое', 'бывае', 'можно', 'нужно', 'вообщ', 'котор', 'почем', 'зачем', 'сколь', 'челов', 'какой', 'какая', 'какие', 'самый', 'самая', 'what', 'does', 'there', 'about', 'many', 'much', 'human'])

/** Найти факт, лучше всего подходящий к тексту (вопросу ученика или вопросу робота) */
function bestFact(T: Topic, text: string): Fact | null {
  const q = stems(text)
  let best: Fact | null = null
  let score = 0
  for (const f of facts(T)) {
    // Общие слова («сколько», «человек») весят мало, вопрос теста — точнее остальных фактов
    const sc = [...stems(f.find)].filter((w) => q.has(w)).reduce((n, w) => n + (STOP.has(w) ? 0.3 : 1), 0) + (f.options ? 0.5 : 0)
    if (sc > score) { score = sc; best = f }
  }
  return best && score >= (best.options ? 1.5 : 1) ? best : null
}

/** Проверить короткий ответ на вопрос робота. null — непонятно, верно или нет */
function check(T: Topic, answer: string, question: string): { ok: boolean; fact: Fact } | null {
  const fact = bestFact(T, question)
  if (!fact) return null
  const said = numbers(answer)
  // 1. Ответ числом — сверяем с числами из факта (только если робот спрашивал про число)
  if (said.size) {
    if (!/(сколько|какое число|чему равн|қанша|нешеу|how many|how much|\d)/iu.test(question)) return null
    const known = numbers(`${fact.right ?? ''} ${fact.say}`)
    return known.size ? { ok: [...said].some((n) => known.has(n)), fact } : null
  }
  // 2. Вопрос теста — ученик назвал правильный или неправильный вариант
  const a = stems(answer)
  const has = (o: string) => [...stems(o)].some((w) => a.has(w))
  if (fact.right && has(fact.right)) return { ok: true, fact }
  if (fact.options?.some((o) => o !== fact.right && has(o))) return { ok: false, fact }
  // 3. Слова ответа есть в факте (но не в самом вопросе)
  const qs = stems(question)
  const sayStems = stems(fact.say)
  return [...a].some((w) => !qs.has(w) && sayStems.has(w)) ? { ok: true, fact } : null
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

  // Вопрос по подтеме без вводного «Интересно!» — после «объясни мне:» оно звучит странно.
  // Запоминаем, о чём спросили, чтобы понять следующий короткий ответ ученика («32», «носом»).
  let askedQ: [string, number] | null = null
  const q = (i = s.part) => {
    const k = i % T.questions.length
    const txt = noEmoji(T.questions[k]).replace(/^[^.!?]{1,24}!\s+/u, '')
    askedQ = [txt, k]
    return txt
  }
  const section = (i: number) => th?.sections[i] ?? T.lesson.filter((l) => l.ok)[i]?.t ?? T.hint
  const out = (txt: string, emotion: Emotion, learned: number[] = []): Reply => {
    s.lastAi = txt
    s.lastQ = askedQ?.[0] ?? ''
    s.lastQi = askedQ?.[1] ?? -1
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
  if (INTENT.dunno.test(low) && low.length < 40) {
    // Объясняем ту подтему, о которой робот только что спросил
    const asked = T.keys.findIndex((ks) => ks.some((k) => s.lastQ.toLowerCase().includes(k)))
    return explain(asked >= 0 ? asked : s.part, pick(L.dunno, seed))
  }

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

  const isQuestion = INTENT.question.test(low)

  // 8. Ответ на вопрос робота («32», «пять», «носом») — сначала проверяем именно его
  const lastQi = s.lastQi >= 0 ? s.lastQi : s.part
  if (!isQuestion && s.lastQ) {
    const hitsGap = (i: number, x = low) => T.keys[i].some((k) => x.includes(k))
    // О какой подтеме был вопрос — по её ключевым словам в самом вопросе (номера вопросов и подтем не всегда совпадают)
    const gap = T.keys.findIndex((_, i) => hitsGap(i, s.lastQ.toLowerCase()))
    const c = check(T, low, s.lastQ)
    // Ученик назвал другую подтему («носом» на вопрос «чем мы слышим?») — это ошибка, а не объяснение
    const offTopic = gap >= 0 && !hitsGap(gap) && low.length < 30 && T.keys.some((_, i) => i !== gap && hitsGap(i))
    const ok = c ? c.ok : gap >= 0 && hitsGap(gap)
    if (ok && !offTopic) {
      const g = gap >= 0 ? gap : lastQi < T.gaps.length ? lastQi : -1
      const got = [...new Set([...(g >= 0 && !s.covered.has(g) ? [g] : []), ...learnedIn(T, low, s)])]
      got.forEach((i) => s.covered.add(i))
      s.asked = false
      const open = firstOpen(T, s)
      if (open < 0) return out(`${pick(L.right, seed)} ${L.done}`, 'proud', got)
      s.part = open
      const why = c?.fact.say ?? ''
      return out(`${pick(L.right, seed)} ${why} ${fill(L.next, { g: T.gaps[open] })} ${q(open)}`.replace(/\s{2,}/g, ' '), 'proud', got)
    }
    if ((c && !c.ok) || offTopic) {
      // Ошибка: робот удивляется, говорит, как у него «в схемах», и просит объяснить
      s.asked = true
      s.part = gap >= 0 ? gap : s.part
      const fact = c && !c.ok ? c.fact.say : section(gap)
      return out(`${fill(pick(L.wrong, seed), { a: text })} ${fact} ${fill(pick(L.afterExplain, seed), { q: q(lastQi) })}`, 'surprised')
    }
  }

  // 9. Ученик объясняет — отмечаем понятые подтемы (вопрос ученика объяснением не считается)
  const learned = isQuestion ? [] : learnedIn(T, low, s)
  if (learned.length) {
    s.asked = false
    learned.forEach((i) => s.covered.add(i))
    const open = firstOpen(T, s)
    if (open < 0) return out(L.done, 'proud', learned)
    s.part = open
    return out(`${pick(L.praise, seed)} ${fill(L.next, { g: T.gaps[open] })} ${q(open)}`, pick(['understood', 'proud', 'love'] as const, seed), learned)
  }

  // 10. Вопрос ученика — отвечаем по фактам темы и возвращаем вопрос
  if (isQuestion) {
    const f = bestFact(T, text)
    if (f) return out(`${pick(L.answerIntro, seed)} ${f.say} ${fill(pick(L.answerOutro, seed), { q: q() })}`, 'thinking')
    return out(fill(L.noAnswer, { t: T.name, q: q() }), 'confused')
  }

  // 11. Короткий ответ, который не удалось проверить, — переспрашиваем по-человечески
  if (low.length < 15) {
    askedQ = [s.lastQ, s.lastQi] // вопрос остаётся тем же
    return out(fill(pick(L.short, seed), { a: text }), 'thinking')
  }

  // 12. Длинно, но мимо подтем — мягко направляем подсказкой
  return out(`${pick(L.partial, seed)} ${fill(L.hintAsk, { h: noEmoji(T.hint) })}`, pick(['thinking', 'confused'] as const, seed))
}
