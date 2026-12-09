import { DEMO_MODE } from '../config/demo'
import {
  demoCreateIntegration,
  demoDelay,
  demoDeleteIntegration,
  demoGetIntegrations,
  demoUpdateIntegration,
} from '../demo/demoRepository'
import { api } from './api.service'
import type { CrmIntegration, CrmIntegrationCreateInput } from '../models/crm.model'

export const CRM_QUERY_KEYS = {
  list: (agencyId: string) => ['crm', 'list', agencyId] as const,
}

export async function fetchCrmIntegrations(agencyId: string): Promise<CrmIntegration[]> {
  if (DEMO_MODE) return demoDelay(demoGetIntegrations())
  const { data } = await api.get<CrmIntegration[]>(`/agencies/${agencyId}/integrations`)
  return data
}

export async function createCrmIntegration(
  agencyId: string,
  input: CrmIntegrationCreateInput
): Promise<CrmIntegration> {
  if (DEMO_MODE) return demoDelay(demoCreateIntegration(agencyId, input))
  const { data } = await api.post<CrmIntegration>(`/agencies/${agencyId}/integrations`, input)
  return data
}

export async function updateCrmIntegration(
  integrationId: string,
  updates: Partial<Pick<CrmIntegration, 'enabled' | 'apiKey' | 'webhookUrl'>>
): Promise<CrmIntegration> {
  if (DEMO_MODE) {
    const row = demoUpdateIntegration(integrationId, updates)
    if (!row) throw new Error('Integration not found')
    return demoDelay(row)
  }
  const { data } = await api.patch<CrmIntegration>(`/integrations/${integrationId}`, updates)
  return data
}

export async function deleteCrmIntegration(integrationId: string): Promise<void> {
  if (DEMO_MODE) {
    demoDeleteIntegration(integrationId)
    return demoDelay(undefined)
  }
  await api.delete(`/integrations/${integrationId}`)
}
