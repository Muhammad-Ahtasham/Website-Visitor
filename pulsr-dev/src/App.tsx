import { useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppRouter } from './router'
import { DEMO_MODE, SKIP_AUTH } from './config/demo'
import { DEMO_AGENCY } from './demo/demoRepository'
import { configureApi } from './services/api.service'
import { fetchMe, getStoredToken } from './services/auth.service'
import { useAgencyStore } from './store/agency.store'
import { useAuthStore } from './store/auth.store'
import { ToastContainer } from './components/ui/Toast'
import './styles/globals.css'
import './styles/animations.css'
import type { Agency } from './models/agency.model'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: 1,
    },
  },
})

function AuthInitializer() {
  const { setAuth, setLoading, clearAuth } = useAuthStore()

  useEffect(() => {
    if (DEMO_MODE) {
      configureApi({
        getToken: () => null,
        onUnauthorized: () => {},
      })
      useAgencyStore.getState().setAgencies([DEMO_AGENCY])
      useAgencyStore.getState().setCurrentAgency(DEMO_AGENCY)
      setAuth({ accessToken: null, user: null })
      setLoading(false)
      return
    }

    if (SKIP_AUTH) {
      configureApi({
        getToken: () => null,
        onUnauthorized: () => {},
      })
      setAuth({ accessToken: null, user: null })
      setLoading(false)
      return
    }

    configureApi({
      getToken: () => useAuthStore.getState().accessToken ?? getStoredToken(),
      onUnauthorized: () => {
        clearAuth()
      },
    })

    const failsafe = window.setTimeout(() => {
      setLoading(false)
    }, 12_000)

    const token = getStoredToken()
    setAuth({ accessToken: token, user: null })

    fetchMe()
      .then((me) => {
        setAuth({ accessToken: token, user: me })

        // Local backend currently doesn't implement Agencies yet, but the frontend uses `agencyId`
        // to enable analytics/exports queries. Ensure we always have a usable agency selected.
        const agencyState = useAgencyStore.getState()
        if (!agencyState.currentAgency) {
          const fallbackAgency: Agency = {
            id: 'default',
            name: 'Default Agency',
            slug: 'default',
            logoUrl: null,
            primaryColor: null,
            createdAt: new Date().toISOString(),
          }
          agencyState.setAgencies([fallbackAgency])
          agencyState.setCurrentAgency(fallbackAgency)
        }
      })
      .catch(() => setAuth({ accessToken: null, user: null }))
      .finally(() => {
        window.clearTimeout(failsafe)
        setLoading(false)
      })

    return () => {
      window.clearTimeout(failsafe)
    }
  }, [clearAuth, setAuth, setLoading])

  return null
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthInitializer />
      <AppRouter />
      <ToastContainer />
    </QueryClientProvider>
  )
}
