import { create } from 'zustand'

export type Role = 'admin' | 'user'

export interface AuthUser {
  id: string
  email: string
  roles: Role[] | string[]
  permissions?: string[]
}

interface AuthState {
  accessToken: string | null
  user: AuthUser | null
  isLoading: boolean
  setAuth: (payload: { accessToken: string | null; user: AuthUser | null }) => void
  setLoading: (loading: boolean) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isLoading: true,
  setAuth: ({ accessToken, user }) => set({ accessToken, user }),
  setLoading: (isLoading) => set({ isLoading }),
  clearAuth: () => set({ accessToken: null, user: null, isLoading: false }),
}))
