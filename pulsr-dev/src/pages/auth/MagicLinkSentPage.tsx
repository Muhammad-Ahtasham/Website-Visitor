import { Link } from 'react-router-dom'
import { ROUTES } from '../../router/routes'

export default function MagicLinkSentPage() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        gap: 16,
        textAlign: 'center',
        padding: 32,
      }}
    >
      <div style={{ fontSize: 48, color: 'var(--accent-primary)' }}>✉</div>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', color: 'var(--text-primary)' }}>
        Check your inbox
      </h1>
      <p style={{ color: 'var(--text-secondary)', maxWidth: 340 }}>
        Click the magic link in your email to sign in to Pulsr.
      </p>
      <Link to={ROUTES.LOGIN} style={{ color: 'var(--accent-primary)', fontSize: 'var(--text-sm)' }}>
        ← Back to sign in
      </Link>
    </div>
  )
}
