import { useEffect, useState } from 'react'
import styles from './LiveHitStream.module.css'
import { StatusDot } from '../../ui/StatusDot'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { formatDateTime, formatRelativeTime } from '../../../utils/format'
import { usePixelHits } from '../../../hooks/usePixels'
import type { PixelHit } from '../../../models/pixel.model'

interface LiveHitStreamProps {
  pixelId: string
}

const IDENTIFIED_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'firstName', label: 'First Name' },
  { key: 'middleName', label: 'Middle Name' },
  { key: 'lastName', label: 'Last Name' },
  { key: 'gender', label: 'Gender' },
  { key: 'birthDate', label: 'Birth Date' },
  { key: 'linkedinUrl', label: 'LinkedIn URL' },
  { key: 'personalEmail', label: 'Personal Email' },
  { key: 'workEmail', label: 'Work Email' },
  { key: 'jobTitle', label: 'Job Title' },
  { key: 'companyName', label: 'Company' },
  { key: 'companyWebsite', label: 'Company Website' },
  { key: 'companyIndustry', label: 'Company Industry' },
  { key: 'ipCountry', label: 'IP Country' },
  { key: 'ipRegion', label: 'IP Region' },
  { key: 'ipLocality', label: 'IP Locality' },
  { key: 'ipPostalCode', label: 'IP Postal Code' },
  { key: 'country', label: 'Country' },
  { key: 'region', label: 'Region' },
  { key: 'locality', label: 'Locality' },
  { key: 'postalCode', label: 'Postal Code' },
]

export function LiveHitStream({ pixelId }: LiveHitStreamProps) {
  const pageSize = 50
  const [page, setPage] = useState(1)
  const [selectedHit, setSelectedHit] = useState<PixelHit | null>(null)

  useEffect(() => {
    setPage(1)
    setSelectedHit(null)
  }, [pixelId])

  const { hits, isLoading, total, pages } = usePixelHits(pixelId, {
    limit: pageSize,
    page,
    refetchInterval: 10_000,
  })

  return (
    <div className={styles.wrapper}>
      <div className={styles.title}>Live Hit Stream</div>
      <div className={styles.stream}>
        {isLoading ? (
          <div className={styles.empty}>Loading hits…</div>
        ) : hits.length === 0 ? (
          <div className={styles.empty}>No hits yet — waiting for traffic</div>
        ) : (
          <>
            <div className={styles.headerRow}>
              <span />
              <span>Visitor / IP</span>
              <span>Page</span>
              <span>Time</span>
              <span>Details</span>
            </div>
            {hits.map((hit) => (
              <div key={hit.id} className={styles.row}>
                <StatusDot variant={hit.identified ? 'success' : 'neutral'} pulse={hit.identified} />
                <span className={styles.name}>
                  {hit.visitorName?.trim() || 'Anonymous visitor'}
                </span>
                <span className={styles.page}>{hit.pageUrl}</span>
                <span className={styles.time}>{formatRelativeTime(hit.timestamp)}</span>
                <button
                  type="button"
                  className={styles.detailsButton}
                  onClick={() => setSelectedHit(hit)}
                >
                  Beauty details
                </button>
              </div>
            ))}
          </>
        )}
      </div>

      <div className={styles.pagination}>
        <Button
          variant="ghost"
          size="sm"
          disabled={page <= 1 || isLoading}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Prev
        </Button>
        <span className={styles.paginationInfo}>
          Page {page} of {pages} • {total} hits
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={page >= pages || isLoading}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </Button>
      </div>

      <Modal
        open={selectedHit !== null}
        onClose={() => setSelectedHit(null)}
        title="Hit details"
        size="lg"
      >
        {selectedHit ? (
          <div className={styles.detailsContent}>
            <div className={styles.detailsGrid}>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Visitor</div>
                <div className={styles.detailValue}>{selectedHit.visitorName?.trim() || 'Anonymous visitor'}</div>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>IP address</div>
                <div className={styles.detailValue}>{selectedHit.ipAddress || '—'}</div>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Identified</div>
                <div className={styles.detailValue}>{selectedHit.identified ? 'Yes' : 'No'}</div>
              </div>
              <div className={styles.detailItem}>
                <div className={styles.detailLabel}>Hit time</div>
                <div className={styles.detailValue}>{formatDateTime(selectedHit.timestamp)}</div>
              </div>
              <div className={`${styles.detailItem} ${styles.detailItemWide}`}>
                <div className={styles.detailLabel}>Page URL</div>
                <div className={styles.detailValue}>{selectedHit.pageUrl || '—'}</div>
              </div>
              <div className={`${styles.detailItem} ${styles.detailItemWide}`}>
                <div className={styles.detailLabel}>Referrer URL</div>
                <div className={styles.detailValue}>{selectedHit.refererUrl || '—'}</div>
              </div>
              <div className={`${styles.detailItem} ${styles.detailItemWide}`}>
                <div className={styles.detailLabel}>User agent</div>
                <div className={styles.detailValue}>{selectedHit.userAgent || '—'}</div>
              </div>
              <div className={`${styles.detailItem} ${styles.detailItemWide}`}>
                <div className={styles.detailLabel}>Hit ID</div>
                <div className={styles.detailValue}>{selectedHit.id}</div>
              </div>

              <div className={`${styles.detailItem} ${styles.detailItemWide}`}>
                <div className={styles.detailLabel}>Identified data (CSP)</div>
                {selectedHit.identified && selectedHit.enrichedData ? (
                  <div className={styles.kvGrid}>
                    {IDENTIFIED_FIELDS.map(({ key, label }) => {
                      const raw = (selectedHit.enrichedData as Record<string, unknown>)[key]
                      const value = typeof raw === 'string' ? raw.trim() : raw
                      if (value == null || value === '') return null
                      return (
                        <div key={key} className={styles.kvItem}>
                          <div className={styles.kvKey}>{label}</div>
                          <div className={styles.kvValue}>{String(value)}</div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className={styles.detailValue}>
                    {selectedHit.identified ? 'No enriched fields found for this hit.' : 'This visitor is not identified.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
