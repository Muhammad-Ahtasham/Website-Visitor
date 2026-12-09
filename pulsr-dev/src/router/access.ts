import { ROUTES } from './routes'
import type { Role } from '../store/auth.store'

export type RouteKey =
  | 'DASHBOARD'
  | 'PIXELS'
  | 'PIXEL_DETAIL'
  | 'CLIENTS'
  | 'CLIENT_DETAIL'
  | 'EXPORTS'
  | 'PRIVACY'
  | 'RBAC'
  | 'SETTINGS'

export type PermissionKey =
  | 'dashboard:view'
  | 'pixels:view'
  | 'pixels:manage'
  | 'clients:view'
  | 'clients:manage'
  | 'exports:view'
  | 'settings:view'
  | 'rbac:manage'

// Central access map for the entire frontend.
// Admin is always allowed everywhere by default.
export const ROUTE_ACCESS: Record<RouteKey, PermissionKey[]> = {
  DASHBOARD: ['dashboard:view'],
  PIXELS: ['pixels:view'],
  PIXEL_DETAIL: ['pixels:view'],
  CLIENTS: ['clients:view'],
  CLIENT_DETAIL: ['clients:view'],
  EXPORTS: ['exports:view'],
  PRIVACY: ['rbac:manage'],
  RBAC: ['rbac:manage'],
  SETTINGS: ['settings:view'],
}

export function canAccessRoute(opts: {
  routeKey: RouteKey
  roles: Array<Role | string>
  permissions: string[]
}): boolean {
  const normalizedRoles = new Set(opts.roles.map((r) => r.toString().toLowerCase()))
  if (normalizedRoles.has('admin')) return true

  const required = ROUTE_ACCESS[opts.routeKey] ?? []
  if (required.length === 0) return true

  const perms = new Set((opts.permissions ?? []).map((p) => p.toString()))
  return required.some((p) => perms.has(p))
}

export function routeKeyFromPathname(pathname: string): RouteKey | null {
  // Lightweight matcher for redirects/guards; prefer passing routeKey explicitly.
  if (pathname.startsWith(ROUTES.PIXELS.replace('/:pixelId', ''))) return 'PIXELS'
  if (pathname.startsWith('/clients/')) return 'CLIENTS'
  if (pathname === ROUTES.CLIENTS) return 'CLIENTS'
  if (pathname === ROUTES.EXPORTS) return 'EXPORTS'
  if (pathname === ROUTES.PRIVACY) return 'PRIVACY'
  if (pathname === ROUTES.RBAC) return 'RBAC'
  if (pathname === ROUTES.SETTINGS) return 'SETTINGS'
  if (pathname === ROUTES.DASHBOARD) return 'DASHBOARD'
  return null
}

