import { useMemo } from 'react'
import { useAuthStore } from '../store/auth.store'

export function usePermissions() {
  const user = useAuthStore((s) => s.user)

  return useMemo(() => {
    const roles = (user?.roles ?? []).map((r) => String(r).toLowerCase())
    const isAdmin = roles.includes('admin')
    const perms = new Set((user?.permissions ?? []).map(String))
    const has = (p: string) => isAdmin || perms.has(p)
    return { isAdmin, has }
  }, [user])
}

