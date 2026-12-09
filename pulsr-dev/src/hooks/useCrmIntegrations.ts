import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchCrmIntegrations,
  createCrmIntegration,
  updateCrmIntegration,
  deleteCrmIntegration,
  CRM_QUERY_KEYS,
} from '../services/crm.service'
import type { CrmIntegrationCreateInput } from '../models/crm.model'
import { useAgencyStore } from '../store/agency.store'
import { useToast } from './useToast'

export function useCrmIntegrations() {
  const agencyId = useAgencyStore((s) => s.currentAgency?.id ?? '')
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const query = useQuery({
    queryKey: CRM_QUERY_KEYS.list(agencyId),
    queryFn: () => fetchCrmIntegrations(agencyId),
    enabled: !!agencyId,
  })

  const createMutation = useMutation({
    mutationFn: (input: CrmIntegrationCreateInput) =>
      createCrmIntegration(agencyId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CRM_QUERY_KEYS.list(agencyId) })
      toast('Integration connected', 'success')
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Parameters<typeof updateCrmIntegration>[1] }) =>
      updateCrmIntegration(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CRM_QUERY_KEYS.list(agencyId) })
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteCrmIntegration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CRM_QUERY_KEYS.list(agencyId) })
      toast('Integration removed', 'info')
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  return {
    integrations: query.data ?? [],
    isLoading: query.isLoading,
    createIntegration: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateIntegration: (id: string, updates: Parameters<typeof updateCrmIntegration>[1]) =>
      updateMutation.mutateAsync({ id, updates }),
    deleteIntegration: deleteMutation.mutateAsync,
  }
}
