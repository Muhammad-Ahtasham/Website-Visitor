import styles from './Skeleton.module.css'
import { cn } from '../../utils/cn'

interface SkeletonProps {
  width?: string | number
  height?: string | number
  className?: string
  borderRadius?: string
}

export function Skeleton({ width, height = 16, className, borderRadius }: SkeletonProps) {
  return (
    <span
      className={cn(styles.skeleton, className)}
      style={{
        display: 'block',
        width: width ?? '100%',
        height,
        borderRadius,
      }}
    />
  )
}
