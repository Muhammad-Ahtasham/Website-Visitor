import { useForm, type SubmitHandler } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import styles from './CreateClientModal.module.css'
import { Modal } from '../../ui/Modal'
import { Input } from '../../ui/Input'
import { Button } from '../../ui/Button'
import { clientCreateSchema } from '../../../utils/validators'
import type { ClientCreateInput } from '../../../models/client.model'

type ClientCreateFormIn = z.input<typeof clientCreateSchema>

interface CreateClientModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: ClientCreateInput) => Promise<void>
}

export function CreateClientModal({ open, onClose, onSubmit }: CreateClientModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ClientCreateFormIn>({
    resolver: zodResolver(clientCreateSchema),
    defaultValues: { industry: '' },
  })

  const handleClose = () => {
    reset({ industry: '' })
    onClose()
  }

  const handleFormSubmit: SubmitHandler<ClientCreateFormIn> = async (raw) => {
    const data = clientCreateSchema.parse(raw)
    await onSubmit(data)
    reset({ industry: '' })
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create Client"
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="create-client-form"
            loading={isSubmitting}
          >
            Create client
          </Button>
        </>
      }
    >
      <form
        id="create-client-form"
        className={styles.form}
        onSubmit={handleSubmit(handleFormSubmit)}
      >
        <Input
          label="Client Name"
          placeholder="e.g. Acme Corp"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Website URL"
          placeholder="https://example.com"
          error={errors.websiteUrl?.message}
          {...register('websiteUrl')}
        />
        <Input
          label="Industry"
          placeholder="Optional"
          error={errors.industry?.message}
          {...register('industry')}
        />
      </form>
    </Modal>
  )
}
