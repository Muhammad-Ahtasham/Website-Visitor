import { useAgencyStore } from '../store/agency.store'

export function useAgency() {
  const { currentAgency, agencies, setCurrentAgency } = useAgencyStore()
  return { currentAgency, agencies, setCurrentAgency }
}
