import { DEMO_MODE } from '../config/demo'
import {
  demoCreatePixel,
  demoDelay,
  demoDeletePixel,
  demoGetPixel,
  demoGetPixelHits,
  demoGetPixels,
  demoTestPixel,
  demoUpdatePixel,
  DEMO_AGENCY_ID,
} from '../demo/demoRepository'
import { api } from './api.service'
import type { EnrichmentResults, Pixel, PixelCreateInput, PixelHit } from '../models/pixel.model'

function extractArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>

    // Common shapes:
    // - { items: [...] }
    // - { data: [...] }
    // - { data: { items: [...] } }
    // - { data: { results: [...] } }
    for (const key of ['items', 'data', 'results', 'pixels']) {
      const val = obj[key]
      if (Array.isArray(val)) return val as T[]

      // Handle nested wrappers like { data: { items: [...] } }
      if (val && typeof val === 'object') {
        const nested = val as Record<string, unknown>
        for (const nestedKey of ['items', 'data', 'results', 'pixels']) {
          const nestedVal = nested[nestedKey]
          if (Array.isArray(nestedVal)) return nestedVal as T[]
        }
      }
    }
  }
  return []
}

export const PIXEL_QUERY_KEYS = {
  all: ['pixels'] as const,
  list: (params?: string) => ['pixels', 'list', params ?? ''] as const,
  detail: (pixelId: string) => ['pixels', 'detail', pixelId] as const,
  hits: (pixelId: string, page: number, limit: number) => ['pixels', 'hits', pixelId, String(page), String(limit)] as const,
  hitStats: (pixelId: string) => ['pixels', 'hit-stats', pixelId] as const,
  capturedFields: (pixelId: string) => ['pixels', 'captured-fields', pixelId] as const,
}

export type TestPixelResult = {
  success: boolean
  lastHitAt: string | null
  foundScriptTag?: boolean
  expectedScriptUrl?: string
  scrapeError?: string | null
  httpStatus?: number | null
  finalUrl?: string | null
  contentType?: string | null
  matchContext?: string | null
  scriptSrcs?: string[]
  htmlPreview?: string | null
}

export type FetchPixelsParams = {
  clientId?: string
  status?: 'active' | 'inactive'
  q?: string
  page?: number
  limit?: number
}

export async function fetchPixels(params?: FetchPixelsParams): Promise<Pixel[]> {
  if (DEMO_MODE) return demoDelay(demoGetPixels(DEMO_AGENCY_ID))
  const { data } = await api.get<unknown>('/pixels', { params })
  return extractArray<Pixel>(data)
}

export async function fetchPixel(pixelId: string): Promise<Pixel> {
  if (DEMO_MODE) {
    const p = demoGetPixel(pixelId)
    if (!p) throw new Error('Pixel not found')
    return demoDelay(p)
  }
  const { data } = await api.get<{ data: Pixel }>(`/pixels/${pixelId}`)
  return data.data
}

export async function createPixel(input: PixelCreateInput): Promise<Pixel> {
  if (DEMO_MODE) return demoDelay(demoCreatePixel(input))
  const { data } = await api.post<{ data: Pixel }>('/pixels', input)
  return data.data
}

export async function updatePixel(
  pixelId: string,
  updates: Partial<Pick<Pixel, 'name' | 'status' | 'targetUrl' | 'webhookUrl' | 'webhookIntegrations'>>
): Promise<Pixel> {
  if (DEMO_MODE) {
    const p = demoUpdatePixel(pixelId, updates)
    if (!p) throw new Error('Pixel not found')
    return demoDelay(p)
  }
  const { data } = await api.patch<{ data: Pixel }>(`/pixels/${pixelId}`, updates)
  return data.data
}

export async function deletePixel(pixelId: string): Promise<void> {
  if (DEMO_MODE) {
    demoDeletePixel(pixelId)
    return demoDelay(undefined)
  }
  await api.delete(`/pixels/${pixelId}`)
}

export async function duplicatePixelHitsForDev(pixelId: string): Promise<{ pixelId: string; duplicated: number }> {
  if (DEMO_MODE) return demoDelay({ pixelId, duplicated: 0 })
  const { data } = await api.post<{ data: { pixelId: string; duplicated: number } }>(
    `/pixels/${pixelId}/dev/duplicate-hits`
  )
  return data.data
}

