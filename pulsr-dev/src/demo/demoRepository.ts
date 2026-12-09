import type { Agency } from '../models/agency.model'
import type { Client, ClientCreateInput } from '../models/client.model'
import type { Pixel, PixelCreateInput, PixelHit } from '../models/pixel.model'
import type { DataExport, ExportCreateInput } from '../models/export.model'
import type { CrmIntegration, CrmIntegrationCreateInput } from '../models/crm.model'
import type { DashboardMetrics, RecentHit, ClientAnalytic } from '../services/analytics.service'

export const DEMO_AGENCY_ID = 'demo-agency'

export const DEMO_AGENCY: Agency = {
  id: DEMO_AGENCY_ID,
  name: 'Demo Workspace',
  slug: 'demo',
  logoUrl: null,
  primaryColor: null,
  createdAt: '2025-01-15T10:00:00.000Z',
}

function iso(d: Date): string {
  return d.toISOString()
}

function rid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

function snippetFor(pixelId: string): string {
  return `<!-- Pulsr pixel: ${pixelId} -->\n<script async src="https://cdn.pulsr.io/p.js?id=${pixelId}"></script>`
}

function matchRatePct(total: number, identified: number): number {
  if (total <= 0) return 0
  return Math.round((identified / total) * 1000) / 10
}

let clients: Client[] = [
  {
    id: 'client-demo-1',
    agencyId: DEMO_AGENCY_ID,
    name: 'Acme Corp',
    websiteUrl: 'https://acme.example.com',
    industry: 'SaaS',
    createdAt: '2025-02-01T12:00:00.000Z',
    pixelCount: 1,
    totalVisitors: 1240,
    identifiedVisitors: 312,
    matchRate: matchRatePct(1240, 312),
  },
  {
    id: 'client-demo-2',
    agencyId: DEMO_AGENCY_ID,
    name: 'Northwind Labs',
    websiteUrl: 'https://northwind.example.com',
    industry: 'Research',
    createdAt: '2025-02-10T09:00:00.000Z',
    pixelCount: 0,
    totalVisitors: 0,
    identifiedVisitors: 0,
    matchRate: 0,
  },
]

let pixels: Pixel[] = [
  {
    id: 'pixel-demo-1',
    clientId: 'client-demo-1',
    agencyId: DEMO_AGENCY_ID,
    name: 'Acme Homepage',
    targetUrl: 'https://acme.example.com',
    status: 'active',
    snippetUrl: snippetFor('pixel-demo-1'),
    createdAt: '2025-02-05T14:30:00.000Z',
    lastHitAt: iso(new Date(Date.now() - 120_000)),
    totalHits: 1240,
    identifiedHits: 312,
    matchRate: matchRatePct(1240, 312),
  },
]

const hitsByPixel: Record<string, PixelHit[]> = {
  'pixel-demo-1': [
    {
      id: 'hit-1',
      pixelId: 'pixel-demo-1',
      ipAddress: '192.168.1.10',
      pageUrl: '/pricing',
      refererUrl: 'https://google.com',
      userAgent: 'Mozilla/5.0',
      timestamp: iso(new Date(Date.now() - 60_000)),
      identified: true,
      visitorName: 'Jordan Lee',
    },
    {
      id: 'hit-2',
      pixelId: 'pixel-demo-1',
      ipAddress: '10.0.0.22',
      pageUrl: '/',
      refererUrl: null,
      userAgent: 'Mozilla/5.0',
      timestamp: iso(new Date(Date.now() - 180_000)),
      identified: false,
      visitorName: null,
    },
  ],
}

let exportsList: DataExport[] = []

let integrations: CrmIntegration[] = []

function syncClientStats(clientId: string): void {
  const c = clients.find((x) => x.id === clientId)
  if (!c) return
  const pxs = pixels.filter((p) => p.clientId === clientId)
  c.pixelCount = pxs.length
  c.totalVisitors = pxs.reduce((a, p) => a + p.totalHits, 0)
  c.identifiedVisitors = pxs.reduce((a, p) => a + p.identifiedHits, 0)
}

function buildVisitorTrend(): DashboardMetrics['visitorTrend'] {
  const out: DashboardMetrics['visitorTrend'] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    d.setHours(0, 0, 0, 0)
    const total = 80 + i * 12
    const identified = Math.floor(total * 0.28)
    out.push({ date: iso(d).slice(0, 10), total, identified })
  }
  return out
}

