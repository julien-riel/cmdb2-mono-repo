import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { relationService } from '@/services/relation.service'
import type { components } from '@/types/api'

interface RelationSearchParams {
  page?: number
  limit?: number
  rel_type_id?: string
  src_ci_id?: string
  dst_ci_id?: string
  status?: string
  search?: string
}

interface TransitiveRelationsParams {
  depth?: number
  rel_type_id?: string
}

export const useRelations = (params: RelationSearchParams = {}) => {
  return useQuery({
    queryKey: ['relations', params],
    queryFn: () => relationService.getRelations(params),
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000, // 30 seconds
  })
}

export const useRelation = (id: string) => {
  return useQuery({
    queryKey: ['relation', id],
    queryFn: () => relationService.getRelationById(id),
    enabled: Boolean(id),
  })
}

export const useTransitiveRelations = (ciId: string, params: TransitiveRelationsParams = {}) => {
  return useQuery({
    queryKey: ['ci', ciId, 'relations', 'transitive', params],
    queryFn: () => relationService.getTransitiveRelations(ciId, params),
    enabled: Boolean(ciId),
    staleTime: 60 * 1000, // 1 minute - transitive relations change less frequently
  })
}

export const useRelationTypes = () => {
  return useQuery({
    queryKey: ['relation-types'],
    queryFn: () => relationService.getRelationTypes(),
    staleTime: 5 * 60 * 1000, // 5 minutes - relation types don't change often
  })
}

export const useCreateRelation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: relationService.createRelation,
    onSuccess: (data) => {
      // Invalidate relation lists to refresh data
      queryClient.invalidateQueries({ queryKey: ['relations'] })
      // Invalidate CI relations that might be affected
      queryClient.invalidateQueries({ queryKey: ['ci', data.src_ci_id, 'relations'] })
      queryClient.invalidateQueries({ queryKey: ['ci', data.dst_ci_id, 'relations'] })
      // Invalidate transitive relations
      queryClient.invalidateQueries({ queryKey: ['relations', 'transitive'] })
    },
  })
}

export const useUpdateRelation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string
      data: components['schemas']['CIRelationUpdateRequest']
    }) => relationService.updateRelation(id, data),
    onSuccess: (data, variables) => {
      // Update the specific relation in cache
      queryClient.setQueryData(['relation', variables.id], data)
      // Invalidate relation lists to refresh data
      queryClient.invalidateQueries({ queryKey: ['relations'] })
      // Invalidate CI relations that might be affected
      if (data.src_ci_id) {
        queryClient.invalidateQueries({ queryKey: ['ci', data.src_ci_id, 'relations'] })
      }
      if (data.dst_ci_id) {
        queryClient.invalidateQueries({ queryKey: ['ci', data.dst_ci_id, 'relations'] })
      }
      // Invalidate transitive relations
      queryClient.invalidateQueries({ queryKey: ['relations', 'transitive'] })
    },
  })
}

export const useDeleteRelation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: relationService.deleteRelation,
    onSuccess: (_, id) => {
      // Remove the relation from cache
      queryClient.removeQueries({ queryKey: ['relation', id] })
      // Invalidate relation lists to refresh data
      queryClient.invalidateQueries({ queryKey: ['relations'] })
      // Invalidate all CI relations since we don't know which CIs were affected
      queryClient.invalidateQueries({
        queryKey: ['ci'],
        predicate: (query) => query.queryKey.includes('relations'),
      })
      // Invalidate transitive relations
      queryClient.invalidateQueries({ queryKey: ['relations', 'transitive'] })
    },
  })
}

export const useRelationHistory = (id: string, params: { page?: number; limit?: number } = {}) => {
  return useQuery({
    queryKey: ['relation', id, 'history', params],
    queryFn: () => relationService.getRelationHistory(id, params),
    enabled: Boolean(id),
    placeholderData: (previousData) => previousData,
  })
}

export const useCreateRelationType = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: relationService.createRelationType,
    onSuccess: () => {
      // Invalidate relation types to refresh data
      queryClient.invalidateQueries({ queryKey: ['relation-types'] })
    },
  })
}
