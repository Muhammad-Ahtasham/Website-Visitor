import { create } from 'zustand'

interface Toast {
  id: string
  message: string
  variant: 'success' | 'warning' | 'danger' | 'info'
  duration?: number
}

interface UiState {
  toasts: Toast[]
  addToast: (toast: Toast) => void
  removeToast: (id: string) => void
  mobileNavOpen: boolean
  setMobileNavOpen: (open: boolean) => void
  toggleMobileNav: () => void
}

export const useUiStore = create<UiState>((set) => ({
  toasts: [],
  addToast: (toast) =>
    set((state) => ({ toasts: [...state.toasts, toast] })),
  removeToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  mobileNavOpen: false,
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  toggleMobileNav: () =>
    set((state) => ({ mobileNavOpen: !state.mobileNavOpen })),
}))
