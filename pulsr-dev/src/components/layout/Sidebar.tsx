import { NavLink } from 'react-router-dom'
import styles from './Sidebar.module.css'
import logoSrc from '../../assets/logo.svg'
import { ROUTES } from '../../router/routes'
import { useAuth } from '../../hooks/useAuth'
import { useAgency } from '../../hooks/useAgency'
import { useUiStore } from '../../store/ui.store'
import { cn } from '../../utils/cn'
import { useAuthStore } from '../../store/auth.store'
import { canAccessRoute } from '../../router/access'
import type { RouteKey } from '../../router/access'

type NavItem =
  | { to: string; label: string; icon: string }
  | { to: string; label: string; icon: string; routeKey: RouteKey }

function hasRouteKey(item: NavItem): item is Extract<NavItem, { routeKey: RouteKey }> {
  return 'routeKey' in item && item.routeKey !== undefined
}

const NAV_ITEMS = [
  { to: ROUTES.DASHBOARD, label: 'Dashboard', icon: '▦' },
  { to: ROUTES.PIXELS, label: 'Pixels', icon: '◎' },
  { to: ROUTES.CLIENTS, label: 'Clients', icon: '⬡' },
  { to: ROUTES.EXPORTS, label: 'Exports', icon: '↓' },
  { to: ROUTES.PRIVACY, label: 'Privacy', icon: '◈', routeKey: 'PRIVACY' },
  { to: ROUTES.RBAC, label: 'Role-based Access', icon: '⌁', routeKey: 'RBAC' },
] satisfies NavItem[]

export function Sidebar() {
  const { logout } = useAuth()
  const { currentAgency } = useAgency()
  const user = useAuthStore((s) => s.user)
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen)
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen)

  const closeMobileNav = () => {
    setMobileNavOpen(false)
  }

  return (
    <aside
      className={cn(styles.sidebar, mobileNavOpen && styles.sidebarOpen)}
    >
      <div className={styles.logoArea}>
        <img src={logoSrc} alt="Pulsr" className={styles.logoImg} />
      </div>

      <nav className={styles.nav}>
        {NAV_ITEMS.filter((item) => {
          if (!hasRouteKey(item)) return true
          if (!user) return false
          return canAccessRoute({
            routeKey: item.routeKey,
            roles: user.roles ?? [],
            permissions: user.permissions ?? [],
          })
        }).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={closeMobileNav}
            className={({ isActive }) =>
              cn(styles.navItem, isActive && styles.active)
            }
          >
            <span className={styles.navIcon}>{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className={styles.bottom}>
        <NavLink
          to={ROUTES.SETTINGS}
          onClick={closeMobileNav}
          className={({ isActive }) =>
            cn(styles.navItem, isActive && styles.active)
          }
        >
          <span className={styles.navIcon}>⚙</span>
          Settings
        </NavLink>

        {currentAgency && (
          <div className={styles.agencyName}>
            <span className={styles.navIcon}>◉</span>
            <span className={styles.agencyNameText}>{currentAgency.name}</span>
          </div>
        )}

        <button className={styles.logoutBtn} onClick={logout}>
          <span className={styles.navIcon}>→</span>
          Sign out
        </button>
      </div>
    </aside>
  )
}
