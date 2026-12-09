export type AuthMode = 'token' | 'cookie'

export function getAuthMode(): AuthMode {
  const explicit = (import.meta.env.VITE_AUTH_MODE ?? '').toString().trim().toLowerCase()
  if (explicit === 'token' || explicit === 'cookie') return explicit
  return import.meta.env.PROD ? 'cookie' : 'token'
}

export const ACCESS_TOKEN_STORAGE_KEY = 'pulsr_access_token'

