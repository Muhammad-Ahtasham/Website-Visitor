import { DEMO_MODE } from '../config/demo'
import {
  demoClientAnalytics,
  demoDashboardMetrics,
  demoDelay,
  demoRecentHits,
} from '../demo/demoRepository'
import { api } from './api.service'

export const ANALYTICS_QUERY_KEYS = {
  dashboard: (agencyId: string) => ['analytics', 'dashboard', agencyId] as const,
  recentHits: (agencyId: string) => ['analytics', 'recent-hits', agencyId] as const,
  clients: (agencyId: string) => ['analytics', 'clients', agencyId] as const,
}

type ApiResponse<T> = {
  success: boolean
  statusCode: number
  message: string
  data: T
  error: string | null
}

export interface DashboardMetrics {
  totalVisitors: number
  identifiedVisitors: number
  matchRate: number
  activePixels: number
  visitorTrend: Array<{ date: string; total: number; identified: number }>
}

export interface RecentHit {
  id: string
  pixelId: string
  pixelName: string
  visitorName: string | null
  pageUrl: string
  timestamp: string
  identified: boolean
}

export interface ClientAnalytic {
  clientId: string
  clientName: string
  pixelCount: number
  totalVisitors: number
  identifiedVisitors: number
  matchRate: number
}

export async function fetchDashboardMetrics(agencyId: string): Promise<DashboardMetrics> {
  if (DEMO_MODE) {
    void agencyId
    return demoDelay(demoDashboardMetrics())
  }
  const { data } = await api.get<ApiResponse<DashboardMetrics>>(
    `/agencies/${agencyId}/analytics/dashboard`
  )
  return data.data
}

export async function fetchRecentHits(agencyId: string, limit = 10): Promise<RecentHit[]> {
  if (DEMO_MODE) {
    void agencyId
    return demoDelay(demoRecentHits().slice(0, limit))
  }
  const { data } = await api.get<ApiResponse<RecentHit[]>>(`/agencies/${agencyId}/analytics/recent-hits`, {
    params: { limit },
  })
  return data.data ?? []
}

export async function fetchClientAnalytics(agencyId: string): Promise<ClientAnalytic[]> {
  if (DEMO_MODE) {
    void agencyId
    return demoDelay(demoClientAnalytics())
  }
  const { data } = await api.get<ApiResponse<ClientAnalytic[]>>(`/agencies/${agencyId}/analytics/clients`)
  return data.data ?? []
}
