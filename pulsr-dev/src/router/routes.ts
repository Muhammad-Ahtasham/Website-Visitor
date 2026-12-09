export const ROUTES = {
  LOGIN: '/login',
  MAGIC_LINK_SENT: '/login/sent',
  DASHBOARD: '/dashboard',
  PIXELS: '/pixels',
  PIXEL_DETAIL: '/pixels/:pixelId',
  CLIENTS: '/clients',
  CLIENT_DETAIL: '/clients/:clientId',
  EXPORTS: '/exports',
  PRIVACY: '/privacy',
  PRIVACY_DELETE_REQUEST: '/privacy/delete-request',
  RBAC: '/rbac',
  SETTINGS: '/settings',
} as const

export function pixelDetailPath(pixelId: string): string {
  return `/pixels/${pixelId}`
}

export function clientDetailPath(clientId: string): string {
  return `/clients/${clientId}`
}
