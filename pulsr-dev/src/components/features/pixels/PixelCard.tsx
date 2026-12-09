import { useNavigate } from 'react-router-dom'
import styles from './PixelCard.module.css'
import { Badge } from '../../ui/Badge'
import { Button } from '../../ui/Button'
import { DonutStat } from '../../ui/DonutStat'
import { formatRelativeTime, formatNumber, formatPercent } from '../../../utils/format'
import { pixelDetailPath } from '../../../router/routes'
import type { Pixel } from '../../../models/pixel.model'

const STATUS_VARIANT = {
  active:     'success',
  inactive:   'neutral',
  unverified: 'warning',
} as const

interface PixelCardProps {
  pixel: Pixel
  onEdit?: () => void
  onDelete?: () => void
  onCopySnippet?: () => void
  onDuplicateHitsDev?: () => void
  duplicateHitsLoading?: boolean
}

export function PixelCard({
  pixel,
  onEdit,
  onDelete,
  onCopySnippet,
  onDuplicateHitsDev,
  duplicateHitsLoading = false,
}: PixelCardProps) {
  const navigate = useNavigate()
  const derivedTotalHits = pixel.totalHits
  const derivedIdentifiedHits = pixel.identifiedHits
  const derivedIdentifiedPercent = derivedTotalHits > 0 ? (derivedIdentifiedHits / derivedTotalHits) * 100 : 0
  const derivedMatchRate = pixel.matchRate

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.nameArea}>
          <div className={styles.name}>{pixel.name}</div>
          <div className={styles.url}>{pixel.targetUrl}</div>
        </div>
        <div className={styles.headerRight}>
          <Badge
            variant={STATUS_VARIANT[pixel.status]}
            label={pixel.status.charAt(0).toUpperCase() + pixel.status.slice(1)}
            dot
          />
          {onEdit && (
            <button className={styles.iconBtn} onClick={onEdit} title="Edit pixel" type="button">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
          )}
          {onDelete && (
            <button className={`${styles.iconBtn} ${styles.iconBtnDanger}`} onClick={onDelete} title="Delete pixel" type="button">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                <path d="M10 11v6M14 11v6"/>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <div className={styles.statLabel}>Total Hits</div>
          <div className={styles.statValue}>{formatNumber(derivedTotalHits)}</div>
        </div>
        <div className={styles.stat}>
          <DonutStat
            value={derivedMatchRate}
            label="Match Rate"
            centerText={formatPercent(derivedMatchRate, 0)}
            colorVar="var(--status-success)"
            size={38}
          />
        </div>
        <div className={styles.stat}>
          <DonutStat
            value={derivedIdentifiedPercent}
            label="Identified"
            centerText={formatNumber(derivedIdentifiedHits)}
            colorVar="var(--status-info)"
            size={38}
          />
        </div>
      </div>

      {pixel.lastHitAt ? (
        <div className={styles.lastHit}>
          Last hit {formatRelativeTime(pixel.lastHitAt)}
        </div>
      ) : (
        <div className={styles.lastHit}>No hits yet</div>
      )}

      <div className={styles.actions}>
        <Button size="sm" variant="ghost" onClick={() => navigate(pixelDetailPath(pixel.id))}>
          View details
        </Button>
        {/* {onDuplicateHitsDev && (
          <Button
            size="sm"
            variant="ghost"
            loading={duplicateHitsLoading}
            onClick={onDuplicateHitsDev}
          >
            Duplicate hits (dev)
          </Button>
        )} */}
        {onCopySnippet && (
          <Button
            size="sm"
            variant="ghost"
            onClick={onCopySnippet}
          >
            Copy snippet
          </Button>
        )}
      </div>
    </div>
  )
}
