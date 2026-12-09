import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import styles from './CreatePixelModal.module.css'
import { Modal } from '../../ui/Modal'
import { Input } from '../../ui/Input'
import { Select } from '../../ui/Select'
import { Button } from '../../ui/Button'
import { pixelCreateSchema } from '../../../utils/validators'
import type { PixelCreateInput } from '../../../models/pixel.model'
import type { Client } from '../../../models/client.model'
import { cn } from '../../../utils/cn'

function targetUrlHostField(value: string): string {
  if (!value) return ''
  return value.replace(/^https:\/\//i, '').replace(/^http:\/\//i, '')
}

function targetUrlFromHostInput(raw: string): string {
  const host = raw.trim().replace(/^https?:\/\//i, '').replace(/^\/+/, '')
  return host ? `https://${host}` : ''
}

interface CreatePixelModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: PixelCreateInput) => Promise<void>
  clients: Client[]
}

export function CreatePixelModal({ open, onClose, onSubmit, clients }: CreatePixelModalProps) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PixelCreateInput>({
    resolver: zodResolver(pixelCreateSchema),
  })

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleFormSubmit = async (data: PixelCreateInput) => {
    await onSubmit(data)
    reset()
    onClose()
  }

  const clientOptions = clients.map((c) => ({ value: c.id, label: c.name }))

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create Pixel"
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={handleClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form="create-pixel-form"
            loading={isSubmitting}
          >
            Create pixel
          </Button>
        </>
      }
    >
      <form
        id="create-pixel-form"
        className={styles.form}
        onSubmit={handleSubmit(handleFormSubmit)}
      >
        <Select
          label="Client"
          options={clientOptions}
          placeholder="Select a client"
          error={errors.clientId?.message}
          {...register('clientId')}
        />
        <Input
          label="Pixel Name"
          placeholder="e.g. Homepage Pixel"
          error={errors.name?.message}
          {...register('name')}
        />
        <div className={styles.urlField}>
          <label className={styles.urlLabel} htmlFor="create-pixel-target-url">
            Target URL
          </label>
          <Controller
            name="targetUrl"
            control={control}
            render={({ field }) => (
              <div className={cn(styles.urlRow, errors.targetUrl && styles.urlRowError)}>
                <span className={styles.urlPrefix} aria-hidden="true">
                  https://
                </span>
                <input
                  id="create-pixel-target-url"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="example.com"
                  className={styles.urlInput}
                  value={targetUrlHostField(field.value)}
                  onChange={(e) => field.onChange(targetUrlFromHostInput(e.target.value))}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                />
              </div>
            )}
          />
          {errors.targetUrl && (
            <span className={styles.urlError}>{errors.targetUrl.message}</span>
          )}
        </div>
      </form>
    </Modal>
  )
}
