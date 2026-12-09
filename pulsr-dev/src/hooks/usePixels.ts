import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchPixels,
  fetchPixel,
  createPixel,
  updatePixel,
  deletePixel,
  duplicatePixelHitsForDev,
  testPixel,
  fetchPixelHits,
  fetchPixelHitStats,
  fetchPixelCapturedFields,
  PIXEL_QUERY_KEYS,
  type TestPixelResult,
} from '../services/pixel.service'
import type { PixelCreateInput } from '../models/pixel.model'
import { useToast } from './useToast'

export function usePixels() {
  const queryClient = useQueryClient()
  const { toast } = useToast()

  // The backend paginates pixels by default (limit=20). For the dashboard-style
  // grid we fetch a larger first page so "missing cards" don't happen.
  const defaultListParams = { page: 1, limit: 100 }

  const query = useQuery({
    queryKey: PIXEL_QUERY_KEYS.list(JSON.stringify(defaultListParams)),
    queryFn: () => fetchPixels(defaultListParams),
  })

  const createMutation = useMutation({
    mutationFn: createPixel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PIXEL_QUERY_KEYS.all })
      toast('Pixel created successfully', 'success')
    },
    onError: (err: Error) => {
      toast(err.message, 'danger')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ pixelId, updates }: { pixelId: string; updates: Parameters<typeof updatePixel>[1] }) =>
      updatePixel(pixelId, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PIXEL_QUERY_KEYS.all })
    },
    onError: (err: Error) => {
      toast(err.message, 'danger')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deletePixel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PIXEL_QUERY_KEYS.all })
      toast('Pixel deleted', 'info')
    },
    onError: (err: Error) => {
      toast(err.message, 'danger')
    },
  })

  const duplicateHitsMutation = useMutation({
    mutationFn: duplicatePixelHitsForDev,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: PIXEL_QUERY_KEYS.all })
      toast(`Duplicated ${result.duplicated} hits for testing`, 'success')
    },
    onError: (err: Error) => {
      toast(err.message, 'danger')
    },
  })

  return {
    pixels: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    createPixel: (input: PixelCreateInput) => createMutation.mutateAsync(input),
    updatePixel: (pixelId: string, updates: Parameters<typeof updatePixel>[1]) =>
      updateMutation.mutateAsync({ pixelId, updates }),
    deletePixel: (pixelId: string) => deleteMutation.mutateAsync(pixelId),
    isDeleting: deleteMutation.isPending,
    duplicateHitsForDev: (pixelId: string) => duplicateHitsMutation.mutateAsync(pixelId),
    isDuplicatingHits: duplicateHitsMutation.isPending,
    isCreating: createMutation.isPending,
  }
}

export function usePixel(pixelId: string) {
  return useQuery({
    queryKey: PIXEL_QUERY_KEYS.detail(pixelId),
    queryFn: () => fetchPixel(pixelId),
    enabled: !!pixelId,
  })
}

export function usePixelHits(
  pixelId: string,
  opts?: { limit?: number; page?: number; refetchInterval?: number | false }
) {
  const limit = opts?.limit ?? 50
  const page = opts?.page ?? 1
  const refetchInterval = opts?.refetchInterval ?? 10_000

  const query = useQuery({
    queryKey: PIXEL_QUERY_KEYS.hits(pixelId, page, limit),
    queryFn: () => fetchPixelHits(pixelId, { limit, page }),
    enabled: !!pixelId,
    refetchInterval,
  })

  const total = query.data?.total ?? 0
  const pages = query.data?.pages ?? Math.max(1, Math.ceil(total / limit))

  return {
    hits: query.data?.hits ?? [],
    total,
    page: query.data?.page ?? page,
    limit: query.data?.limit ?? limit,
    pages,
    isLoading: query.isLoading,
    error: query.error,
  }
}

export function usePixelHitStats(
  pixelId: string,
  opts?: { refetchInterval?: number | false }
) {
  const query = useQuery({
    queryKey: PIXEL_QUERY_KEYS.hitStats(pixelId),
    queryFn: () => fetchPixelHitStats(pixelId),
    enabled: !!pixelId,
    refetchInterval: opts?.refetchInterval ?? 10_000,
  })

  return {
    stats: query.data ?? { totalHits: 0, identifiedHits: 0, anonymousHits: 0, matchRate: 0 },
    isLoading: query.isLoading,
    error: query.error,
  }
}

export function usePixelCapturedFields(
  pixelId: string,
  opts?: { page?: number; limit?: number; refetchInterval?: number | false }
) {
  const page = opts?.page ?? 1
  const limit = opts?.limit ?? 10
  const query = useQuery({
    queryKey: [...PIXEL_QUERY_KEYS.capturedFields(pixelId), String(page), String(limit)],
    queryFn: () => fetchPixelCapturedFields(pixelId, { page, limit }),
    enabled: !!pixelId,
    refetchInterval: opts?.refetchInterval ?? 15_000,
  })

  return {
    fields: query.data?.fields ?? [],
    scannedHits: query.data?.scannedHits ?? 0,
    total: query.data?.total ?? 0,
    page: query.data?.page ?? page,
    pages: query.data?.pages ?? 1,
    limit: query.data?.limit ?? limit,
    isLoading: query.isLoading,
    error: query.error,
  }
}

export function useTestPixel() {
  const { toast } = useToast()
  return useMutation({
    mutationFn: testPixel,
    onSuccess: (result: TestPixelResult) => {
      if (result.success) {
        toast('Pixel is firing correctly!', 'success')
      } else {
        toast('Script tag not found on page', 'warning')
      }
    },
    onError: (err: Error) => {
      toast(err.message, 'danger')
    },
  })
}
