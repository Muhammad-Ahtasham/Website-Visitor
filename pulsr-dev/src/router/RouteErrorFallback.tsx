import { isRouteErrorResponse, useRouteError } from 'react-router-dom'

function errorMessage(err: unknown): string {
  if (isRouteErrorResponse(err)) {
    return `${err.status} ${err.statusText}`
  }
  if (err instanceof Error) {
    return err.message
  }
  return 'Something went wrong'
}

export function RouteErrorFallback() {
  const err = useRouteError()
  const message = errorMessage(err)

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: 24,
        background: 'var(--bg-base)',
        color: 'var(--text-primary)',
        fontFamily: "'Rubik', system-ui, sans-serif",
        fontSize: 14,
      }}
    >
      <h1 style={{ fontSize: 20, marginBottom: 12 }}>This page failed to load</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: 16, lineHeight: 1.5 }}>
        Check the browser console for details. If you opened this file directly from disk, run{' '}
        <code style={{ color: 'var(--accent-secondary)' }}>npm run dev</code> and open the URL Vite prints
        (e.g.{' '}
        <code style={{ color: 'var(--accent-secondary)' }}>http://localhost:5173</code>).
      </p>
      <pre
        style={{
          padding: 16,
          borderRadius: 8,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          overflow: 'auto',
          fontSize: 12,
          color: 'var(--status-danger)',
        }}
      >
        {message}
      </pre>
    </div>
  )
}
