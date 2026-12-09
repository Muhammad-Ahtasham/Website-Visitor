import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import styles from './IntegrationsPage.module.css'
import { PageHeader } from '../../components/layout/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Badge } from '../../components/ui/Badge'
import { useCrmIntegrations } from '../../hooks/useCrmIntegrations'
import { useClients } from '../../hooks/useClients'
import { crmIntegrationCreateSchema } from '../../utils/validators'
import type { CrmIntegrationCreateInput, CrmProvider } from '../../models/crm.model'
import { formatRelativeTime } from '../../utils/format'

const PROVIDER_OPTIONS: { value: CrmProvider; label: string }[] = [
  { value: 'hubspot', label: 'HubSpot' },
  { value: 'klaviyo', label: 'Klaviyo' },
  { value: 'ghl', label: 'GoHighLevel' },
  { value: 'mailchimp', label: 'Mailchimp' },
  { value: 'beehiiv', label: 'beehiiv' },
  { value: 'pipedrive', label: 'Pipedrive' },
]

export default function IntegrationsPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const { integrations, isLoading, createIntegration, updateIntegration, deleteIntegration } =
    useCrmIntegrations()
  const { clients } = useClients()

  const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? id
  const providerLabel = (provider: CrmProvider) =>
    PROVIDER_OPTIONS.find((p) => p.value === provider)?.label ?? provider

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CrmIntegrationCreateInput>({
    resolver: zodResolver(crmIntegrationCreateSchema),
    defaultValues: {
      clientId: '',
      provider: 'hubspot',
      apiKey: '',
      webhookUrl: '',
    },
  })

  const handleClose = () => {
    reset({
      clientId: '',
      provider: 'hubspot',
      apiKey: '',
      webhookUrl: '',
    })
    setModalOpen(false)
  }

  const onFormSubmit = async (data: CrmIntegrationCreateInput) => {
    const payload: CrmIntegrationCreateInput = {
      clientId: data.clientId,
      provider: data.provider,
      ...(data.apiKey?.trim() ? { apiKey: data.apiKey.trim() } : {}),
      ...(data.webhookUrl?.trim() ? { webhookUrl: data.webhookUrl.trim() } : {}),
    }
    await createIntegration(payload)
    handleClose()
  }

  const clientOptions = clients.map((c) => ({ value: c.id, label: c.name }))

  return (
    <>
      <PageHeader title="Integrations" />

      <div className={styles.toolbar}>
        <Button variant="primary" onClick={() => setModalOpen(true)}>
          + Connect CRM
        </Button>
      </div>

      {isLoading ? (
        <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>Loading…</p>
      ) : integrations.length === 0 ? (
        <Card>
          <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)', margin: 0 }}>
            No integrations yet. Connect a CRM to sync identified visitors.
          </p>
        </Card>
      ) : (
        <div className={styles.list}>
          {integrations.map((intg) => (
            <div key={intg.id} className={styles.row}>
              <div className={styles.rowMain}>
                <div className={styles.rowTitle}>{providerLabel(intg.provider)}</div>
                <div className={styles.rowMeta}>
                  {clientName(intg.clientId)}
                  {intg.lastSyncAt && (
                    <>
                      {' · '}
                      Last sync {formatRelativeTime(intg.lastSyncAt)} · {intg.syncedCount} records
                    </>
                  )}
                </div>
              </div>
              <div className={styles.rowActions}>
                <Badge variant={intg.enabled ? 'success' : 'neutral'} label={intg.enabled ? 'On' : 'Off'} dot />
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => updateIntegration(intg.id, { enabled: !intg.enabled })}
                >
                  {intg.enabled ? 'Disable' : 'Enable'}
                </Button>
                <Button variant="ghost" type="button" onClick={() => deleteIntegration(intg.id)}>
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={handleClose}
        title="Connect CRM"
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="connect-crm-form"
              loading={isSubmitting}
            >
              Connect
            </Button>
          </>
        }
      >
        <form id="connect-crm-form" className={styles.form} onSubmit={handleSubmit(onFormSubmit)}>
          <Select
            label="Client"
            options={clientOptions}
            placeholder="Select a client"
            error={errors.clientId?.message}
            {...register('clientId')}
          />
          <Select
            label="Provider"
            options={PROVIDER_OPTIONS}
            error={errors.provider?.message}
            {...register('provider')}
          />
          <Input
            label="API key"
            type="password"
            autoComplete="off"
            placeholder="Optional if using webhook"
            error={errors.apiKey?.message}
            {...register('apiKey')}
          />
          <Input
            label="Webhook URL"
            placeholder="https://…"
            error={errors.webhookUrl?.message}
            {...register('webhookUrl')}
          />
        </form>
      </Modal>
    </>
  )
}
