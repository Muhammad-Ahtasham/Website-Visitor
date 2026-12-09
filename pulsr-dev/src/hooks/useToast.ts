import { useCallback } from 'react'
import { useUiStore } from '../store/ui.store'

type ToastVariant = 'success' | 'warning' | 'danger' | 'info'

export function useToast() {
  const { toasts, addToast, removeToast } = useUiStore()

  const toast = useCallback(
    (message: string, variant: ToastVariant = 'info', duration = 4000) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
      addToast({ id, message, variant, duration })
    },
    [addToast]
  )

  const dismiss = useCallback(
    (id: string) => removeToast(id),
    [removeToast]
  )

  return { toasts, toast, dismiss }
}
