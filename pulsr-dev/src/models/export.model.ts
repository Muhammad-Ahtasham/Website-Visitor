export type ExportType = 'b2c' | 'b2b'
export type ExportStatus = 'pending' | 'processing' | 'completed' | 'failed'
export type ExportDelivery = 'download' | 'email'

export interface DataExport {
  id: string
  agencyId: string
  pixelId: string | null
  clientId: string | null
  type: ExportType
  status: ExportStatus
  delivery: ExportDelivery
  recordCount: number | null
  fileUrl: string | null
  emailSentTo: string | null
  dateFrom: string
  dateTo: string
  createdAt: string
  completedAt: string | null
}

export type ExportCreateInput = {
  pixelId?: string
  clientId?: string
  type: ExportType
  delivery: ExportDelivery
  dateFrom: string
  dateTo: string
  emailTo?: string
}
