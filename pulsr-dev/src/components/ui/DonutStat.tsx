import styles from './DonutStat.module.css'
import type { CSSProperties } from 'react'

interface DonutStatProps {
  value: number // 0..100
  label: string
  centerText: string
  size?: number // px
  colorVar?: string // CSS var or color string
}

export function DonutStat({ value, label, centerText, size = 42, colorVar = 'var(--status-success)' }: DonutStatProps) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0))
  const stroke = 7
  const r = (size - stroke) / 2
  const cx = size / 2
  const cy = size / 2 + 0.5

  const circumference = 2 * Math.PI * r
  const dashOffset = circumference * (1 - clamped / 100)

  const wrapperStyle: CSSProperties = { ['--donut-color' as string]: colorVar } as CSSProperties

  return (
    <div className={styles.wrapper} style={wrapperStyle}>
      <svg className={styles.svg} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={label} role="img">
        <circle className={styles.track} cx={cx} cy={cy} r={r} strokeWidth={stroke} />
        <circle
          className={styles.progress}
          cx={cx}
          cy={cy}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cy})`}
        />
        <text x={cx} y={cy} className={styles.centerText}>
          {centerText}
        </text>
      </svg>
      <div className={styles.label}>{label}</div>
    </div>
  )
}

