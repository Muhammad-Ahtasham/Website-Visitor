import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import styles from './ExportForm.module.css'
import { Input } from '../../ui/Input'
import { Select } from '../../ui/Select'
import { Button } from '../../ui/Button'
import { exportCreateSchema } from '../../../utils/validators'
import type { ExportCreateInput } from '../../../models/export.model'
import type { Client } from '../../../models/client.model'
import type { Pixel } from '../../../models/pixel.model'
import { useAuthStore } from '../../../store/auth.store'

interface ExportFormProps {
  clients: Client[]
  pixels: Pixel[]
  onSubmit: (data: ExportCreateInput) => Promise<void>
  /** Pre-select pixel from e.g. `/exports?pixelId=...` */
  initialPixelId?: string | null
}

export function ExportForm({ clients, pixels, onSubmit, initialPixelId }: ExportFormProps) {
  const user = useAuthStore((s) => s.user)

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ExportCreateInput>({
    resolver: zodResolver(exportCreateSchema),
    defaultValues: {
      type: 'b2c',
      delivery: 'download',
      emailTo: user?.email ?? '',
      pixelId: initialPixelId?.trim() || undefined,
    },
  })

  const pid = initialPixelId?.trim() ?? ''
  useEffect(() => {
    if (!pid || !pixels.some((p) => p.id === pid)) return
    reset({ ...getValues(), pixelId: pid })
  }, [pid, pixels, reset, getValues])

  const delivery = watch('delivery')

  const clientOptions = [
    { value: '', label: 'All clients' },
    ...clients.map((c) => ({ value: c.id, label: c.name })),
  ]
  const pixelOptions = [
    { value: '', label: 'All pixels' },
    ...pixels.map((p) => ({ value: p.id, label: p.name })),
  ]
  const deliveryOptions = [
    { value: 'download', label: 'Download CSV' },
    { value: 'email', label: 'Email CSV' },
  ]

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
      <input type="hidden" value="b2c" {...register('type')} />
      <Select label="Client" options={clientOptions} {...register('clientId')} />
      <Select label="Pixel" options={pixelOptions} {...register('pixelId')} />

      <div className={styles.dateRow}>
        <Input
          label="From"
          type="date"
          error={errors.dateFrom?.message}
          {...register('dateFrom')}
        />
        <Input
          label="To"
          type="date"
          error={errors.dateTo?.message}
          {...register('dateTo')}
        />
      </div>

      <Select
        label="Delivery"
        options={deliveryOptions}
        error={errors.delivery?.message}
        {...register('delivery')}
      />

      {delivery === 'email' && (
        <Input
          label="Email To"
          type="email"
          error={errors.emailTo?.message}
          {...register('emailTo')}
        />
      )}

      <Button type="submit" variant="primary" loading={isSubmitting}>
        Generate export
      </Button>
    </form>
  )
}
