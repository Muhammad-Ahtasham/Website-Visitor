import { useState } from 'react'
import styles from './PrivacyPage.module.css'
import { PageHeader } from '../../components/layout/PageHeader'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { useDeleteRequests, usePrivacy } from '../../hooks/usePrivacy'
import { ROUTES } from '../../router/routes'

const CAPTURED_FIELD_ROWS: Array<{ key: string; meaning: string; commonNames: string }> = [
  { key: 'email', meaning: 'Email address', commonNames: 'email, your-email, email_address' },
  { key: 'phone', meaning: 'Phone number', commonNames: 'phone, tel, mobile, contact-number' },
  { key: 'first_name', meaning: 'First name', commonNames: 'first-name, firstname, fname, given_name' },
  { key: 'last_name', meaning: 'Last name', commonNames: 'last-name, lastname, lname, surname' },
  { key: 'middle_name', meaning: 'Middle name', commonNames: 'middle-name, middlename, mname' },
  { key: 'name', meaning: 'Full/contact name', commonNames: 'name, your-name, full_name' },
  { key: 'street_address', meaning: 'Street address', commonNames: 'address, address_1, street, addr1' },
  { key: 'location', meaning: 'Generic location field', commonNames: 'location, place, gps, coordinates' },
  { key: 'locality', meaning: 'City/town', commonNames: 'city, locality, town' },
  { key: 'region', meaning: 'State/province/region', commonNames: 'state, province, region' },
  { key: 'postal_code', meaning: 'ZIP/postal code', commonNames: 'zip, zipcode, postal, postcode, pin_code' },
  { key: 'country', meaning: 'Country', commonNames: 'country' },
  { key: 'birth_date', meaning: 'Date of birth', commonNames: 'dob, birth_date, birthday, date_of_birth' },
  { key: 'company', meaning: 'Company/employer', commonNames: 'company, organization, employer, business' },
  { key: 'school', meaning: 'School/university', commonNames: 'school, university, college, institution' },
  { key: 'lid', meaning: 'LinkedIn profile URL', commonNames: 'linkedin, linkedin_url, linkedin_profile' },
]

