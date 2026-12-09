import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import styles from './ExportsPage.module.css'
import { PageHeader } from '../../components/layout/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Modal } from '../../components/ui/Modal'
import { Eye } from 'lucide-react'
import { ExportForm } from '../../components/features/exports/ExportForm'
import { useExports } from '../../hooks/useExports'
import { useClients } from '../../hooks/useClients'
import { usePixels } from '../../hooks/usePixels'
import { formatDate } from '../../utils/format'
import { cn } from '../../utils/cn'
import type { DataExport, ExportStatus } from '../../models/export.model'

const STATUS_VARIANT: Record<ExportStatus, 'success' | 'warning' | 'neutral' | 'danger'> = {
  completed: 'success',
  processing: 'warning',
  pending: 'neutral',
  failed: 'danger',
}

export default function ExportsPage() {
  const [searchParams] = useSearchParams()
  const pixelIdFromQuery = searchParams.get('pixelId')
  const { exports, isLoading, createExport, reExport } = useExports()
  const { clients } = useClients()
  const { pixels } = usePixels()
  const [selected, setSelected] = useState<DataExport | null>(null)

  const sortedExports = useMemo(
    () => [...exports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [exports]
  )

  return (
    <>
      <PageHeader title="Exports" />

      <div className={styles.layout}>
        <Card className={styles.formCard}>
          <h2 className={styles.formTitle}>New export</h2>
          <ExportForm
            key={pixelIdFromQuery ?? 'exports-form'}
            clients={clients}
            pixels={pixels}
            initialPixelId={pixelIdFromQuery}
            onSubmit={async (data) => {
              await createExport(data)
            }}
          />
        </Card>

        <Card className={styles.historyCard}>
          <h2 className={styles.formTitle}>History</h2>
          {isLoading ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>Loading…</p>
          ) : sortedExports.length === 0 ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>
              No exports yet
            </p>
          ) : (
            <div className={styles.historyScroll}>
              <div className={styles.historyInner}>
                <div className={styles.historyHeader}>
                  <span>Delivery</span>
                  <span>Status</span>
                  <span>From</span>
                  <span>To</span>
                  <span>Records</span>
                  <span>Created</span>
                  <span />
                </div>
                {sortedExports.map((row: DataExport) => (
                  <div key={row.id} className={styles.historyRow}>
                    <div className={styles.deliveryCell}>
                      <Badge
                        variant={row.delivery === 'email' ? 'accent' : 'neutral'}
                        label={row.delivery === 'email' ? 'Email' : 'Download'}
                      />
                      <button
                        type="button"
                        className={styles.eyeInline}
                        onClick={() => setSelected(row)}
                        aria-label="View export details"
                        title="View details"
                      >
                        <Eye size={16} />
                      </button>
                    </div>

                    <Badge
                      className={cn(styles.statusPill, row.status === 'failed' && styles.statusFailed)}
                      variant={STATUS_VARIANT[row.status]}
                      label={row.status === 'completed' ? 'Completed' : row.status}
                      dot={row.status !== 'completed'}
                    />

                    <span className={styles.centerCell}>{formatDate(row.dateFrom)}</span>
                    <span className={styles.centerCell}>{formatDate(row.dateTo)}</span>
                    <span className={styles.centerCell}>
                      {row.recordCount != null ? String(row.recordCount) : '—'}
                    </span>
                    <span className={styles.centerCell}>{formatDate(row.createdAt)}</span>

                    <span className={styles.actionCell}>
                      {row.status === 'failed' && (
                        <Button
                          className={styles.actionBtn}
                          size="sm"
                          variant="ghost"
                          type="button"
                          onClick={() => reExport(row.id)}
                        >
                          Retry
                        </Button>
                      )}
                      {row.status === 'completed' &&
                        (row.delivery === 'email' ? (
                          <span className={styles.sentPill} role="status">
                            Sent
                          </span>
                        ) : row.fileUrl && row.fileUrl !== '#' ? (
                          <a href={row.fileUrl} target="_blank" rel="noreferrer">
                            <Button className={styles.actionBtn} size="sm" variant="primary" type="button">
                              Download
                            </Button>
                          </a>
                        ) : (
                          <Button
                            className={styles.actionBtn}
                            size="sm"
                            variant="primary"
                            type="button"
                            onClick={() => reExport(row.id)}
                          >
                            Download
                          </Button>
                        ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title="Export details"
        size="md"
        footer={
          <>
            {selected?.status === 'failed' && selected && (
              <Button variant="ghost" type="button" onClick={() => reExport(selected.id)}>
                Retry
              </Button>
            )}
            {selected?.status === 'completed' &&
              selected?.delivery === 'download' &&
              (selected.fileUrl && selected.fileUrl !== '#' ? (
                <a href={selected.fileUrl} target="_blank" rel="noreferrer">
                  <Button variant="primary" type="button">
                    Download
                  </Button>
                </a>
              ) : selected ? (
                <Button variant="primary" type="button" onClick={() => reExport(selected.id)}>
                  Download
                </Button>
              ) : null)}
            <Button variant="ghost" type="button" onClick={() => setSelected(null)}>
              Close
            </Button>
          </>
        }
      >
        {selected && (
          <div className={styles.detailsGrid}>
            <div className={styles.detailItem}>
              <div className={styles.detailLabel}>Delivery</div>
              <div className={styles.detailValue}>
                <Badge variant={selected.delivery === 'email' ? 'accent' : 'neutral'} label={selected.delivery} />
              </div>
            </div>
            {selected.delivery === 'email' && (
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Sent to</div>
                <div className={styles.detailValueMono}>{selected.emailSentTo ?? '—'}</div>
              </div>
            )}
            <div className={styles.detailItem}>
              <div className={styles.detailLabel}>Status</div>
              <div className={styles.detailValue}>
                <Badge
                  variant={STATUS_VARIANT[selected.status]}
                  label={selected.status === 'completed' ? 'Completed' : selected.status}
                  dot={selected.status !== 'completed'}
                />
              </div>
            </div>
            <div className={styles.detailItem}>
              <div className={styles.detailLabel}>From</div>
              <div className={styles.detailValueMono}>{formatDate(selected.dateFrom)}</div>
            </div>
            <div className={styles.detailItem}>
              <div className={styles.detailLabel}>To</div>
              <div className={styles.detailValueMono}>{formatDate(selected.dateTo)}</div>
            </div>
            <div className={styles.detailItem}>
              <div className={styles.detailLabel}>Records</div>
              <div className={styles.detailValueMono}>
                {selected.recordCount != null ? String(selected.recordCount) : '—'}
              </div>
            </div>
            <div className={styles.detailItem}>
              <div className={styles.detailLabel}>Created</div>
              <div className={styles.detailValueMono}>{formatDate(selected.createdAt)}</div>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
