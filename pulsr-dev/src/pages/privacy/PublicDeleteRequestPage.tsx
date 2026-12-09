import { useState } from 'react'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { usePublicDeleteRequest } from '../../hooks/usePrivacy'

function isValidEmail(email: string): boolean {
  const t = email.trim()
  if (!t) return false
  // Pragmatic email check (lets backend be authoritative).
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)
}

function isValidIp(ip: string): boolean {
  const t = ip.trim()
  if (!t) return false
  // Simple IPv4 check (backend can accept IPv6; this is just client UX).
  return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(t)
}

export default function PublicDeleteRequestPage() {
  const [useEmail, setUseEmail] = useState(true)
  const [useIpAddress, setUseIpAddress] = useState(false)
  const [email, setEmail] = useState('')
  const [ipAddress, setIpAddress] = useState('')
  const requestMutation = usePublicDeleteRequest()

  const emailTouched = email.trim().length > 0
  const ipTouched = ipAddress.trim().length > 0

  const emailError = useEmail && emailTouched && !isValidEmail(email) ? 'Enter a valid email address' : undefined
  const ipError = useIpAddress && ipTouched && !isValidIp(ipAddress) ? 'Enter a valid IPv4 address' : undefined

  const hasIdentifier =
    (useEmail && email.trim().length > 0 && !emailError) ||
    (useIpAddress && ipAddress.trim().length > 0 && !ipError)

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <Card className="public-delete-request-card">
        <h2 style={{ marginTop: 0 }}>Request Data Deletion</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
          Select identifier type (Email and/or IP), then submit deletion request.
          Your request will appear in our privacy queue and be accepted by our team.
        </p>
        <div style={{ display: 'flex', gap: 16, marginBottom: 10 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" checked={useEmail} onChange={(e) => setUseEmail(e.target.checked)} />
            Email
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" checked={useIpAddress} onChange={(e) => setUseIpAddress(e.target.checked)} />
            IP Address
          </label>
        </div>
        {useEmail && (
          <Input
            label="Email"
            placeholder="person@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
          />
        )}
        {useIpAddress && (
          <Input
            label="IP Address"
            placeholder="203.0.113.5"
            value={ipAddress}
            onChange={(e) => setIpAddress(e.target.value)}
            error={ipError}
          />
        )}
        <div style={{ marginTop: 12 }}>
          <Button
            variant="primary"
            loading={requestMutation.isPending}
            disabled={!hasIdentifier}
            onClick={() =>
              requestMutation.mutate({
                email: useEmail ? email : undefined,
                ipAddress: useIpAddress ? ipAddress : undefined,
              })
            }
          >
            Submit Deletion Request
          </Button>
        </div>
      </Card>
    </div>
  )
}
