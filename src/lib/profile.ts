// Профиль ученика из онбординга: язык, имя, класс, что учит, цель, минуты в день,
// результаты диагностики и персональный план тем.
// Онбординг проходят ещё ДО регистрации, поэтому профиль сначала живёт как «гостевой»,
// а после входа переносится в аккаунт.

import { useSyncExternalStore } from 'react'
import type { Lang } from './i18n'
import { TOPIC_LIST, type Subject, type Topic } from '@/data/topics'

export type Goal = 'grades' | 'exam' | 'ahead' | 'fun'
export type Level = 'start' | 'mid' | 'pro'

export interface Profile {
  name: string
  lang: Lang
  grade: number
  subjects: Subject[]
  goal: Goal
  minutes: number // минут в день
  level: Partial<Record<Subject, Level>>
  weak: string[] // темы, где диагностика нашла пробелы
  plan: string[] // персональный план: id тем по порядку
  createdAt: string
}

const GUEST = 'reteach:profile:guest'
const key = (uid?: string) => (uid ? `reteach:profile:${uid}` : GUEST)
const listeners = new Set<() => void>()
const cache = new Map<string, Profile | null>()

function read(k: string): Profile | null {
  if (cache.has(k)) return cache.get(k)!
  let p: Profile | null = null
  try { p = JSON.parse(localStorage.getItem(k) || 'null') } catch { /* повреждённые данные */ }
  cache.set(k, p)
  return p
}

/** Профиль пользователя; если его ещё нет — подхватываем гостевой (онбординг до регистрации) */
export function getProfile(uid?: string): Profile | null {
  return read(key(uid)) ?? (uid ? read(GUEST) : null)
}

/** После входа переносим гостевой профиль в аккаунт (вызывать в эффекте, не во время рендера) */
export function claimGuestProfile(uid: string) {
  const guest = read(GUEST)
  if (!guest) return
  if (!read(key(uid))) saveProfile(guest, uid)
  localStorage.removeItem(GUEST)
  cache.set(GUEST, null)
  listeners.forEach((l) => l())
}

export function saveProfile(p: Profile, uid?: string) {
  const k = key(uid)
  cache.set(k, p)
  localStorage.setItem(k, JSON.stringify(p))
  listeners.forEach((l) => l())
}

export function useProfile(uid?: string) {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l) } },
    () => getProfile(uid),
  )
}

/** Сколько XP в день соответствует выбранным минутам */
export const dailyGoalFor = (p: Profile | null | undefined, fallback = 50) => (p ? p.minutes * 5 : fallback)

/** Уровень по доле верных ответов */
export const levelOf = (share: number): Level => (share >= 0.8 ? 'pro' : share >= 0.4 ? 'mid' : 'start')

/** Темы для диагностики: свой класс и класс ниже, по выбранным предметам */
export function diagnosticTopics(grade: number, subjects: Subject[], n = 6): Topic[] {
  const pool = (s: Subject) =>
    TOPIC_LIST.filter((t) => t.subject === s && t.quiz.length && (t.grade === grade || t.grade === grade - 1))
      .sort((a, b) => b.grade - a.grade)
  const lists = subjects.map(pool)
  // Чередуем предметы, чтобы вопросы шли вперемешку
  const out: Topic[] = []
  for (let i = 0; out.length < n && lists.some((l) => l[i]); i++) for (const l of lists) if (l[i] && out.length < n) out.push(l[i])
  // Если тем в классе мало — добираем ближайшие
  if (out.length < Math.min(n, 3)) {
    const near = TOPIC_LIST.filter((t) => subjects.includes(t.subject) && !out.includes(t)).sort((a, b) => Math.abs(a.grade - grade) - Math.abs(b.grade - grade))
    out.push(...near.slice(0, Math.min(n, 3) - out.length))
  }
  return out
}

/** Персональный план: сначала пробелы, потом темы своего класса, потом следующий класс (если цель — обогнать) */
export function buildPlan(grade: number, subjects: Subject[], goal: Goal, weak: string[], size = 8): string[] {
  const mine = TOPIC_LIST.filter((t) => subjects.includes(t.subject))
  const byGrade = (g: number) => mine.filter((t) => t.grade === g).map((t) => t.id)
  const order = [...weak, ...byGrade(grade), ...(goal === 'ahead' ? byGrade(grade + 1) : byGrade(grade - 1)), ...byGrade(grade + 1)]
  return [...new Set(order)].slice(0, size)
}
