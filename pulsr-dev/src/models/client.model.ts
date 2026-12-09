export interface Client {
  id: string
  agencyId?: string
  name: string
  websiteUrl: string
  industry: string | null
  createdAt: string
  pixelCount: number
  totalVisitors: number
  identifiedVisitors: number
  matchRate: number
}

export type ClientCreateInput = Pick<Client, 'name' | 'websiteUrl' | 'industry'>