export async function fetchPixelHits(
  pixelId: string,
  opts?: { limit?: number; page?: number }
): Promise<{ hits: PixelHit[]; total: number; page: number; limit: number; pages: number }> {
  if (DEMO_MODE) {
    const limit = opts?.limit ?? 50
    const page = opts?.page ?? 1
    const all = demoGetPixelHits(pixelId)
    const start = (page - 1) * limit
    const end = start + limit
    const pageHits = all.slice(start, end)
    const total = all.length
    return demoDelay({
      hits: pageHits,
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    })
  }

  const limit = Math.max(1, Math.min(opts?.limit ?? 50, 100))
  const page = Math.max(1, opts?.page ?? 1)

  type ApiPixelHit = {
    id: string
    pixelId: string
    ipAddress: string
    userAgent: string
    referrer?: string | null
    refererUrl?: string | null
    pageUrl: string
    createdAt?: string
    timestamp?: string
    identified?: boolean
    visitorName?: string | null
    enrichedData?: EnrichmentResults | null
  }

  const { data: apiData } = await api.get<{
    data: ApiPixelHit[]
    total?: number
    page?: number
    limit?: number
  }>(`/pixels/${pixelId}/hits`, {
    params: { limit, page },
  })

  const rows = apiData.data ?? extractArray<ApiPixelHit>(apiData)
  const hits = rows.map((h) => {
    const derivedVisitorName = [
      h.enrichedData?.firstName?.trim(),
      h.enrichedData?.lastName?.trim(),
    ].filter(Boolean).join(' ')

    return {
      id: h.id,
      pixelId: h.pixelId,
      ipAddress: h.ipAddress,
      pageUrl: h.pageUrl,
      refererUrl: h.refererUrl ?? h.referrer ?? null,
      userAgent: h.userAgent,
      timestamp: h.timestamp ?? h.createdAt ?? new Date().toISOString(),
      identified: h.identified ?? h.enrichedData != null,
      visitorName: (h.visitorName ?? derivedVisitorName) || h.enrichedData?.companyName || null,
      enrichedData: h.enrichedData ?? null,
    }
  })

  const total = apiData.total ?? hits.length
  const pages = Math.max(1, Math.ceil(total / limit))

  return {
    hits,
    total,
    page: apiData.page ?? page,
    limit: apiData.limit ?? limit,
    pages,
  }
}

export async function fetchPixelHitStats(
  pixelId: string
): Promise<{ totalHits: number; identifiedHits: number; anonymousHits: number; matchRate: number }> {
  const pageSize = 100

  if (DEMO_MODE) {
    const all = demoGetPixelHits(pixelId)
    const identifiedHits = all.filter((hit) => hit.identified).length
    const totalHits = all.length
    const anonymousHits = totalHits - identifiedHits
    const matchRate = totalHits > 0 ? (identifiedHits / totalHits) * 100 : 0

    return demoDelay({ totalHits, identifiedHits, anonymousHits, matchRate })
  }

  const firstPage = await fetchPixelHits(pixelId, { page: 1, limit: pageSize })
  let allHits = [...firstPage.hits]

  for (let page = 2; page <= firstPage.pages; page += 1) {
    const nextPage = await fetchPixelHits(pixelId, { page, limit: pageSize })
    allHits = allHits.concat(nextPage.hits)
  }

  const identifiedHits = allHits.filter((hit) => hit.identified).length
  const totalHits = firstPage.total || allHits.length
  const anonymousHits = totalHits - identifiedHits
  const matchRate = totalHits > 0 ? (identifiedHits / totalHits) * 100 : 0

  return { totalHits, identifiedHits, anonymousHits, matchRate }
}

export type PixelCapturedField = {
  key: string
  label: string
  count: number
  samples: string[]
  lastSeenAt: string | null
}

export async function fetchPixelCapturedFields(
  pixelId: string,
  opts?: { page?: number; limit?: number }
): Promise<{ pixelId: string; scannedHits: number; fields: PixelCapturedField[]; total: number; page: number; limit: number; pages: number }> {
  if (DEMO_MODE) {
    const page = Math.max(1, opts?.page ?? 1)
    const limit = Math.max(1, opts?.limit ?? 10)
    return demoDelay({ pixelId, scannedHits: 0, fields: [], total: 0, page, limit, pages: 1 })
  }
  const page = Math.max(1, opts?.page ?? 1)
  const limit = Math.max(1, opts?.limit ?? 10)
  const { data } = await api.get<{
    data: { pixelId: string; scannedHits: number; fields: PixelCapturedField[]; total: number; page: number; limit: number; pages: number }
  }>(
    `/pixels/${pixelId}/captured-fields`,
    { params: { page, limit } }
  )
  return data.data
}

export async function testPixel(input: {
  pixelId: string
  pageUrl: string
}): Promise<TestPixelResult> {
  if (DEMO_MODE) return demoDelay(demoTestPixel(input.pixelId))
  const { data } = await api.post<unknown>(
    `/pixels/${input.pixelId}/test`,
    { pageUrl: input.pageUrl }
  )
  const obj = (data ?? {}) as Record<string, unknown>
  const success = Boolean((obj as { success?: unknown }).success ?? (obj as { ok?: unknown }).ok)
  const lastHitAt =
    ((obj as { lastHitAt?: unknown }).lastHitAt as string | null | undefined) ??
    ((obj as { timestamp?: unknown }).timestamp as string | null | undefined) ??
    null
  return {
    success,
    lastHitAt,
    foundScriptTag: (obj as { foundScriptTag?: boolean }).foundScriptTag,
    expectedScriptUrl: (obj as { expectedScriptUrl?: string }).expectedScriptUrl,
    scrapeError: (obj as { scrapeError?: string | null }).scrapeError ?? null,
    httpStatus: (obj as { httpStatus?: number | null }).httpStatus ?? null,
    finalUrl: (obj as { finalUrl?: string | null }).finalUrl ?? null,
    contentType: (obj as { contentType?: string | null }).contentType ?? null,
    matchContext: (obj as { matchContext?: string | null }).matchContext ?? null,
    scriptSrcs: Array.isArray((obj as { scriptSrcs?: unknown }).scriptSrcs)
      ? ((obj as { scriptSrcs: string[] }).scriptSrcs)
      : [],
    htmlPreview: (obj as { htmlPreview?: string | null }).htmlPreview ?? null,
  }
}
