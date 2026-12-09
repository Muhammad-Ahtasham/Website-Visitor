import styles from './SettingsPage.module.css'
import { PageHeader } from '../../components/layout/PageHeader'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { useAgency } from '../../hooks/useAgency'
import { useAuthStore } from '../../store/auth.store'

export default function SettingsPage() {
  const { currentAgency, agencies, setCurrentAgency } = useAgency()
  const user = useAuthStore((s) => s.user)

  const agencyOptions = agencies.map((a) => ({ value: a.id, label: a.name }))

  return (
    <>
      <PageHeader title="Settings" />

      <Card className={styles.card}>
        <div className={styles.field}>
          <span className={styles.label}>Signed in as</span>
          <div className={styles.value}>{user?.email ?? '—'}</div>
        </div>

        {agencies.length > 1 && (
          <div className={styles.field}>
            <Select
              label="Workspace"
              options={agencyOptions}
              value={currentAgency?.id ?? ''}
              onChange={(e) => {
                const next = agencies.find((a) => a.id === e.target.value)
                setCurrentAgency(next ?? null)
              }}
            />
          </div>
        )}

        {agencies.length <= 1 && (
          <div className={styles.field}>
            <span className={styles.label}>Workspace</span>
            <div className={styles.value}>{currentAgency?.name ?? '—'}</div>
          </div>
        )}
      </Card>
    </>
  )
}
