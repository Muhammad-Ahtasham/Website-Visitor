import { Navigate, useLocation } from 'react-router-dom'
import { DEMO_MODE, SKIP_AUTH } from '../config/demo'
import { useAuthStore } from '../store/auth.store'
import { ROUTES } from './routes'
import { Spinner } from '../components/ui/Spinner'
import { canAccessRoute, type RouteKey } from './access'

interface ProtectedRouteProps {
  children: React.ReactNode
  routeKey?: RouteKey
}

export function ProtectedRoute({ children, routeKey }: ProtectedRouteProps) {
  const { user, isLoading } = useAuthStore()
  const location = useLocation()


  if (DEMO_MODE || SKIP_AUTH) {
    return <>{children}</>
  }

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <Spinner size="lg" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location.pathname }} replace />
  }

  if (
    routeKey &&
    !canAccessRoute({
      routeKey,
      roles: user.roles ?? [],
      permissions: user.permissions ?? [],
    })
  ) {
    return <Navigate to={ROUTES.DASHBOARD} replace />
  }

  return <>{children}</>
}
