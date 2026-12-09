export type IncomeRange =
  | 'under_20k' | '20k_44k' | '45k_59k'
  | '60k_74k' | '75k_99k' | '100k_149k'
  | '150k_249k' | '250k_plus'

export type NetWorthRange =
  | 'negative' | 'under_25k' | '25k_99k'
  | '100k_249k' | '250k_499k' | '500k_749k'
  | '750k_999k' | '1m_plus'

export interface VisitorProfile {
  id: string
  hem: string
  pixelId: string
  agencyId: string
  firstName: string | null
  lastName: string | null
  email: string | null
  personalAddress: string | null
  city: string | null
  state: string | null
  zip: string | null
  mobilePhone: string | null
  gender: 'M' | 'F' | null
  ageRange: string | null
  married: boolean | null
  children: boolean | null
  incomeRange: IncomeRange | null
  netWorth: NetWorthRange | null
  homeowner: boolean | null
  workTitle: string | null
  placeOfWork: string | null
  ipAddress: string
  pageUrl: string
  refererUrl: string | null
  firstSeen: string
  lastSeen: string
  timesSeen: number
  leadScore: number | null
}