export function demoDelay<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(value), 40)
  })
}

export function demoGetClients(agencyId: string): Client[] {
  if (agencyId !== DEMO_AGENCY_ID) return []
  return clients.map((c) => ({ ...c }))
}

export function demoGetClient(clientId: string): Client | undefined {
  const c = clients.find((x) => x.id === clientId)
  return c ? { ...c } : undefined
}

export function demoCreateClient(agencyId: string, input: ClientCreateInput): Client {
  const row: Client = {
    id: rid('client'),
    agencyId,
    name: input.name,
    websiteUrl: input.websiteUrl,
    industry: input.industry ?? null,
    createdAt: iso(new Date()),
    pixelCount: 0,
    totalVisitors: 0,
    identifiedVisitors: 0,
    matchRate: 0,
  }
  clients = [...clients, row]
  return { ...row }
}

export function demoGetPixels(agencyId: string): Pixel[] {
  if (agencyId !== DEMO_AGENCY_ID) return []
  return pixels.map((p) => ({ ...p }))
}

export function demoGetPixel(pixelId: string): Pixel | undefined {
  const p = pixels.find((x) => x.id === pixelId)
  return p ? { ...p } : undefined
}

export function demoCreatePixel(input: PixelCreateInput): Pixel {
  const totalHits = 0
  const identifiedHits = 0
  const id = rid('pixel')
  const row: Pixel = {
    id,
    clientId: input.clientId,
    agencyId: DEMO_AGENCY_ID,
    name: input.name,
    targetUrl: input.targetUrl,
    status: 'unverified',
    snippetUrl: snippetFor(id),
    createdAt: iso(new Date()),
    lastHitAt: null,
    totalHits,
    identifiedHits,
    matchRate: 0,
  }
  pixels = [...pixels, row]
  hitsByPixel[id] = []
  syncClientStats(input.clientId)
  return { ...row }
}

export function demoUpdatePixel(
  pixelId: string,
  updates: Partial<Pick<Pixel, 'name' | 'status'>>
): Pixel | undefined {
  const idx = pixels.findIndex((p) => p.id === pixelId)
  if (idx === -1) return undefined
  const next = { ...pixels[idx], ...updates } as Pixel
  pixels = [...pixels.slice(0, idx), next, ...pixels.slice(idx + 1)]
  return { ...next }
}

export function demoDeletePixel(pixelId: string): void {
  const p = pixels.find((x) => x.id === pixelId)
  pixels = pixels.filter((x) => x.id !== pixelId)
  delete hitsByPixel[pixelId]
  if (p) syncClientStats(p.clientId)
}

export function demoGetPixelHits(pixelId: string): PixelHit[] {
  return (hitsByPixel[pixelId] ?? []).map((h) => ({ ...h }))
}

export function demoTestPixel(pixelId: string): { success: boolean; lastHitAt: string | null } {
  const p = pixels.find((x) => x.id === pixelId)
  if (!p) return { success: false, lastHitAt: null }
  const now = iso(new Date())
  const hit: PixelHit = {
    id: rid('hit'),
    pixelId,
    ipAddress: '127.0.0.1',
    pageUrl: '/test-beacon',
    refererUrl: null,
    userAgent: 'PulsrTest/1.0',
    timestamp: now,
    identified: true,
    visitorName: 'Test visitor',
  }
  hitsByPixel[pixelId] = [hit, ...(hitsByPixel[pixelId] ?? [])]
  const total = p.totalHits + 1
  const identified = p.identifiedHits + 1
  const idx = pixels.findIndex((x) => x.id === pixelId)
  const updated: Pixel = {
    ...p,
    lastHitAt: now,
    totalHits: total,
    identifiedHits: identified,
    matchRate: matchRatePct(total, identified),
  }
  pixels = [...pixels.slice(0, idx), updated, ...pixels.slice(idx + 1)]
  syncClientStats(p.clientId)
  return { success: true, lastHitAt: now }
}

