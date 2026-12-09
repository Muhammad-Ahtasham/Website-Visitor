export type CrmProvider = 'hubspot' | 'klaviyo' | 'ghl' | 'mailchimp' | 'beehiiv' | 'pipedrive'

export interface CrmIntegration {
  id: string
  agencyId: string
  clientId: string
  provider: CrmProvider
  enabled: boolean
  apiKey: string | null
  webhookUrl: string | null
  lastSyncAt: string | null
  syncedCount: number
  createdAt: string
}

export type CrmIntegrationCreateInput = {
  clientId: string
  provider: CrmProvider
  apiKey?: string
  webhookUrl?: string
}
