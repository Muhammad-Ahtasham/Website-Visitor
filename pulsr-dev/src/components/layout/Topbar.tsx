import styles from './Topbar.module.css'
import { useAuthStore } from '../../store/auth.store'
import { useUiStore } from '../../store/ui.store'

export function Topbar() {
  const user = useAuthStore((s) => s.user)
  const email = user?.email ?? ''
  const initial = (email.trim().slice(0, 1) || '?').toUpperCase()
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen)
  const toggleMobileNav = useUiStore((s) => s.toggleMobileNav)

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={toggleMobileNav}
          aria-expanded={mobileNavOpen}
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          <span className={styles.menuIcon} aria-hidden />
        </button>
      </div>
      <div className={styles.right}>
        <span className={styles.email}>{email}</span>
        <div className={styles.avatar} title={email} aria-label="Profile">
          {initial}
        </div>
      </div>
    </header>
  )
}
