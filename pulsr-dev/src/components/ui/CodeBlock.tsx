import styles from './CodeBlock.module.css'
import { cn } from '../../utils/cn'
import { useClipboard } from '../../hooks/useClipboard'

interface CodeBlockProps {
  code: string
  language?: string
  showLineNumbers?: boolean
  className?: string
}

export function CodeBlock({ code, language = 'js', showLineNumbers = true, className }: CodeBlockProps) {
  const { copied, copy } = useClipboard()
  const lines = code.split('\n')

  return (
    <div className={cn(styles.wrapper, className)}>
      <div className={styles.header}>
        <span className={styles.language}>{language}</span>
        <button
          className={cn(styles.copyBtn, copied && styles.copied)}
          onClick={() => copy(code)}
        >
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
      <pre className={styles.pre}>
        {showLineNumbers && (
          <span className={styles.lineNumbers}>
            {lines.map((_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </span>
        )}
        <code>{code}</code>
      </pre>
    </div>
  )
}
