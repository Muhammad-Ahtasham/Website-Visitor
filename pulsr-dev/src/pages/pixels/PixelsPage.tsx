import { useMemo, useState } from 'react'
import styles from './PixelsPage.module.css'
import { PageHeader } from '../../components/layout/PageHeader'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { EmptyState } from '../../components/ui/EmptyState'
import { PixelCard } from '../../components/features/pixels/PixelCard'
import { CreatePixelModal } from '../../components/features/pixels/CreatePixelModal'
import { EditPixelModal } from '../../components/features/pixels/EditPixelModal'
import { SnippetCopyModal } from '../../components/features/pixels/SnippetCopyModal'
import { Modal } from '../../components/ui/Modal'
import { usePixels } from '../../hooks/usePixels'
import { useClients } from '../../hooks/useClients'
import { usePermissions } from '../../hooks/usePermissions'
import type { Pixel, PixelStatus } from '../../models/pixel.model'
import { DEMO_MODE } from '../../config/demo'

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'unverified', label: 'Unverified' },
]

export default function PixelsPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPixel, setEditingPixel] = useState<Pixel | null>(null)
  const [copyingPixel, setCopyingPixel] = useState<Pixel | null>(null)
  const [deletingPixel, setDeletingPixel] = useState<Pixel | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<PixelStatus | ''>('')
  const [clientFilter, setClientFilter] = useState('')

  const { pixels, isLoading, createPixel, updatePixel, deletePixel, isDeleting, duplicateHitsForDev, isDuplicatingHits } = usePixels()
  const { clients } = useClients()
  const { has } = usePermissions()
  const canManage = has('pixels:manage')
  const showDevDuplicateButton = import.meta.env.DEV && !DEMO_MODE

  const filtered = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return pixels.filter((p) => {
      if (normalizedSearch && !p.name.toLowerCase().includes(normalizedSearch)) return false
      if (statusFilter && p.status !== statusFilter) return false
      if (clientFilter && p.clientId !== clientFilter) return false
      return true
    })
  }, [pixels, search, statusFilter, clientFilter])

  const clientOptions = [
    { value: '', label: 'All clients' },
    ...clients.map((c) => ({ value: c.id, label: c.name })),
  ]

  return (
    <>
      <PageHeader
        title="Pixels"
        actions={
          canManage ? (
            <Button variant="primary" onClick={() => setModalOpen(true)}>
              + Create pixel
            </Button>
          ) : null
        }
      />

      <div className={styles.filters}>
        <div className={styles.search}>
          <Input
            placeholder="Search pixels…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          options={clientOptions}
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
        />
        <Select
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as PixelStatus | '')}
        />
      </div>

      {!isLoading && filtered.length === 0 ? (
        <EmptyState
          icon={
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
              <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
              <circle cx="32" cy="32" r="16" stroke="currentColor" strokeWidth="2" />
              <circle cx="32" cy="32" r="4" fill="currentColor" />
              <line x1="32" y1="4" x2="32" y2="14" stroke="currentColor" strokeWidth="2" />
              <line x1="32" y1="50" x2="32" y2="60" stroke="currentColor" strokeWidth="2" />
              <line x1="4" y1="32" x2="14" y2="32" stroke="currentColor" strokeWidth="2" />
              <line x1="50" y1="32" x2="60" y2="32" stroke="currentColor" strokeWidth="2" />
            </svg>
          }
          heading={pixels.length === 0 ? 'No pixels yet' : 'No pixels match your filters'}
          description={
            pixels.length === 0
              ? 'Create your first pixel to start tracking and identifying visitors.'
              : 'Try adjusting your search or filters.'
          }
          action={
            pixels.length === 0 ? (
              canManage ? (
                <Button variant="primary" onClick={() => setModalOpen(true)}>
                  Create your first pixel
                </Button>
              ) : undefined
            ) : undefined
          }
        />
      ) : (
        <div className={styles.grid}>
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    height: 200,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-lg)',
                  }}
                />
              ))
            : filtered.map((pixel) => (
                <PixelCard
                  key={pixel.id}
                  pixel={pixel}
                  onEdit={canManage ? () => setEditingPixel(pixel) : undefined}
                  onDelete={canManage ? () => setDeletingPixel(pixel) : undefined}
                  onDuplicateHitsDev={
                    canManage && showDevDuplicateButton
                      ? () => duplicateHitsForDev(pixel.id)
                      : undefined
                  }
                  duplicateHitsLoading={isDuplicatingHits}
                  onCopySnippet={() => setCopyingPixel(pixel)}
                />
              ))}
        </div>
      )}

      {canManage && (
        <CreatePixelModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={async (input) => {
            await createPixel(input)
          }}
          clients={clients}
        />
      )}

      {editingPixel && (
        <EditPixelModal
          open
          pixel={editingPixel}
          onClose={() => setEditingPixel(null)}
          onSubmit={async (updates) => {
            await updatePixel(editingPixel.id, updates)
            setEditingPixel(null)
          }}
        />
      )}
      <SnippetCopyModal
        open={!!copyingPixel}
        pixel={copyingPixel}
        onClose={() => setCopyingPixel(null)}
      />

      <Modal
        open={!!deletingPixel}
        onClose={() => {
          if (isDeleting) return
          setDeletingPixel(null)
        }}
        title="Delete pixel?"
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setDeletingPixel(null)}
              disabled={isDeleting}
              type="button"
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={isDeleting}
              onClick={async () => {
                if (!deletingPixel) return
                await deletePixel(deletingPixel.id)
                setDeletingPixel(null)
              }}
              type="button"
            >
              Delete pixel
            </Button>
          </>
        }
      >
        <div className={styles.deleteConfirmBody}>
          <div>
            This will permanently delete <strong>{deletingPixel?.name ?? 'this pixel'}</strong> and stop tracking.
          </div>
          <div>This can’t be undone.</div>
        </div>
      </Modal>
    </>
  )
}
