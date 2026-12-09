import styles from './Card.module.css'
import { cn } from '../../utils/cn'

interface CardProps {
  children: React.ReactNode
  className?: string
  padded?: boolean
  active?: boolean
  onClick?: () => void
}

export function Card({ children, className, padded = true, active = false, onClick }: CardProps) {
  return (
    <div
      className={cn(styles.card, padded && styles.padded, active && styles.active, className)}
      onClick={onClick}
      style={onClick ? { cursor: 'pointer' } : undefined}
    >
      {children}
    </div>
  )
}
