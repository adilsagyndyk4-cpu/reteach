// Прогресс ученика: пройденные шаги по темам, опыт (XP), дни занятий, достижения.
// Хранится в localStorage отдельно для каждого пользователя (reteach:progress:<id>).
// Это маленький внешний store: компоненты подписываются через useSyncExternalStore,
// поэтому дашборд, каталог и урок обновляются одновременно.

import { useSyncExternalStore } from 'react'
import { TOPICS, GRADES } from '@/data/topics'

export interface TopicProgress {
  read?: boolean // прочитал теорию
  teach?: boolean // объяснил все подтемы
  catch?: boolean // поймал ошибку в пересказе
  quiz?: number // лучший результат в вопросах бота (сколько верных)
}

export interface Progress {
  topics: Record<string, TopicProgress>
  xp: number
  caught: number // сколько ошибок поймано всего
  perfect: number // сколько раз ответил боту без ошибок
  days: string[] // даты занятий YYYY-MM-DD
  daily: Record<string, number> // опыт по дням — для цели дня и графика недели
  games: Record<string, number> // лучший результат в каждой игре
  last?: string // последняя открытая тема — для кнопки «Продолжить»
}

const EMPTY: Progress = { topics: {}, xp: 0, caught: 0, perfect: 0, days: [], daily: {}, games: {} }
const key = (uid: string) => `reteach:progress:${uid}`

const cache = new Map<string, Progress>()
const listeners = new Set<() => void>()

function read(uid: string): Progress {
  const hit = cache.get(uid)
  if (hit) return hit
  let p = EMPTY
  try {
    const raw = localStorage.getItem(key(uid))
    if (raw) p = { ...EMPTY, ...JSON.parse(raw) }
  } catch { /* повреждённые данные — начинаем с нуля */ }
  cache.set(uid, p)
  return p
}

export const today = () => new Date().toLocaleDateString('sv') // формат YYYY-MM-DD в местном времени

/** Изменить прогресс: функция получает копию и возвращает новую версию */
export function updateProgress(uid: string | undefined, fn: (p: Progress) => Progress) {
  if (!uid) return
  const prev = read(uid)
  const next = fn({ ...prev, topics: { ...prev.topics } })
  // Любое действие с опытом засчитывает сегодняшний день
  const d = today()
  const gained = next.xp - prev.xp
  if (gained > 0) {
    next.daily = { ...next.daily, [d]: (next.daily[d] ?? 0) + gained }
    if (!next.days.includes(d)) next.days = [...next.days, d].slice(-60)
  }
  cache.set(uid, next)
  localStorage.setItem(key(uid), JSON.stringify(next))
  listeners.forEach((l) => l())
}

/** Отметить шаг темы и начислить опыт */
export function markTopic(uid: string | undefined, topic: string, patch: TopicProgress, xp = 0) {
  updateProgress(uid, (p) => {
    const old = p.topics[topic] ?? {}
    p.topics[topic] = {
      read: old.read || patch.read,
      teach: old.teach || patch.teach,
      catch: old.catch || patch.catch,
      quiz: Math.max(old.quiz ?? 0, patch.quiz ?? 0) || undefined,
    }
    p.xp += xp
    return p
  })
}

export function resetProgress(uid: string | undefined) {
  if (!uid) return
  localStorage.removeItem(key(uid))
  cache.delete(uid)
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  // Изменения из другой вкладки тоже подхватываем
  const onStorage = (e: StorageEvent) => { if (e.key?.startsWith('reteach:progress:')) { cache.clear(); l() } }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(l); window.removeEventListener('storage', onStorage) }
}

export function useProgress(uid: string | undefined): Progress {
  return useSyncExternalStore(subscribe, () => (uid ? read(uid) : EMPTY))
}

/* ===== Производные значения ===== */

/** Звёзды темы: объяснил, поймал ошибку, ответил на все вопросы бота */
export function stars(tp: TopicProgress | undefined) {
  if (!tp) return 0
  const total = 3 // вопросов в квизе
  return (tp.teach ? 1 : 0) + (tp.catch ? 1 : 0) + ((tp.quiz ?? 0) >= total ? 1 : 0)
}

/** Запомнить последнюю открытую тему (без опыта и без отметки дня) */
export function setLast(uid: string | undefined, topic: string) {
  if (!uid || read(uid).last === topic) return
  const next = { ...read(uid), last: topic }
  cache.set(uid, next)
  localStorage.setItem(key(uid), JSON.stringify(next))
  listeners.forEach((l) => l())
}

/** Записать результат игры: опыт за игру и лучший счёт */
export function saveGame(uid: string | undefined, game: string, score: number, xp: number) {
  updateProgress(uid, (p) => ({ ...p, xp: p.xp + xp, games: { ...p.games, [game]: Math.max(p.games[game] ?? 0, score) } }))
}

/** Сколько из 4 шагов темы пройдено: теория, объяснение, ошибка, вопросы бота */
export const stepsDone = (tp: TopicProgress | undefined) =>
  (tp?.read ? 1 : 0) + (tp?.teach ? 1 : 0) + (tp?.catch ? 1 : 0) + ((tp?.quiz ?? 0) > 0 ? 1 : 0)

export const DAILY_GOAL = 50

/** Опыт за последние 7 дней (для графика недели), от старого к новому */
export function week(p: Progress) {
  const out: { date: Date; xp: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    out.push({ date: d, xp: p.daily[d.toLocaleDateString('sv')] ?? 0 })
  }
  return out
}

/** Тема считается пройденной, если ученик дошёл до вопросов бота */
export const isDone = (tp: TopicProgress | undefined) => (tp?.quiz ?? 0) > 0

export const XP_PER_LEVEL = 100
export const level = (xp: number) => Math.floor(xp / XP_PER_LEVEL) + 1

/** Сколько дней подряд ученик занимается (сегодня или вчера — серия ещё жива) */
export function streak(days: string[]) {
  const set = new Set(days)
  const d = new Date()
  if (!set.has(d.toLocaleDateString('sv'))) d.setDate(d.getDate() - 1)
  let n = 0
  while (set.has(d.toLocaleDateString('sv'))) { n++; d.setDate(d.getDate() - 1) }
  return n
}

/** Достижения в том же порядке, что и тексты t.dash.ach */
export function achievements(p: Progress): { emoji: string; got: boolean }[] {
  const done = Object.entries(p.topics).filter(([, tp]) => isDone(tp)).map(([id]) => TOPICS[id]).filter(Boolean)
  return [
    { emoji: '🎓', got: Object.values(p.topics).some((tp) => tp.teach) },
    { emoji: '🔍', got: p.caught >= 5 },
    { emoji: '💯', got: p.perfect > 0 },
    { emoji: '🔥', got: streak(p.days) >= 3 },
    { emoji: '🧬', got: done.filter((t) => t.subject === 'bio').length >= 5 },
    { emoji: '🪜', got: GRADES.every((g) => done.some((t) => t.grade === g)) },
    { emoji: '🎮', got: Object.keys(p.games).length >= 3 },
    { emoji: '📚', got: Object.values(p.topics).filter((tp) => tp.read).length >= 5 },
  ]
}
