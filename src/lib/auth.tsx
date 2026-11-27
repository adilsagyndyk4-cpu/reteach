// Вход и регистрация.
// VITE_USE_API=true → запросы уходят на сервер: POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
//   (ответ сервера: { token, user: { id, name, email } }).
// Иначе — демо-режим: аккаунты хранятся только в этом браузере (localStorage), пароль — в виде SHA-256-хеша.
// Демо-режим годится для показа на ITFest, но это НЕ настоящая защита: для продакшена нужен сервер.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export interface User {
  id: string
  name: string
  email: string
}

/** Коды ошибок — тексты к ним лежат в i18n (t.auth.errors) */
export type AuthError = 'invalid' | 'exists' | 'short' | 'email' | 'name' | 'network'

export class AuthFail extends Error {
  code: AuthError
  constructor(code: AuthError) { super(code); this.code = code }
}

interface AuthCtx {
  user: User | null
  ready: boolean // false, пока проверяем сохранённую сессию
  login: (email: string, password: string) => Promise<User>
  register: (name: string, email: string, password: string) => Promise<User>
  logout: () => void
}

const USE_API = import.meta.env.VITE_USE_API === 'true'
const SESSION_KEY = 'reteach:session'
const USERS_KEY = 'reteach:users'

const Ctx = createContext<AuthCtx | null>(null)

// ---------- общие проверки ----------
function validate(email: string, password: string, name?: string) {
  if (name !== undefined && !name.trim()) throw new AuthFail('name')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthFail('email')
  if (password.length < 6) throw new AuthFail('short')
}

// ---------- демо-режим (localStorage) ----------
interface StoredUser extends User { salt: string; hash: string }

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}
const readUsers = (): Record<string, StoredUser> => JSON.parse(localStorage.getItem(USERS_KEY) || '{}')
const writeUsers = (u: Record<string, StoredUser>) => localStorage.setItem(USERS_KEY, JSON.stringify(u))
const publicUser = ({ id, name, email }: StoredUser): User => ({ id, name, email })

const demo = {
  async register(name: string, email: string, password: string) {
    const users = readUsers()
    const key = email.toLowerCase()
    if (users[key]) throw new AuthFail('exists')
    const salt = crypto.randomUUID()
    const u: StoredUser = { id: crypto.randomUUID(), name: name.trim(), email: key, salt, hash: await sha256(salt + password) }
    users[key] = u
    writeUsers(users)
    return { token: u.id, user: publicUser(u) }
  },
  async login(email: string, password: string) {
    const u = readUsers()[email.toLowerCase()]
    if (!u || (await sha256(u.salt + password)) !== u.hash) throw new AuthFail('invalid')
    return { token: u.id, user: publicUser(u) }
  },
  async me(token: string) {
    const u = Object.values(readUsers()).find((x) => x.id === token)
    return u ? publicUser(u) : null
  },
}

// ---------- сервер ----------
async function post(path: string, body: object) {
  let r: Response
  try {
    r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new AuthFail('network')
  }
  if (r.status === 401) throw new AuthFail('invalid')
  if (r.status === 409) throw new AuthFail('exists')
  if (!r.ok) throw new AuthFail('network')
  return (await r.json()) as { token: string; user: User }
}

const api = {
  register: (name: string, email: string, password: string) => post('/api/auth/register', { name, email, password }),
  login: (email: string, password: string) => post('/api/auth/login', { email, password }),
  async me(token: string) {
    const r = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
    return r.ok ? ((await r.json()) as User) : null
  },
}

const backend = USE_API ? api : demo

// ---------- провайдер ----------
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  // При загрузке страницы восстанавливаем сессию
  useEffect(() => {
    const token = localStorage.getItem(SESSION_KEY)
    if (!token) { setReady(true); return }
    backend.me(token)
      .then((u) => { if (u) setUser(u); else localStorage.removeItem(SESSION_KEY) })
      .catch(() => {})
      .finally(() => setReady(true))
  }, [])

  const start = (s: { token: string; user: User }) => {
    localStorage.setItem(SESSION_KEY, s.token)
    setUser(s.user)
    return s.user
  }

  const login = useCallback(async (email: string, password: string) => {
    validate(email, password)
    return start(await backend.login(email.trim(), password))
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    validate(email, password, name)
    return start(await backend.register(name, email.trim(), password))
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY)
    setUser(null)
  }, [])

  return <Ctx.Provider value={{ user, ready, login, register, logout }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth вне AuthProvider')
  return c
}

export const IS_DEMO_AUTH = !USE_API
