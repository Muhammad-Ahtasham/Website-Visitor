import styles from './Checkbox.module.css'
import { cn } from '../../utils/cn'

interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  description?: string
}

export function Checkbox({ label, description, className, id, ...props }: CheckboxProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-')
  return (
    <label className={cn(styles.wrapper, className)} htmlFor={inputId}>
      <input id={inputId} type="checkbox" className={styles.input} {...props} />
      <span className={styles.meta}>
        <span className={styles.label}>{label}</span>
        {description && <span className={styles.description}>{description}</span>}
      </span>
    </label>
  )
}

