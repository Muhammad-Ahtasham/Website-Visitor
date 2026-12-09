import { Link, useNavigate, useParams } from 'react-router-dom'
import styles from './ClientDetailPage.module.css'
import { Card } from '../../components/ui/Card'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/ui/EmptyState'
import { MatchRateGauge } from '../../components/features/analytics/MatchRateGauge'
import { useClient, useDeleteClient } from '../../hooks/useClients'
import { usePixels } from '../../hooks/usePixels'
import { PixelCard } from '../../components/features/pixels/PixelCard'
import { formatDate, formatNumber, formatPercent } from '../../utils/format'
import { ROUTES } from '../../router/routes'

export default function ClientDetailPage() {
  const { clientId } = useParams<{ clientId: string }>()
  const navigate = useNavigate()
  const { data: client, isLoading, error } = useClient(clientId ?? '')
  const { pixels, isLoading: pixelsLoading } = usePixels()
  const deleteMutation = useDeleteClient()

  const handleDelete = async () => {
    if (!clientId) return
    if (!window.confirm(`Delete "${client?.name}"? This cannot be undone.`)) return
    await deleteMutation.mutateAsync(clientId)
    navigate(ROUTES.CLIENTS)
  }

  if (isLoading) {
    return (
      <div>
        <Skeleton height={20} width={120} className={styles.back as string} />
        <div className={styles.layout}>
          <Skeleton height={200} borderRadius="12px" />
          <Skeleton height={280} borderRadius="12px" />
        </div>
      </div>
    )
  }

  if (error || !client) {
    return (
      <div>
        <Link to={ROUTES.CLIENTS} className={styles.back}>
          ← Clients
        </Link>
        <p style={{ color: 'var(--status-danger)' }}>Failed to load client.</p>
      </div>
    )
  }

  const matchRatePct =
    client.totalVisitors > 0
      ? (client.identifiedVisitors / client.totalVisitors) * 100
      : 0
  const clientPixels = pixels.filter((pixel) => pixel.clientId === client.id)

  return (
    <>
      <Link to={ROUTES.CLIENTS} className={styles.back}>
        ← Back to Clients
      </Link>

      <div className={styles.layout}>
        <div>
          <Card className={styles.metaCard}>
            <div className={styles.metaHeader}>
              <h2
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'var(--text-xl)',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  marginBottom: 8,
                }}
              >
                {client.name}
              </h2>
              <button
                className={styles.deleteBtn}
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
                title="Delete client"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
              </button>
            </div>
            <a
              href={client.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className={styles.metaUrl}
            >
              {client.websiteUrl}
            </a>
            <div className={styles.metaGrid}>
              <div className={styles.metaItem}>
                <div className={styles.metaLabel}>Industry</div>
                <div className={styles.metaValue}>{client.industry ?? '—'}</div>
              </div>
              <div className={styles.metaItem}>
                <div className={styles.metaLabel}>Created</div>
                <div className={styles.metaValue}>{formatDate(client.createdAt)}</div>
              </div>
            </div>
          </Card>

          <Card className={styles.pixelsCard}>
            <div className={styles.pixelsHeader}>
              <h3 className={styles.pixelsTitle}>Client pixels</h3>
              <span className={styles.pixelsCount}>{formatNumber(clientPixels.length)}</span>
            </div>

            {pixelsLoading ? (
              <div className={styles.pixelsGrid}>
                {Array.from({ length: 2 }).map((_, index) => (
                  <Skeleton key={index} height={200} borderRadius="12px" />
                ))}
              </div>
            ) : clientPixels.length === 0 ? (
              <EmptyState
                heading="No pixels for this client"
                description="Create a pixel from the Pixels page and assign it to this client."
              />
            ) : (
              <div className={styles.pixelsGrid}>
                {clientPixels.map((pixel) => (
                  <div key={pixel.id} className={styles.pixelTile}>
                    <PixelCard pixel={pixel} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div>
          <Card className={styles.gaugeCard}>
            <MatchRateGauge rate={matchRatePct} />
          </Card>

          <Card className={styles.statsCard}>
            <div className={styles.statRow}>
              <span className={styles.statLabel}>Pixels</span>
              <span className={styles.statVal}>{formatNumber(client.pixelCount)}</span>
            </div>
            <div className={styles.statRow}>
              <span className={styles.statLabel}>Total visitors</span>
              <span className={styles.statVal}>{formatNumber(client.totalVisitors)}</span>
            </div>
            <div className={styles.statRow}>
              <span className={styles.statLabel}>Identified</span>
              <span className={styles.statVal}>{formatNumber(client.identifiedVisitors)}</span>
            </div>
            <div className={styles.statRow}>
              <span className={styles.statLabel}>Match rate</span>
              <span className={styles.statVal}>{formatPercent(matchRatePct)}</span>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
