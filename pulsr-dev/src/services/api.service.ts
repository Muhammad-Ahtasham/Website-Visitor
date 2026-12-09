import axios, { AxiosError } from 'axios'
import { getAuthMode } from '../config/auth'

export class ApiError extends Error {
  statusCode: number
  constructor(message: string, statusCode: number) {
    super(message)
    this.statusCode = statusCode
    this.name = 'ApiError'
  }
}

function extractFastApiDetailMessage(detail: unknown): string | null {
  if (!detail) return null
  if (typeof detail === 'string') return detail

  // FastAPI validation error shape:
  // { detail: [ { loc: [...], msg: "field required", type: "value_error.missing" }, ... ] }
  if (Array.isArray(detail)) {
    const first = detail[0] as unknown
    if (first && typeof first === 'object') {
      const msg = (first as { msg?: unknown }).msg
      if (typeof msg === 'string' && msg.trim()) return msg.trim()
    }
    // Fallback: join any string-ish items
    const parts = detail
      .map((d) => (typeof d === 'string' ? d.trim() : ''))
      .filter(Boolean)
    if (parts.length) return parts.join(', ')
  }

  if (detail && typeof detail === 'object') {
    const msg = (detail as { message?: unknown; msg?: unknown }).message ?? (detail as { msg?: unknown }).msg
    if (typeof msg === 'string' && msg.trim()) return msg.trim()
  }

  return null
}

function extractApiErrorMessage(error: AxiosError): string {
  const data = error.response?.data as unknown
  if (data && typeof data === 'object') {
    const obj = data as { message?: unknown; detail?: unknown; error?: unknown }
    const message =
      (typeof obj.message === 'string' && obj.message.trim() ? obj.message.trim() : null) ??
      extractFastApiDetailMessage(obj.detail) ??
      (typeof obj.error === 'string' && obj.error.trim() ? obj.error.trim() : null)
    if (message) return message
  }
  return error.message || 'An unexpected error occurred'
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: getAuthMode() === 'cookie',
})

// Token injected from outside to avoid circular imports
let getToken: (() => string | null) | null = null
let onUnauthorized: (() => void) | null = null

export function configureApi(opts: {
  getToken: () => string | null
  onUnauthorized: () => void
}) {
  getToken = opts.getToken
  onUnauthorized = opts.onUnauthorized
}

api.interceptors.request.use((config) => {
  const tokenMode = getAuthMode() === 'token'
  const token = getToken?.()
  if (tokenMode && token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      onUnauthorized?.()
      return Promise.reject(new ApiError('Unauthorized', 401))
    }
    const message = extractApiErrorMessage(error)
    const statusCode = error.response?.status ?? 0
    return Promise.reject(new ApiError(message, statusCode))
  }
)
