import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import styles from './AppShell.module.css'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { useUiStore } from '../../store/ui.store'
import { cn } from '../../utils/cn'

const NAV_DESKTOP_QUERY = '(min-width: 1024px)'

export function AppShell() {
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen)
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen)

  useEffect(() => {
    const mq = window.matchMedia(NAV_DESKTOP_QUERY)
    const onChange = () => {
      if (mq.matches) {
        setMobileNavOpen(false)
      }
    }
    mq.addEventListener('change', onChange)
    onChange()
    return () => mq.removeEventListener('change', onChange)
  }, [setMobileNavOpen])

  useEffect(() => {
    if (!mobileNavOpen) {
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileNavOpen, setMobileNavOpen])

  useEffect(() => {
    if (!mobileNavOpen) {
      return
    }
    const mq = window.matchMedia(NAV_DESKTOP_QUERY)
    if (mq.matches) {
      return
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [mobileNavOpen])

  return (
    <div className={styles.shell}>
      <button
        type="button"
        className={cn(styles.overlay, mobileNavOpen && styles.overlayVisible)}
        aria-label="Close menu"
        tabIndex={mobileNavOpen ? 0 : -1}
        onClick={() => setMobileNavOpen(false)}
      />
      <Sidebar />
      <div className={styles.main}>
        <Topbar />
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
