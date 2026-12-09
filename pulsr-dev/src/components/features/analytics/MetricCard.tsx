import styles from './MetricCard.module.css'
import { Skeleton } from '../../ui/Skeleton'

interface MetricCardProps {
  label: string
  value: string | number
  sub?: string
  loading?: boolean
  trend?: { value: number; label: string }
}

export function MetricCard({ label, value, sub, loading, trend }: MetricCardProps) {
  return (
    <div className={styles.card}>
      <span className={styles.label}>{label}</span>
      {loading ? (
        <>
          <Skeleton height={40} width={120} />
          <Skeleton height={14} width={80} />
        </>
      ) : (
        <>
          <span className={styles.value}>{value}</span>
          {trend && (
            <span className={`${styles.trend} ${trend.value >= 0 ? styles.trendUp : styles.trendDown}`}>
              {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}% {trend.label}
            </span>
          )}
          {sub && <span className={styles.sub}>{sub}</span>}
        </>
      )}
    </div>
  )
}