export default function PrivacyPage() {
  const [ipAddress, setIpAddress] = useState('')
  const [email, setEmail] = useState('')
  const [requestsPage, setRequestsPage] = useState(1)
  const { runSubjectAccess, runSubjectErase, runRetentionPurge, accessResult, isAccessLoading, isEraseLoading, isPurgeLoading, acceptDeleteRequest, isAccepting } =
    usePrivacy()
  const { requests, pages: requestPages, isLoading: requestsLoading } = useDeleteRequests({ page: requestsPage, limit: 10 })

  const hasLookupInput = ipAddress.trim().length > 0 || email.trim().length > 0
  const publicDeleteUrl = `${window.location.origin}${ROUTES.PRIVACY_DELETE_REQUEST}`

  return (
    <>
      <PageHeader title="Privacy" subtitle="GDPR subject access, erasure, and retention controls." />

      <div className={styles.layout}>
        <Card>
          <h2 className={styles.cardTitle}>Public Request URL</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 0 }}>
            Share this URL with users to submit a deletion request.
          </p>
          <div className={styles.listItem}>
            <span className={styles.mono}>{publicDeleteUrl}</span>
          </div>
          <div className={styles.actions}>
            <Button
              variant="ghost"
              onClick={() => {
                void navigator.clipboard.writeText(publicDeleteUrl)
              }}
            >
              Copy URL
            </Button>
            <Button variant="primary" onClick={() => window.open(ROUTES.PRIVACY_DELETE_REQUEST, '_blank')}>
              Open Public Form
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className={styles.cardTitle}>Subject lookup</h2>
          <div className={styles.formRow}>
            <Input
              label="IP Address"
              placeholder="203.0.113.5"
              value={ipAddress}
              onChange={(e) => setIpAddress(e.target.value)}
            />
            <Input
              label="Email"
              placeholder="person@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className={styles.actions}>
            <Button
              variant="primary"
              loading={isAccessLoading}
              disabled={!hasLookupInput}
              onClick={() => runSubjectAccess({ ipAddress, email })}
            >
              Run Subject Access
            </Button>
            <Button
              variant="danger"
              loading={isEraseLoading}
              disabled={!hasLookupInput}
              onClick={() => runSubjectErase({ ipAddress, email })}
            >
              Run Subject Erase
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className={styles.cardTitle}>Retention</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 0 }}>
            Queue a backend GDPR retention cleanup job.
          </p>
          <div className={styles.actions}>
            <Button variant="primary" loading={isPurgeLoading} onClick={() => runRetentionPurge()}>
              Queue Retention Purge
            </Button>
          </div>
        </Card>
      </div>

      {accessResult && (
        <Card className={styles.resultCard}>
          <h2 className={styles.cardTitle}>Subject access result</h2>
          <div className={styles.meta}>
            <span>Hits: {accessResult.summary.hitCount}</span>
            <span>Enrichment records: {accessResult.summary.enrichmentRecordCount}</span>
            <span>IP provided: {accessResult.match.ipAddressProvided ? 'yes' : 'no'}</span>
            <span>Email provided: {accessResult.match.emailProvided ? 'yes' : 'no'}</span>
          </div>

          <div className={styles.subTitle}>Latest Hits</div>
          <div className={styles.list}>
            {accessResult.hits.length === 0 ? (
              <div className={styles.listItem}>No matching hits found.</div>
            ) : (
              accessResult.hits.map((hit) => (
                <div key={hit.id} className={styles.listItem}>
                  <div>ID: <span className={styles.mono}>{hit.id}</span></div>
                  <div>Pixel: <span className={styles.mono}>{hit.pixelId}</span></div>
                  <div>IP: <span className={styles.mono}>{hit.ipAddress ?? '—'}</span></div>
                  <div>Page: <span className={styles.mono}>{hit.pageUrl}</span></div>
                  <div>At: {new Date(hit.createdAt).toLocaleString()}</div>
                </div>
              ))
            )}
          </div>

          <div className={styles.subTitle}>Enrichment Records</div>
          <div className={styles.list}>
            {accessResult.enrichment.length === 0 ? (
              <div className={styles.listItem}>No matching enrichment records found.</div>
            ) : (
              accessResult.enrichment.map((row) => (
                <div key={row.id} className={styles.listItem}>
                  <div>ID: <span className={styles.mono}>{row.id}</span></div>
                  <div>IP: <span className={styles.mono}>{row.ipAddress}</span></div>
                  <div>
                    Name: {[row.firstName, row.lastName].filter(Boolean).join(' ') || '—'}
                  </div>
                  <div>Personal Email: {row.personalEmail || '—'}</div>
                  <div>Work Email: {row.workEmail || '—'}</div>
                  <div>Company: {row.companyName || '—'}</div>
                  <div>At: {new Date(row.createdAt).toLocaleString()}</div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      <Card className={styles.resultCard}>
        <h2 className={styles.cardTitle}>Form Fields Captured By Script</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 0 }}>
          The classifier supports common patterns from WordPress, Contact Form 7, WPForms, Elementor, and most custom forms
          by checking input name/id/label/placeholder/autocomplete.
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Canonical Key</th>
                <th>Meaning</th>
                <th>Common Field Names / Labels</th>
              </tr>
            </thead>
            <tbody>
              {CAPTURED_FIELD_ROWS.map((row) => (
                <tr key={row.key}>
                  <td><span className={styles.mono}>{row.key}</span></td>
                  <td>{row.meaning}</td>
                  <td>{row.commonNames}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className={styles.resultCard}>
        <h2 className={styles.cardTitle}>Public Delete Requests</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 0 }}>
          Requests submitted from the public URL appear here. There is no reject action; accept will delete matching user data immediately.
        </p>
        {requestsLoading ? (
          <div className={styles.listItem}>Loading requests…</div>
        ) : requests.length === 0 ? (
          <div className={styles.listItem}>No pending requests.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Requested At</th>
                  <th>Email</th>
                  <th>IP</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {requests.map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.createdAt).toLocaleString()}</td>
                    <td>{row.email || '—'}</td>
                    <td><span className={styles.mono}>{row.ipAddress || '—'}</span></td>
                    <td>{row.status}</td>
                    <td>
                      <Button
                        size="sm"
                        variant="danger"
                        loading={isAccepting}
                        onClick={() => acceptDeleteRequest(row.id)}
                      >
                        Accept & Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {requestPages > 1 && (
          <div className={styles.capturedFieldsPagination}>
            <Button
              size="sm"
              variant="ghost"
              disabled={requestsPage <= 1}
              onClick={() => setRequestsPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span>Page {requestsPage} of {requestPages}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={requestsPage >= requestPages}
              onClick={() => setRequestsPage((p) => Math.min(requestPages, p + 1))}
            >
              Next
            </Button>
          </div>
        )}
      </Card>
    </>
  )
}
