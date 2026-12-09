export type { Agency, AgencyMember } from '../models/agency.model'
export type { Client, ClientCreateInput } from '../models/client.model'
export type { Pixel, PixelHit, PixelCreateInput, PixelStatus } from '../models/pixel.model'
export type { VisitorProfile, IncomeRange, NetWorthRange } from '../models/visitor.model'
export type { DataExport, ExportCreateInput, ExportType, ExportStatus, ExportDelivery } from '../models/export.model'
export type { CrmIntegration, CrmIntegrationCreateInput, CrmProvider } from '../models/crm.model'

export type SortDirection = 'asc' | 'desc'
export type DateRange = { from: string; to: string }

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}

export interface ApiErrorResponse {
  message: string
  statusCode: number
  errors?: Record<string, string[]>
}
