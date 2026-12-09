import { forwardRef } from 'react'
import styles from './Textarea.module.css'
import { cn } from '../../utils/cn'

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
    return (
      <div className={styles.wrapper}>
        {label && (
          <label className={styles.label} htmlFor={inputId}>
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          className={cn(styles.textarea, error && styles.error, className)}
          {...props}
        />
        {error && <span className={styles.errorMsg}>{error}</span>}
      </div>
    )
  }
)
Textarea.displayName = 'Textarea'
