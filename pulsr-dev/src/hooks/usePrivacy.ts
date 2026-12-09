import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  PRIVACY_QUERY_KEYS,
  queueRetentionPurge,
  subjectAccess,
  subjectErase,
  fetchDeleteRequests,
  acceptDeleteRequest,
  createPublicDeleteRequest,
  type SubjectAccessResult,
} from '../services/privacy.service'
import { useToast } from './useToast'

type SubjectLookupInput = {
  ipAddress?: string
  email?: string
}

export function usePrivacy() {
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const accessMutation = useMutation({
    mutationFn: (input: SubjectLookupInput) => subjectAccess(input),
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  const eraseMutation = useMutation({
    mutationFn: (input: SubjectLookupInput) => subjectErase(input),
    onSuccess: () => toast('Subject erase completed', 'success'),
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  const purgeMutation = useMutation({
    mutationFn: queueRetentionPurge,
    onSuccess: () => toast('Retention purge job queued', 'success'),
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  const acceptMutation = useMutation({
    mutationFn: acceptDeleteRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRIVACY_QUERY_KEYS.all })
      toast('Delete request accepted and data deleted', 'success')
    },
    onError: (err: Error) => toast(err.message, 'danger'),
  })

  return {
    runSubjectAccess: (input: SubjectLookupInput) => accessMutation.mutateAsync(input),
    runSubjectErase: (input: SubjectLookupInput) => eraseMutation.mutateAsync(input),
    runRetentionPurge: () => purgeMutation.mutateAsync(),
    accessResult: (accessMutation.data ?? null) as SubjectAccessResult | null,
    isAccessLoading: accessMutation.isPending,
    isEraseLoading: eraseMutation.isPending,
    isPurgeLoading: purgeMutation.isPending,
    acceptDeleteRequest: (requestId: string) => acceptMutation.mutateAsync(requestId),
    isAccepting: acceptMutation.isPending,
  }
}

export function useDeleteRequests(opts?: { page?: number; limit?: number }) {
  const page = opts?.page ?? 1
  const limit = opts?.limit ?? 10
  const query = useQuery({
    queryKey: PRIVACY_QUERY_KEYS.deleteRequests(page, limit),
    queryFn: () => fetchDeleteRequests({ page, limit }),
  })

  return {
    requests: query.data?.items ?? [],
    total: query.data?.total ?? 0,
    page: query.data?.page ?? page,
    pages: query.data?.pages ?? 1,
    limit: query.data?.limit ?? limit,
    isLoading: query.isLoading,
    error: query.error,
  }
}

export function usePublicDeleteRequest() {
  const { toast } = useToast()
  return useMutation({
    mutationFn: (input: { email?: string; ipAddress?: string }) => createPublicDeleteRequest(input),
    onSuccess: () => toast('Delete request submitted', 'success'),
    onError: (err: Error) => toast(err.message, 'danger'),
  })
}
