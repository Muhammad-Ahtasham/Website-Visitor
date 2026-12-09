import { DEMO_MODE } from '../config/demo'
import {
  demoCreateClient,
  demoDelay,
  demoGetClient,
  demoGetClients,
  DEMO_AGENCY_ID,
} from '../demo/demoRepository'
import { api } from './api.service'
import type { Client, ClientCreateInput } from '../models/client.model'

interface ApiResponse<T> {
  success: boolean
  statusCode: number
  message: string
  data: T
}

function extractArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === 'object') {
    for (const key of ['items', 'data', 'results', 'clients']) {
      const val = (data as Record<string, unknown>)[key]
      if (Array.isArray(val)) return val as T[]
    }
  }
  return []
}

export const CLIENT_QUERY_KEYS = {
  list: () => ['clients', 'list'] as const,
  detail: (clientId: string) => ['clients', 'detail', clientId] as const,
}

export async function fetchClients(q?: string): Promise<Client[]> {
  if (DEMO_MODE) return demoDelay(demoGetClients(DEMO_AGENCY_ID))
  const { data } = await api.get<unknown>('/clients', { params: q ? { q } : undefined })
  return extractArray<Client>(data)
}

export async function fetchClient(clientId: string): Promise<Client> {
  if (DEMO_MODE) {
    const c = demoGetClient(clientId)
    if (!c) throw new Error('Client not found')
    return demoDelay(c)
  }
  const response = await api.get<ApiResponse<Client>>(`/clients/${clientId}`)
  return response.data.data
}

export async function createClient(input: ClientCreateInput): Promise<Client> {
  if (DEMO_MODE) return demoDelay(demoCreateClient(DEMO_AGENCY_ID, input))
  const { data } = await api.post<Client>('/clients', input)
  return data
}

export async function updateClient(
  clientId: string,
  updates: Partial<ClientCreateInput>
): Promise<Client> {
  const response = await api.patch<ApiResponse<Client>>(`/clients/${clientId}`, updates)
  return response.data.data
}

export async function deleteClient(clientId: string): Promise<void> {
  if (DEMO_MODE) return demoDelay(undefined)
  await api.delete(`/clients/${clientId}`)
}
