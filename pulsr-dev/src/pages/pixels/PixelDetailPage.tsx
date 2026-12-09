import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import styles from './PixelDetailPage.module.css'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/ui/Skeleton'
import { PixelSnippet } from '../../components/features/pixels/PixelSnippet'
import { LiveHitStream } from '../../components/features/pixels/LiveHitStream'
import { MatchRateGauge } from '../../components/features/analytics/MatchRateGauge'
import { usePixel, usePixelHits, usePixelHitStats, usePixelCapturedFields } from '../../hooks/usePixels'
import { PixelHitsMiniChart } from '../../components/features/pixels/PixelHitsMiniChart'
import { formatDate, formatRelativeTime, formatNumber, formatPercent } from '../../utils/format'
import { ROUTES } from '../../router/routes'

const STATUS_VARIANT = {
  active:     'success',
  inactive:   'neutral',
  unverified: 'warning',
} as const

export default function PixelDetailPage() {
  const { pixelId } = useParams<{ pixelId: string }>()
  const navigate = useNavigate()
  const { data: pixel, isLoading, error } = usePixel(pixelId ?? '')
  const { hits } = usePixelHits(pixelId ?? '', { limit: 50, page: 1, refetchInterval: 10_000 })
  const { stats, isLoading: statsLoading } = usePixelHitStats(pixelId ?? '')
  const [capturedFieldsPage, setCapturedFieldsPage] = useState(1)
  const {
    fields: capturedFields,
    scannedHits,
    isLoading: capturedFieldsLoading,
    page: capturedPage,
    pages: capturedPages,
  } = usePixelCapturedFields(pixelId ?? '', { page: capturedFieldsPage, limit: 10 })

  if (isLoading) {
    return (
      <div>
        <Skeleton height={20} width={120} className={styles.back as string} />
        <div className={styles.layout}>
          <div>
            <div style={{ marginBottom: 16 }}>
              <Skeleton height={160} borderRadius="12px" />
            </div>
            <Skeleton height={200} borderRadius="12px" />
          </div>
          <Skeleton height={300} borderRadius="12px" />
        </div>
      </div>
    )
  }

  if (error || !pixel) {
    return (
      <div>
        <Link to={ROUTES.PIXELS} className={styles.back}>← Pixels</Link>
        <p style={{ color: 'var(--status-danger)' }}>Failed to load pixel.</p>
      </div>
    )
  }

  const totalHits = statsLoading ? pixel.totalHits : stats.totalHits
  const identifiedHits = statsLoading ? pixel.identifiedHits : stats.identifiedHits
  const anonymousHits = statsLoading ? totalHits - identifiedHits : stats.anonymousHits
  const matchRate = statsLoading
    ? (totalHits > 0 ? (identifiedHits / totalHits) * 100 : 0)
    : stats.matchRate

  return (
    <>
      <Link to={ROUTES.PIXELS} className={styles.back}>← Back to Pixels</Link>

      <div className={styles.layout}>
        <div>
          <Card className={styles.metaCard}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)', fontWeight: 700, color: 'var(--text-primary)' }}>
                {pixel.name}
              </h2>
              <Badge variant={STATUS_VARIANT[pixel.status]} label={pixel.status} dot />
            </div>
            <div className={styles.metaUrl}>{pixel.targetUrl}</div>
            <div className={styles.metaGrid}>
              <div className={styles.metaItem}>
                <div className={styles.metaLabel}>Created</div>
                <div className={styles.metaValue}>{formatDate(pixel.createdAt)}</div>
              </div>
              <div className={styles.metaItem}>
                <div className={styles.metaLabel}>Last Hit</div>
                <div className={styles.metaValue}>
                  {pixel.lastHitAt ? formatRelativeTime(pixel.lastHitAt) : '—'}
                </div>
              </div>
            </div>
          </Card>

          <Card className={styles.snippetCard}>
            <PixelSnippet pixelId={pixel.id} pageUrl={pixel.targetUrl} snippetUrl={pixel.snippetUrl} />
          </Card>

          <Card className={styles.capturedFieldsCard}>
            <div className={styles.capturedFieldsHeader}>
              <h3>Captured Fields</h3>
              <span>Scanned profiles: {formatNumber(scannedHits)}</span>
            </div>
            {capturedFieldsLoading ? (
              <div className={styles.capturedFieldsEmpty}>Loading captured fields…</div>
            ) : capturedFields.length === 0 ? (
              <div className={styles.capturedFieldsEmpty}>No captured/enriched fields found yet.</div>
            ) : (
              <div className={styles.capturedFieldsTableWrap}>
                <table className={styles.capturedFieldsTable}>
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Count</th>
                      <th>Latest Sample</th>
                      <th>Last Seen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {capturedFields.map((field) => (
                      <tr key={field.key}>
                        <td>{field.label}</td>
                        <td>{formatNumber(field.count)}</td>
                        <td title={field.samples.join(', ')}>
                          {field.samples.length > 0 ? field.samples[0] : '—'}
                        </td>
                        <td>{field.lastSeenAt ? formatRelativeTime(field.lastSeenAt) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!capturedFieldsLoading && capturedPages > 1 && (
              <div className={styles.capturedFieldsPagination}>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={capturedPage <= 1}
                  onClick={() => setCapturedFieldsPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span>Page {capturedPage} of {capturedPages}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={capturedPage >= capturedPages}
                  onClick={() => setCapturedFieldsPage((p) => Math.min(capturedPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            )}
          </Card>

          <LiveHitStream pixelId={pixel.id} />
        </div>

        <div className={styles.rightPanel}>
          <Card className={styles.matchModuleCard}>
            <div className={styles.matchModuleTop}>
              <MatchRateGauge rate={matchRate} />
            </div>
            <div className={styles.statsCard}>
              <div className={styles.statRow}>
                <span className={styles.statLabel}>Total Hits</span>
                <span className={styles.statVal}>{formatNumber(totalHits)}</span>
              </div>
              <div className={styles.statRow}>
                <span className={styles.statLabel}>Identified</span>
                <span className={styles.statVal}>{formatNumber(identifiedHits)}</span>
              </div>
              <div className={styles.statRow}>
                <span className={styles.statLabel}>Anonymous</span>
                <span className={styles.statVal}>{formatNumber(anonymousHits)}</span>
              </div>
              <div className={styles.statRow}>
                <span className={styles.statLabel}>Match Rate</span>
                <span className={styles.statVal}>{formatPercent(matchRate, 0)}</span>
              </div>
            </div>

            <div className={styles.matchModuleChart}>
              <PixelHitsMiniChart hits={hits} />
            </div>
          </Card>

          <Button
            className={styles.exportBtn}
            variant="primary"
            onClick={() => navigate(`${ROUTES.EXPORTS}?pixelId=${pixel.id}`)}
          >
            Export data →
          </Button>
        </div>
      </div>
    </>
  )
}
