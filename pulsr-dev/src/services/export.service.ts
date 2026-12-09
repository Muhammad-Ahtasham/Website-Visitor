import type { AxiosResponse } from 'axios'
import { DEMO_MODE } from '../config/demo'
import {
  demoCreateExport,
  demoDelay,
  demoGetExports,
  demoReExport,
} from '../demo/demoRepository'
import { ApiError, api } from './api.service'
import type { DataExport, ExportCreateInput } from '../models/export.model'

export const EXPORT_QUERY_KEYS = {
  list: (agencyId: string) => ['exports', 'list', agencyId] as const,
}

type ApiResponse<T> = {
  success: boolean
  statusCode: number
  message: string
  data: T
  error: string | null
}

function parseFilenameFromResponse(response: AxiosResponse<Blob>): string {
  const raw = response.headers['x-export-filename']
  if (typeof raw === 'string' && raw.trim()) {
    return raw.trim().replace(/["\\]/g, '')
  }
  const cd = response.headers['content-disposition']
  if (typeof cd === 'string') {
    const star = /filename\*=UTF-8''([^;\s]+)/i.exec(cd)
    if (star?.[1]) {
      try {
        return decodeURIComponent(star[1].replace(/"/g, ''))
      } catch {
        return star[1].replace(/"/g, '')
      }
    }
    const plain = /filename="([^"]+)"/i.exec(cd) ?? /filename=([^;\s]+)/i.exec(cd)
    if (plain?.[1]) return plain[1].replace(/"/g, '')
  }
  return `pixel-hits-${Date.now()}.csv`
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

async function downloadPixelHitsCsv(
  agencyId: string,
  body: {
    pixelId?: string
    clientId?: string
    dateFrom?: string
    dateTo?: string
    exportHistoryId?: string
  },
) {
  const response = await api.post<Blob>(`/agencies/${agencyId}/exports/pixel-hits`, body, {
    responseType: 'blob',
  })
  const blob = response.data
  const ct = response.headers['content-type'] ?? ''
  if (ct.includes('application/json')) {
    const text = await blob.text()
    try {
      const err = JSON.parse(text) as { detail?: string; message?: string }
      throw new ApiError(err.detail ?? err.message ?? 'Export failed', response.status)
    } catch (e) {
      if (e instanceof ApiError) throw e
      throw new ApiError(text || 'Export failed', response.status)
    }
  }
  triggerBlobDownload(blob, parseFilenameFromResponse(response))
}

export async function fetchExports(agencyId: string): Promise<DataExport[]> {
  if (DEMO_MODE) return demoDelay(demoGetExports())
  const { data } = await api.get<ApiResponse<DataExport[]> | DataExport[]>(`/agencies/${agencyId}/exports`)
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object' && 'data' in data && Array.isArray(data.data)) {
    return data.data
  }
  return []
}

export async function createExport(agencyId: string, input: ExportCreateInput): Promise<DataExport> {
  if (DEMO_MODE) return demoDelay(demoCreateExport(agencyId, input))

  if (input.delivery === 'email') {
    const emailTo = input.emailTo?.trim() || ''
    if (!emailTo) throw new ApiError('Please enter an email address', 422)
    await api.post(`/agencies/${agencyId}/exports/pixel-hits/email`, {
      pixelId: input.pixelId?.trim() || undefined,
      clientId: input.clientId?.trim() || undefined,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo,
      delivery: 'email',
      emailTo,
    })
    return {
      id: `local-email-${Date.now()}`,
      agencyId,
      pixelId: input.pixelId?.trim() || null,
      clientId: input.clientId?.trim() || null,
      type: input.type,
      status: 'completed',
      delivery: 'email',
      recordCount: null,
      fileUrl: null,
      emailSentTo: emailTo,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    }
  }

  const pixelId = input.pixelId?.trim() || undefined
  const clientId = input.clientId?.trim() || undefined

  await downloadPixelHitsCsv(agencyId, {
    ...(pixelId ? { pixelId } : {}),
    ...(clientId ? { clientId } : {}),
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
  })

  return {
    id: `local-${Date.now()}`,
    agencyId,
    pixelId: pixelId ?? null,
    clientId: clientId ?? null,
    type: input.type,
    status: 'completed',
    delivery: 'download',
    recordCount: null,
    fileUrl: null,
    emailSentTo: null,
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    createdAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
  }
}

export async function reExport(agencyId: string, exportId: string): Promise<void> {
  if (DEMO_MODE) {
    const row = demoReExport(exportId)
    if (!row) throw new Error('Export not found')
    await demoDelay(undefined)
    return
  }
  await downloadPixelHitsCsv(agencyId, { exportHistoryId: exportId })
}
