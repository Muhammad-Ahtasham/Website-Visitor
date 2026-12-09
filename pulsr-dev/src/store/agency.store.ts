import { create } from 'zustand'
import type { Agency } from '../models/agency.model'

interface AgencyState {
  currentAgency: Agency | null
  agencies: Agency[]
  setCurrentAgency: (agency: Agency | null) => void
  setAgencies: (agencies: Agency[]) => void
}

export const useAgencyStore = create<AgencyState>((set) => ({
  currentAgency: null,
  agencies: [],
  setCurrentAgency: (currentAgency) => set({ currentAgency }),
  setAgencies: (agencies) => set({ agencies }),
}))
