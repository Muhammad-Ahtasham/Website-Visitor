import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '../../ui/Modal'
import { Input } from '../../ui/Input'
import { Select } from '../../ui/Select'
import { Button } from '../../ui/Button'
import type { Pixel, PixelStatus } from '../../../models/pixel.model'

const webhookUrlSchema = z
  .union([
    z.string().trim().url('Must be a valid URL').startsWith('http', 'URL must start with http:// or https://'),
    z.literal(''),
    z.null(),
    z.undefined(),
  ])
  .optional()

const editPixelSchema = z.object({
  name: z.string().min(1, 'Pixel name is required').max(100),
  status: z.enum(['active', 'inactive']),
  webhookUrl: webhookUrlSchema,
  webhookIntegration: z.enum(['hubspot', 'mailchimp', 'google_sheets', 'pipedrive']).optional().nullable(),
})

type EditPixelForm = z.infer<typeof editPixelSchema>

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const INTEGRATION_OPTIONS = [
  { value: '', label: 'Select destination' },
  { value: 'hubspot', label: 'HubSpot' },
  { value: 'mailchimp', label: 'MailChimp' },
  { value: 'google_sheets', label: 'Google Sheet' },
  { value: 'pipedrive', label: 'Pipedrive' },
]

interface EditPixelModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (updates: {
    name: string
    status: PixelStatus
    webhookUrl?: string | null
    webhookIntegrations?: Array<'hubspot' | 'mailchimp' | 'google_sheets' | 'pipedrive'>
  }) => Promise<void>
  pixel: Pixel
}

export function EditPixelModal({ open, onClose, onSubmit, pixel }: EditPixelModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EditPixelForm>({
    resolver: zodResolver(editPixelSchema),
    values: {
      name: pixel.name,
      status: pixel.status === 'unverified' ? 'inactive' : pixel.status,
      webhookUrl: pixel.webhookUrl ?? null,
      webhookIntegration: pixel.webhookIntegrations?.[0] ?? null,
    },
  })

  const webhookUrl = (watch('webhookUrl') ?? '').trim()
  const showIntegrations = webhookUrl.length > 0

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleFormSubmit = async (data: EditPixelForm) => {
    const normalizedWebhookUrl = (data.webhookUrl ?? '').trim()
    const effectiveWebhookUrl = normalizedWebhookUrl.length > 0 ? normalizedWebhookUrl : null

    await onSubmit({
      name: data.name,
      status: data.status as PixelStatus,
      webhookUrl: effectiveWebhookUrl,
      webhookIntegrations: effectiveWebhookUrl
        ? (data.webhookIntegration ? [data.webhookIntegration] : [])
        : [],
    })
    reset()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Edit Pixel"
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={handleClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="edit-pixel-form" loading={isSubmitting}>
            Save changes
          </Button>
        </>
      }
    >
      <form id="edit-pixel-form" onSubmit={handleSubmit(handleFormSubmit)}>
        <Input
          label="Pixel Name"
          error={errors.name?.message}
          {...register('name')}
        />
        <Select
          label="Status"
          options={STATUS_OPTIONS}
          error={errors.status?.message}
          {...register('status')}
        />

        <Input
          label="Zapier Webhook URL"
          placeholder="https://hooks.zapier.com/hooks/catch/..."
          error={errors.webhookUrl?.message as string | undefined}
          {...register('webhookUrl')}
        />

        {showIntegrations && (
          <Select
            label="CRM Destination"
            options={INTEGRATION_OPTIONS}
            error={errors.webhookIntegration?.message as string | undefined}
            {...register('webhookIntegration')}
          />
        )}
      </form>
    </Modal>
  )
}
