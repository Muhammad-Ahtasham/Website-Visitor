import styles from './MatchRateGauge.module.css'

interface MatchRateGaugeProps {
  rate: number
  size?: number
}

export function MatchRateGauge({ rate, size = 140 }: MatchRateGaugeProps) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(rate) ? rate : 0))
  const cx = size / 2
  const cy = size / 2 + 10
  const stroke = 12
  const r = Math.max(34, (size - stroke) / 2 - 6)

  // Semi-circle gauge: 180° arc length is πr
  const arcLength = Math.PI * r
  // Small gap makes filled vs unfilled easier to see
  const gap = 2
  const dashOffset = (arcLength - gap) * (1 - clamped / 100)

  return (
    <div className={styles.wrapper}>
      <svg className={styles.svg} width={size} height={size * 0.78}>
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          className={styles.track}
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          className={styles.fill}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={arcLength - gap}
          strokeDashoffset={dashOffset}
        />
        <text x={cx} y={cy - 18} className={styles.value}>
          {clamped.toFixed(0)}%
        </text>
        <text x={cx} y={cy + 8} className={styles.sub}>
          Match rate
        </text>
      </svg>
      <span className={styles.label}>Identity Match Rate</span>
    </div>
  )
}
