import { useQuery } from '@tanstack/react-query'
import {
  fetchDashboardMetrics,
  fetchRecentHits,
  fetchClientAnalytics,
  ANALYTICS_QUERY_KEYS,
} from '../services/analytics.service'
import { useAgencyStore } from '../store/agency.store'

export function useAnalytics() {
  const agencyId = useAgencyStore((s) => s.currentAgency?.id ?? '')

  const metricsQuery = useQuery({
    queryKey: ANALYTICS_QUERY_KEYS.dashboard(agencyId),
    queryFn: () => fetchDashboardMetrics(agencyId),
    enabled: !!agencyId,
    refetchInterval: 60_000,
  })

  const recentHitsQuery = useQuery({
    queryKey: ANALYTICS_QUERY_KEYS.recentHits(agencyId),
    queryFn: () => fetchRecentHits(agencyId),
    enabled: !!agencyId,
    refetchInterval: 30_000,
  })

  const clientsQuery = useQuery({
    queryKey: ANALYTICS_QUERY_KEYS.clients(agencyId),
    queryFn: () => fetchClientAnalytics(agencyId),
    enabled: !!agencyId,
  })

  return {
    metrics: metricsQuery.data,
    metricsLoading: metricsQuery.isLoading,
    recentHits: recentHitsQuery.data ?? [],
    recentHitsLoading: recentHitsQuery.isLoading,
    clientAnalytics: clientsQuery.data ?? [],
    clientAnalyticsLoading: clientsQuery.isLoading,
  }
}
