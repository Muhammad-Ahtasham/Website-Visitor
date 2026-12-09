import { api } from './api.service'
import { ACCESS_TOKEN_STORAGE_KEY, getAuthMode } from '../config/auth'
import type { AuthUser } from '../store/auth.store'

export async function loginWithPassword(email: string, password: string): Promise<{
  user: AuthUser
  accessToken: string | null
}> {
  const { data } = await api.post('/auth/login', { email, password })
  // Backend responses vary between environments:
  // - { data: { user, accessToken } }
  // - { user, accessToken }
  // - { data: { user, token } } / { data: { user, access_token } }
  const payload = (data?.data ?? data) as
    | {
        user?: AuthUser
        accessToken?: string
        access_token?: string
        token?: string
        jwt?: string
      }
    | undefined

  const user = (payload?.user ?? (data?.data as any)?.user ?? (data as any)?.user) as AuthUser
  const accessToken =
    (payload?.accessToken ??
      payload?.access_token ??
      payload?.token ??
      (payload as any)?.jwt ??
      null) ?? null

  if (!user?.id) throw new Error(data?.message ?? 'Login failed')

  if (getAuthMode() === 'token') {
    if (!accessToken) throw new Error('Token login expected accessToken')
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, accessToken)
  }

  return { user, accessToken: getAuthMode() === 'token' ? accessToken : null }
}

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout')
  } finally {
    localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY)
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)
}

export async function fetchMe(): Promise<AuthUser | null> {
  try {
    const { data } = await api.get('/auth/me')
    return (data?.data as AuthUser) ?? null
  } catch {
    return null
  }
}
