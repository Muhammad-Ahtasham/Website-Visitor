import { useEffect } from 'react'
import styles from './Toast.module.css'
import { cn } from '../../utils/cn'
import { useUiStore } from '../../store/ui.store'

interface ToastItemProps {
  id: string
  message: string
  variant: 'success' | 'warning' | 'danger' | 'info'
  duration?: number
}

function ToastItem({ id, message, variant, duration = 4000 }: ToastItemProps) {
  const removeToast = useUiStore((s) => s.removeToast)

  useEffect(() => {
    const timer = setTimeout(() => removeToast(id), duration)
    return () => clearTimeout(timer)
  }, [id, duration, removeToast])

  return (
    <div className={cn(styles.toast, styles[variant])}>
      <p className={styles.message}>{message}</p>
      <div
        className={styles.progress}
        style={{ '--duration': `${duration}ms` } as React.CSSProperties}
      />
    </div>
  )
}

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts)

  return (
    <div className={styles.container}>
      {toasts.map((t) => (
        <ToastItem key={t.id} {...t} />
      ))}
    </div>
  )
}
