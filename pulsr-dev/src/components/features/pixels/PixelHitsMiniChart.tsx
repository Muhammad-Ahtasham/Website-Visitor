import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format, parseISO, startOfDay, subDays } from 'date-fns'
import styles from './PixelHitsMiniChart.module.css'
import type { PixelHit } from '../../../models/pixel.model'

type ChartPoint = {
  date: string
  label: string
  hits: number
}

function buildSeries(hits: PixelHit[], days = 14): ChartPoint[] {
  const today = startOfDay(new Date())
  const points: ChartPoint[] = []
  const byDay = new Map<string, number>()

  for (const h of hits) {
    const iso = h.timestamp
    const day = startOfDay(parseISO(iso)).toISOString().slice(0, 10)
    byDay.set(day, (byDay.get(day) ?? 0) + 1)
  }

  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(today, i)
    const key = d.toISOString().slice(0, 10)
    points.push({
      date: key,
      label: format(d, 'MMM d'),
      hits: byDay.get(key) ?? 0,
    })
  }
  return points
}

export function PixelHitsMiniChart({ hits }: { hits: PixelHit[] }) {
  const data = buildSeries(hits, 14)

  return (
    <div className={styles.wrapper} aria-label="Hits chart">
      <div className={styles.header}>
        <div className={styles.title}>Hits trend</div>
        <div className={styles.sub}>Last 14 days</div>
      </div>
      <div className={styles.chart}>
        <ResponsiveContainer width="100%" height={140}>
          <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="gradHits" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-series-primary)" stopOpacity={0.32} />
                <stop offset="95%" stopColor="var(--chart-series-primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              interval={3}
            />
            <YAxis
              tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={28}
              allowDecimals={false}
            />
            <Tooltip
              labelFormatter={(label) => label}
              formatter={(value) => [value, 'Hits']}
              contentStyle={{
                background: 'var(--chart-tooltip-bg)',
                border: '1px solid var(--chart-tooltip-border)',
                borderRadius: 8,
                color: 'var(--chart-tooltip-text)',
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="hits"
              stroke="var(--chart-series-primary)"
              strokeWidth={2}
              fill="url(#gradHits)"
              name="Hits"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

