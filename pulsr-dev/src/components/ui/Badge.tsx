import styles from './Badge.module.css'
import { cn } from '../../utils/cn'

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'accent'

interface BadgeProps {
  variant: BadgeVariant
  label: string
  dot?: boolean
  className?: string
}

export function Badge({ variant, label, dot = false, className }: BadgeProps) {
  return (
    <span className={cn(styles.badge, styles[variant], className)}>
      {dot && <span className={styles.dot} />}
      {label}
    </span>
  )
}
