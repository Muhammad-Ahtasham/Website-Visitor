export interface Agency {
  id: string
  name: string
  slug: string
  logoUrl: string | null
  primaryColor: string | null
  createdAt: string
}

export interface AgencyMember {
  id: string
  agencyId: string
  userId: string
  role: 'admin' | 'member'
  email: string
  fullName: string
}
