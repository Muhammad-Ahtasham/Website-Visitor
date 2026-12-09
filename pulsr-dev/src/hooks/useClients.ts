import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchClients,
  fetchClient,
  createClient,
  deleteClient,
  CLIENT_QUERY_KEYS,
} from '../services/client.service'
import type { ClientCreateInput } from '../models/client.model'
import { useToast } from './useToast'

export function useClients() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const query = useQuery({
    queryKey: CLIENT_QUERY_KEYS.list(),
    queryFn: () => fetchClients(),
  })

  const createMutation = useMutation({
    mutationFn: (input: ClientCreateInput) => createClient(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CLIENT_QUERY_KEYS.list() })
      toast('Client created', 'success')
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteClient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CLIENT_QUERY_KEYS.list() })
      toast('Client deleted', 'info')
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  return {
    clients: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    createClient: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    deleteClient: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  }
}

export function useClient(clientId: string) {
  return useQuery({
    queryKey: CLIENT_QUERY_KEYS.detail(clientId),
    queryFn: () => fetchClient(clientId),
    enabled: !!clientId,
  })
}

export function useDeleteClient() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  return useMutation({
    mutationFn: (clientId: string) => deleteClient(clientId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CLIENT_QUERY_KEYS.list() })
      toast('Client deleted', 'success')
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })
}
