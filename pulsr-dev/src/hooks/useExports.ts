import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchExports,
  createExport,
  reExport,
  EXPORT_QUERY_KEYS,
} from '../services/export.service'
import type { ExportCreateInput } from '../models/export.model'
import { useAgencyStore } from '../store/agency.store'
import { useToast } from './useToast'

export function useExports() {
  const agencyId = useAgencyStore((s) => s.currentAgency?.id ?? '')
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const query = useQuery({
    queryKey: EXPORT_QUERY_KEYS.list(agencyId),
    queryFn: () => fetchExports(agencyId),
    enabled: !!agencyId,
  })

  const createMutation = useMutation({
    mutationFn: (input: ExportCreateInput) => createExport(agencyId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: EXPORT_QUERY_KEYS.list(agencyId) })
      toast('Export created', 'success')
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  const reExportMutation = useMutation({
    mutationFn: (exportId: string) => reExport(agencyId, exportId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: EXPORT_QUERY_KEYS.list(agencyId) })
      toast('CSV downloaded', 'success')
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  return {
    exports: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    createExport: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    reExport: reExportMutation.mutateAsync,
  }
}
