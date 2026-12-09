import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { cn } from '../../utils/cn'
import { useClipboard } from '../../hooks/useClipboard'
import styles from './IdeCodeBlock.module.css'

type IdeCodeBlockProps = {
  code: string
  language: string
  title?: string
  showLineNumbers?: boolean
  className?: string
  compact?: boolean
}

export function IdeCodeBlock({
  code,
  language,
  title = 'snippet',
  showLineNumbers = true,
  className,
  compact = false,
}: IdeCodeBlockProps) {
  const { copied, copy } = useClipboard()

  return (
    <div className={cn(styles.shell, compact && styles.compact, className)}>
      <div className={styles.titleBar}>
        <div className={styles.traffic}>
          <span className={styles.dot} data-color="red" />
          <span className={styles.dot} data-color="yellow" />
          <span className={styles.dot} data-color="green" />
        </div>
        <span className={styles.fileName}>{title}</span>
        <span className={styles.langBadge}>{language}</span>
        <button
          type="button"
          className={cn(styles.copyBtn, copied && styles.copied)}
          onClick={() => copy(code)}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className={styles.editor}>
        <SyntaxHighlighter
          language={language}
          style={vscDarkPlus}
          showLineNumbers={showLineNumbers}
          wrapLines
          wrapLongLines
          customStyle={{
            margin: 0,
            padding: compact ? '10px 12px' : '14px 16px',
            borderRadius: 0,
            fontSize: compact ? 12 : 13,
            lineHeight: 1.55,
            background: '#1e1e1e',
            maxWidth: '100%',
          }}
          lineNumberStyle={{ minWidth: '2.5em', opacity: 0.45, userSelect: 'none' }}
          codeTagProps={{ style: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' } }}
        >
          {code}
        </SyntaxHighlighter>
      </div>
    </div>
  )
}