export function demoDashboardMetrics(): DashboardMetrics {
  const activePixels = pixels.filter((p) => p.status === 'active').length
  const totalVisitors = pixels.reduce((a, p) => a + p.totalHits, 0)
  const identifiedVisitors = pixels.reduce((a, p) => a + p.identifiedHits, 0)
  return {
    totalVisitors,
    identifiedVisitors,
    matchRate: matchRatePct(totalVisitors, identifiedVisitors),
    activePixels,
    visitorTrend: buildVisitorTrend(),
  }
}

export function demoRecentHits(): RecentHit[] {
  const list: RecentHit[] = []
  for (const p of pixels) {
    for (const h of hitsByPixel[p.id] ?? []) {
      list.push({
        id: h.id,
        pixelId: p.id,
        pixelName: p.name,
        visitorName: h.visitorName,
        pageUrl: h.pageUrl,
        timestamp: h.timestamp,
        identified: h.identified,
      })
    }
  }
  return list
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 10)
}

export function demoClientAnalytics(): ClientAnalytic[] {
  return clients.map((c) => ({
    clientId: c.id,
    clientName: c.name,
    pixelCount: c.pixelCount,
    totalVisitors: c.totalVisitors,
    identifiedVisitors: c.identifiedVisitors,
    matchRate: matchRatePct(c.totalVisitors, c.identifiedVisitors),
  }))
}

export function demoGetExports(): DataExport[] {
  return exportsList.map((e) => ({ ...e }))
}

export function demoCreateExport(_agencyId: string, input: ExportCreateInput): DataExport {
  const id = rid('export')
  const row: DataExport = {
    id,
    agencyId: DEMO_AGENCY_ID,
    pixelId: input.pixelId && input.pixelId !== '' ? input.pixelId : null,
    clientId: input.clientId && input.clientId !== '' ? input.clientId : null,
    type: input.type,
    status: 'completed',
    delivery: input.delivery,
    recordCount: 428,
    fileUrl: input.delivery === 'download' ? '#' : null,
    emailSentTo: input.delivery === 'email' ? input.emailTo ?? null : null,
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    createdAt: iso(new Date()),
    completedAt: iso(new Date()),
  }
  exportsList = [row, ...exportsList]
  return { ...row }
}

export function demoReExport(exportId: string): DataExport | undefined {
  const idx = exportsList.findIndex((e) => e.id === exportId)
  if (idx === -1) return undefined
  const prev = exportsList[idx]
  if (!prev) return undefined
  const row: DataExport = {
    id: prev.id,
    agencyId: prev.agencyId,
    pixelId: prev.pixelId,
    clientId: prev.clientId,
    type: prev.type,
    status: 'completed',
    delivery: prev.delivery,
    recordCount: prev.recordCount ?? 428,
    fileUrl: prev.fileUrl,
    emailSentTo: prev.emailSentTo,
    dateFrom: prev.dateFrom,
    dateTo: prev.dateTo,
    createdAt: prev.createdAt,
    completedAt: iso(new Date()),
  }
  exportsList = [...exportsList.slice(0, idx), row, ...exportsList.slice(idx + 1)]
  return { ...row }
}

export function demoGetIntegrations(): CrmIntegration[] {
  return integrations.map((i) => ({ ...i }))
}

export function demoCreateIntegration(
  agencyId: string,
  input: CrmIntegrationCreateInput
): CrmIntegration {
  const row: CrmIntegration = {
    id: rid('crm'),
    agencyId,
    clientId: input.clientId,
    provider: input.provider,
    enabled: true,
    apiKey: input.apiKey ?? null,
    webhookUrl: input.webhookUrl ?? null,
    lastSyncAt: null,
    syncedCount: 0,
    createdAt: iso(new Date()),
  }
  integrations = [...integrations, row]
  return { ...row }
}

export function demoUpdateIntegration(
  integrationId: string,
  updates: Partial<Pick<CrmIntegration, 'enabled' | 'apiKey' | 'webhookUrl'>>
): CrmIntegration | undefined {
  const idx = integrations.findIndex((x) => x.id === integrationId)
  if (idx === -1) return undefined
  const next = { ...integrations[idx], ...updates } as CrmIntegration
  integrations = [...integrations.slice(0, idx), next, ...integrations.slice(idx + 1)]
  return { ...next }
}

export function demoDeleteIntegration(integrationId: string): void {
  integrations = integrations.filter((x) => x.id !== integrationId)
}
