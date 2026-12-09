import { useEffect, useMemo, useState } from 'react'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { IdeCodeBlock } from '../../ui/IdeCodeBlock'
import { useClipboard } from '../../../hooks/useClipboard'
import type { Pixel } from '../../../models/pixel.model'
import {
  buildPixelInstallSnippet,
  snippetModeLabel,
  snippetModeToPrismLanguage,
  type SnippetMode,
} from '../../../utils/pixelSnippets'
import styles from './SnippetCopyModal.module.css'

interface SnippetCopyModalProps {
  open: boolean
  pixel: Pixel | null
  onClose: () => void
}

function fileTitle(mode: SnippetMode): string {
  if (mode === 'html') return 'install.html'
  if (mode === 'react') return 'App.tsx'
  return 'page.tsx'
}

export function SnippetCopyModal({ open, pixel, onClose }: SnippetCopyModalProps) {
  const [mode, setMode] = useState<SnippetMode>('html')
  const { copy, copied } = useClipboard()
  const src = pixel?.snippetUrl ?? ''
  const code = useMemo(() => buildPixelInstallSnippet(mode, src), [mode, src])

  useEffect(() => {
    if (!open) setMode('html')
  }, [open])

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Copy installation snippet"
      footer={
        <div className={styles.footer}>
          <Button type="button" variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button type="button" variant="primary" onClick={() => copy(code)}>
            {copied ? 'Copied!' : 'Copy snippet'}
          </Button>
        </div>
      }
    >
      <p className={styles.help}>
        Choose your stack. Each tab copies the full install snippet for that environment — same behavior as on the
        pixel detail page.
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
        code={code}
        language={snippetModeToPrismLanguage(mode)}
        title={fileTitle(mode)}
        showLineNumbers
      />
    </Modal>
  )
}
