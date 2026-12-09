import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { DEMO_MODE } from '../config/demo'
import { useAuthStore } from '../store/auth.store'
import { loginWithPassword, logout as apiLogout } from '../services/auth.service'
import { ROUTES } from '../router/routes'
import { useToast } from './useToast'

export function useAuth() {
  const { user, isLoading } = useAuthStore()
  const navigate = useNavigate()
  const { toast } = useToast()

  const login = useCallback(async (email: string, password: string) => {
    await loginWithPassword(email, password)
  }, [])

  const logout = useCallback(async () => {
    if (DEMO_MODE) {
      useAuthStore.getState().clearAuth()
      navigate(ROUTES.PIXELS)
      return
    }
    try {
      await apiLogout()
      useAuthStore.getState().clearAuth()
      navigate(ROUTES.LOGIN)
    } catch {
      toast('Failed to sign out', 'danger')
    }
  }, [navigate, toast])

  return { user, isLoading, login, logout }
}
