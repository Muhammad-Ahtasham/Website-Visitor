import { useState } from 'react'
import styles from './DataTable.module.css'
import { Skeleton } from './Skeleton'
import { cn } from '../../utils/cn'

interface Column<T> {
  key: keyof T | string
  header: string
  width?: string
  render?: (row: T) => React.ReactNode
  sortable?: boolean
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  loading?: boolean
  emptyMessage?: string
  onRowClick?: (row: T) => void
  keyExtractor: (row: T) => string
}

type SortState = { key: string; dir: 'asc' | 'desc' } | null

export function DataTable<T extends Record<string, unknown>>({
  columns,
  data,
  loading = false,
  emptyMessage = 'No data',
  onRowClick,
  keyExtractor,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<SortState>(null)

  const toggleSort = (key: string) => {
    setSort((prev) =>
      prev?.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'asc' }
    )
  }

  const sorted = sort
    ? [...data].sort((a, b) => {
        const av = a[sort.key]
        const bv = b[sort.key]
        if (av == null) return 1
        if (bv == null) return -1
        const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true })
        return sort.dir === 'asc' ? cmp : -cmp
      })
    : data

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={String(col.key)}
                className={cn(styles.th, col.sortable && styles.sortable)}
                style={col.width ? { width: col.width } : undefined}
                onClick={col.sortable ? () => toggleSort(String(col.key)) : undefined}
              >
                {col.header}
                {col.sortable && (
                  <span className={styles.sortIcon}>
                    {sort?.key === String(col.key)
                      ? sort.dir === 'asc' ? '↑' : '↓'
                      : '↕'}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <tr key={i} className={styles.tr}>
                {columns.map((col) => (
                  <td key={String(col.key)} className={styles.td}>
                    <Skeleton height={14} />
                  </td>
                ))}
              </tr>
            ))
          ) : sorted.length === 0 ? (
            <tr className={cn(styles.tr, styles.emptyRow)}>
              <td colSpan={columns.length}>{emptyMessage}</td>
            </tr>
          ) : (
            sorted.map((row) => (
              <tr
                key={keyExtractor(row)}
                className={cn(styles.tr, onRowClick && styles.clickable)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((col) => (
                  <td key={String(col.key)} className={styles.td}>
                    {col.render
                      ? col.render(row)
                      : String(row[col.key as keyof T] ?? '')}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
