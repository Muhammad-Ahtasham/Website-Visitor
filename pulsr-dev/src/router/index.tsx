import { lazy, Suspense } from 'react'
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from 'react-router-dom'
import { ProtectedRoute } from './ProtectedRoute'
import { RouteErrorFallback } from './RouteErrorFallback'
import { ROUTES } from './routes'
import { AppShell } from '../components/layout/AppShell'
import { Spinner } from '../components/ui/Spinner'

const LoginPage = lazy(() => import('../pages/auth/LoginPage'))
const MagicLinkSentPage = lazy(() => import('../pages/auth/MagicLinkSentPage'))
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage'))
const PixelsPage = lazy(() => import('../pages/pixels/PixelsPage'))
const PixelDetailPage = lazy(() => import('../pages/pixels/PixelDetailPage'))
const ClientsPage = lazy(() => import('../pages/clients/ClientsPage'))
const ClientDetailPage = lazy(() => import('../pages/clients/ClientDetailPage'))
const ExportsPage = lazy(() => import('../pages/exports/ExportsPage'))
const PrivacyPage = lazy(() => import('../pages/privacy/PrivacyPage'))
const PublicDeleteRequestPage = lazy(() => import('../pages/privacy/PublicDeleteRequestPage'))
const RbacPage = lazy(() => import('../pages/rbac/RbacPage'))
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage'))

function PageLoader() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: 300 }}>
      <Spinner size="lg" />
    </div>
  )
}

const router = createBrowserRouter([
  {
    element: <Outlet />,
    errorElement: <RouteErrorFallback />,
    children: [
      {
        path: '/',
        element: <Navigate to={ROUTES.PIXELS} replace />,
      },
      {
        path: ROUTES.LOGIN,
        element: (
          <Suspense fallback={<PageLoader />}>
            <LoginPage />
          </Suspense>
        ),
      },
      {
        path: ROUTES.MAGIC_LINK_SENT,
        element: (
          <Suspense fallback={<PageLoader />}>
            <MagicLinkSentPage />
          </Suspense>
        ),
      },
      {
        path: ROUTES.PRIVACY_DELETE_REQUEST,
        element: (
          <Suspense fallback={<PageLoader />}>
            <PublicDeleteRequestPage />
          </Suspense>
        ),
      },
      {
        element: (
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        ),
        children: [
          {
            path: ROUTES.DASHBOARD,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="DASHBOARD">
                  <DashboardPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
          {
            path: ROUTES.PIXELS,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="PIXELS">
                  <PixelsPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
          {
            path: ROUTES.PIXEL_DETAIL,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="PIXEL_DETAIL">
                  <PixelDetailPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
          {
            path: ROUTES.CLIENTS,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="CLIENTS">
                  <ClientsPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
          {
            path: ROUTES.CLIENT_DETAIL,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="CLIENT_DETAIL">
                  <ClientDetailPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
          {
            path: ROUTES.EXPORTS,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="EXPORTS">
                  <ExportsPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
          {
            path: ROUTES.PRIVACY,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="PRIVACY">
                  <PrivacyPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
          {
            path: ROUTES.SETTINGS,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="SETTINGS">
                  <SettingsPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
          {
            path: ROUTES.RBAC,
            element: (
              <Suspense fallback={<PageLoader />}>
                <ProtectedRoute routeKey="RBAC">
                  <RbacPage />
                </ProtectedRoute>
              </Suspense>
            ),
          },
        ],
      },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
