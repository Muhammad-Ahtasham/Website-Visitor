export type SnippetMode = 'html' | 'react' | 'next'

export function buildPixelInstallSnippet(mode: SnippetMode, src: string): string {
  if (mode === 'react') {
    return `import { useEffect } from 'react'

export default function App() {
  useEffect(() => {
    const script = document.createElement('script')
    script.src = '${src}'
    script.async = true
    document.head.appendChild(script)
    return () => document.head.removeChild(script)
  }, [])

  return <>{/* your page */}</>
}`
  }
  if (mode === 'next') {
    return `import Script from 'next/script'

export default function Page() {
  return (
    <>
      <Script src="${src}" strategy="afterInteractive" />
      {/* your page */}
    </>
  )
}`
  }
  return `<script async src="${src}"></script>`
}

export function snippetModeToPrismLanguage(mode: SnippetMode): string {
  return mode === 'html' ? 'markup' : 'tsx'
}

export function snippetModeLabel(mode: SnippetMode): string {
  switch (mode) {
    case 'html':
      return 'HTML / Other'
    case 'react':
      return 'React (SPA)'
    case 'next':
      return 'Next.js'
    default:
      return mode
  }
}
