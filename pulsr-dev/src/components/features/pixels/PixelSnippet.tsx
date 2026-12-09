import { useMemo, useState } from 'react'
import styles from './PixelSnippet.module.css'
import { IdeCodeBlock } from '../../ui/IdeCodeBlock'
import { Button } from '../../ui/Button'
import { useTestPixel } from '../../../hooks/usePixels'
import { cn } from '../../../utils/cn'
import type { TestPixelResult } from '../../../services/pixel.service'
import {
  buildPixelInstallSnippet,
  snippetModeLabel,
  snippetModeToPrismLanguage,
  type SnippetMode,
} from '../../../utils/pixelSnippets'

function fileTitle(mode: SnippetMode): string {
  if (mode === 'html') return 'install.html'
  if (mode === 'react') return 'App.tsx'
  return 'page.tsx'
}

interface PixelSnippetProps {
  pixelId: string
  pageUrl: string
  snippetUrl: string
}

export function PixelSnippet({ pixelId, pageUrl, snippetUrl }: PixelSnippetProps) {
  const testMutation = useTestPixel()
  const [testResult, setTestResult] = useState<TestPixelResult | null>(null)
  const [mode, setMode] = useState<SnippetMode>('html')

  const installCode = useMemo(() => buildPixelInstallSnippet(mode, snippetUrl), [mode, snippetUrl])

  const handleTest = async () => {
    const result = await testMutation.mutateAsync({ pixelId, pageUrl })
    setTestResult(result)
    setTimeout(() => setTestResult(null), 8000)
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.title}>Installation code</div>
      <p className={styles.hint}>
        Paste the snippet that matches your site. HTML is the default; use React or Next.js tabs for SPAs.
      </p>
      <div className={styles.tabs} role="tablist" aria-label="Snippet format">
        {(['html', 'react', 'next'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            className={mode === m ? styles.tabActive : styles.tab}
            onClick={() => setMode(m)}
          >
            {snippetModeLabel(m)}
          </button>
        ))}
      </div>
      <IdeCodeBlock
        code={installCode}
        language={snippetModeToPrismLanguage(mode)}
        title={fileTitle(mode)}
        showLineNumbers
      />
      <div className={styles.actions}>
        <Button size="sm" variant="ghost" onClick={handleTest} loading={testMutation.isPending}>
          Test installation
        </Button>
      </div>
      {testResult !== null && (
        <div className={cn(styles.testResult, testResult.success ? styles.success : styles.fail)}>
          {testResult.success
            ? '✓ Script tag found on page.'
            : '⚠ Script tag not found on page.'}
        </div>
      )}
    </div>
  )
}
