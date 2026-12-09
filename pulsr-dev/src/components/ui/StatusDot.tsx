import styles from './StatusDot.module.css'
import { cn } from '../../utils/cn'

type StatusDotVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'accent'

interface StatusDotProps {
  variant: StatusDotVariant
  pulse?: boolean
  className?: string
}

export function StatusDot({ variant, pulse = false, className }: StatusDotProps) {
  return (
    <span
      className={cn(styles.dot, styles[variant], pulse && styles.pulse, className)}
    />
  )
}
