import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { format, parseISO } from 'date-fns'
import styles from './VisitorChart.module.css'
import { Skeleton } from '../../ui/Skeleton'

interface DataPoint {
  date: string
  total: number
  identified: number
}

interface VisitorChartProps {
  data: DataPoint[]
  loading?: boolean
}

export function VisitorChart({ data, loading }: VisitorChartProps) {
  if (loading) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.header}>
          <Skeleton height={20} width={180} />
        </div>
        <Skeleton height={220} />
      </div>
    )
  }

  const formatted = data.map((d) => ({
    ...d,
    label: format(parseISO(d.date), 'MMM d'),
  }))

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <h3 className={styles.title}>Visitor Trends — Last 30 Days</h3>
        <div className={styles.legend}>
          <div className={styles.legendItem}>
            <span
              className={styles.legendDot}
              style={{ background: 'var(--chart-series-muted)' }}
            />
            Total
          </div>
          <div className={styles.legendItem}>
            <span
              className={styles.legendDot}
              style={{ background: 'var(--chart-series-primary)' }}
            />
            Identified
          </div>
        </div>
      </div>
      <div className={styles.chartArea}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={formatted} margin={{ top: 6, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--chart-series-muted)" stopOpacity={0.45} />
              <stop offset="95%" stopColor="var(--chart-series-muted)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradIdentified" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--chart-series-primary)" stopOpacity={0.28} />
              <stop offset="95%" stopColor="var(--chart-series-primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={18}
          />
          <YAxis
            tick={{ fill: 'var(--chart-axis)', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip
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
            dataKey="total"
            stroke="var(--chart-series-muted)"
            strokeWidth={2}
            fill="url(#gradTotal)"
            name="Total"
          />
          <Area
            type="monotone"
            dataKey="identified"
            stroke="var(--chart-series-primary)"
            strokeWidth={2}
            fill="url(#gradIdentified)"
            name="Identified"
          />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
