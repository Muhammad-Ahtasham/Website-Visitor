export type PixelStatus = 'active' | 'inactive' | 'unverified'

export interface Pixel {
  id: string
  clientId: string
  agencyId?: string
  name: string
  targetUrl: string
  status: PixelStatus
  snippetUrl: string
  createdAt: string
  lastHitAt: string | null
  totalHits: number
  identifiedHits: number
  matchRate: number
  webhookUrl?: string | null
  webhookIntegrations?: Array<'hubspot' | 'mailchimp' | 'google_sheets' | 'pipedrive'>
  webhookLastSyncedAt?: string | null
}

export interface PixelHit {
  id: string
  pixelId: string
  ipAddress: string
  pageUrl: string
  refererUrl: string | null
  userAgent: string
  timestamp: string
  identified: boolean
  visitorName: string | null
  enrichedData?: EnrichmentResults | null
}

export type EnrichmentResults = {
  id: string
  ipAddress: string
  ipCountry?: string | null
  ipRegion?: string | null
  ipLocality?: string | null
  ipPostalCode?: string | null
  firstName?: string | null
  middleName?: string | null
  lastName?: string | null
  gender?: string | null
  birthDate?: string | null
  linkedinUrl?: string | null
  personalEmail?: string | null
  workEmail?: string | null
  jobTitle?: string | null
  companyName?: string | null
  companyWebsite?: string | null
  companyIndustry?: string | null
  country?: string | null
  region?: string | null
  locality?: string | null
  postalCode?: string | null
  isPersonEnriched?: boolean | null
  createdAt?: string | null
}

export type PixelCreateInput = {
  clientId: string
  name: string
  targetUrl: string
}
