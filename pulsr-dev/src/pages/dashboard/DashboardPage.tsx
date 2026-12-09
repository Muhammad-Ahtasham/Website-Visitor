import { useNavigate } from 'react-router-dom'
import styles from './DashboardPage.module.css'
import { MetricCard } from '../../components/features/analytics/MetricCard'
import { VisitorChart } from '../../components/features/analytics/VisitorChart'
import { DataTable } from '../../components/ui/DataTable'
import { StatusDot } from '../../components/ui/StatusDot'
import { useAnalytics } from '../../hooks/useAnalytics'
import { formatNumber, formatPercent, formatRelativeTime } from '../../utils/format'
import { clientDetailPath } from '../../router/routes'

export default function DashboardPage() {
  const { metrics, metricsLoading, recentHits, recentHitsLoading, clientAnalytics, clientAnalyticsLoading } =
    useAnalytics()
  const navigate = useNavigate()

  const columns = [
    { key: 'clientName', header: 'Client', sortable: true },
    { key: 'pixelCount', header: 'Pixels', sortable: true, render: (row: typeof clientAnalytics[0]) => formatNumber(row.pixelCount) },
    { key: 'totalVisitors', header: 'Visitors', sortable: true, render: (row: typeof clientAnalytics[0]) => formatNumber(row.totalVisitors) },
    { key: 'identifiedVisitors', header: 'Identified', sortable: true, render: (row: typeof clientAnalytics[0]) => formatNumber(row.identifiedVisitors) },
    { key: 'matchRate', header: 'Match Rate', sortable: true, render: (row: typeof clientAnalytics[0]) => formatPercent(row.matchRate) },
  ]

  return (
    <div className={styles.page}>
      <div className={styles.metrics}>
        <MetricCard label="Total Visitors" value={metrics ? formatNumber(metrics.totalVisitors) : '—'} loading={metricsLoading} />
        <MetricCard label="Identified" value={metrics ? formatNumber(metrics.identifiedVisitors) : '—'} loading={metricsLoading} />
        <MetricCard label="Match Rate" value={metrics ? formatPercent(metrics.matchRate) : '—'} loading={metricsLoading} />
        <MetricCard label="Active Pixels" value={metrics ? formatNumber(metrics.activePixels) : '—'} loading={metricsLoading} />
      </div>

      <div className={styles.charts}>
        <VisitorChart data={metrics?.visitorTrend ?? []} loading={metricsLoading} />

        <div className={styles.recentCard}>
          <h3 className={styles.recentTitle}>Recent Activity</h3>
          {recentHitsLoading ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>Loading…</p>
          ) : recentHits.length === 0 ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>No recent activity</p>
          ) : (
            recentHits.map((hit) => (
              <div key={hit.id} className={styles.hitRow}>
                <StatusDot variant={hit.identified ? 'success' : 'neutral'} />
                <span className={styles.hitName}>{hit.visitorName ?? 'Anonymous'}</span>
                <span className={styles.hitPage}>{hit.pageUrl}</span>
                <span className={styles.hitPixel}>{hit.pixelName}</span>
                <span className={styles.hitTime}>{formatRelativeTime(hit.timestamp)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className={styles.clientsSection}>
        <h2 className={styles.sectionTitle}>Clients Overview</h2>
        <DataTable
          columns={columns as Parameters<typeof DataTable>[0]['columns']}
          data={clientAnalytics as unknown as Record<string, unknown>[]}
          loading={clientAnalyticsLoading}
          keyExtractor={(row) => String(row['clientId'])}
          onRowClick={(row) => navigate(clientDetailPath(String(row['clientId'])))}
          emptyMessage="No clients yet"
        />
      </div>
    </div>
  )
}
