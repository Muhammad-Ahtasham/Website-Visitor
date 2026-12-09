import { api } from './api.service'

export const PRIVACY_QUERY_KEYS = {
  all: ['privacy'] as const,
  deleteRequests: (page: number, limit: number) => ['privacy', 'delete-requests', String(page), String(limit)] as const,
}

type SubjectLookupInput = {
  ipAddress?: string
  email?: string
}

export type SubjectAccessResult = {
  match: {
    ipAddressProvided: boolean
    emailProvided: boolean
  }
  summary: {
    hitCount: number
    enrichmentRecordCount: number
  }
  hits: Array<{
    id: string
    pixelId: string
    ipAddress: string | null
    pageUrl: string
    createdAt: string
  }>
  enrichment: Array<{
    id: string
    ipAddress: string
    firstName?: string | null
    lastName?: string | null
    personalEmail?: string | null
    workEmail?: string | null
    companyName?: string | null
    createdAt: string
  }>
}

type SubjectEraseResult = {
  deletedHits: number
  deletedEnrichmentRecords: number
}

export type DeleteRequestItem = {
  id: string
  email: string | null
  ipAddress: string | null
  status: string
  createdAt: string
}

function cleanLookupInput(input: SubjectLookupInput): SubjectLookupInput {
  const ipAddress = input.ipAddress?.trim()
  const email = input.email?.trim()
  return {
    ...(ipAddress ? { ipAddress } : {}),
    ...(email ? { email } : {}),
  }
}

export async function subjectAccess(input: SubjectLookupInput): Promise<SubjectAccessResult> {
  const { data } = await api.post<{ data: SubjectAccessResult }>('/privacy/subject/access', cleanLookupInput(input))
  return data.data
}

export async function subjectErase(input: SubjectLookupInput): Promise<SubjectEraseResult> {
  const { data } = await api.post<{ data: SubjectEraseResult }>('/privacy/subject/erase', cleanLookupInput(input))
  return data.data
}

export async function queueRetentionPurge(): Promise<{ queued: boolean }> {
  const { data } = await api.post<{ data: { queued: boolean } }>('/privacy/retention/purge')
  return data.data
}

export async function createPublicDeleteRequest(input: { email?: string; ipAddress?: string }): Promise<{ requestId: string; status: string }> {
  const payload = {
    email: input.email?.trim() || undefined,
    ipAddress: input.ipAddress?.trim() || undefined,
  }
  const { data } = await api.post<{ data: { requestId: string; status: string } }>(
    '/privacy/public/delete-request',
    payload
  )
  return data.data
}

export async function fetchDeleteRequests(
  opts?: { page?: number; limit?: number }
): Promise<{ items: DeleteRequestItem[]; total: number; page: number; limit: number; pages: number }> {
  const page = Math.max(1, opts?.page ?? 1)
  const limit = Math.max(1, opts?.limit ?? 10)
  const { data } = await api.get<{
    data: { items: DeleteRequestItem[]; total: number; page: number; limit: number; pages: number }
  }>('/privacy/delete-requests', { params: { page, limit } })
  return data.data
}

export async function acceptDeleteRequest(requestId: string): Promise<{
  accepted: boolean
  deletedHits: number
  deletedEnrichmentRecords: number
}> {
  const { data } = await api.post<{
    data: { accepted: boolean; deletedHits: number; deletedEnrichmentRecords: number }
  }>(`/privacy/delete-requests/${requestId}/accept`)
  return data.data
}
