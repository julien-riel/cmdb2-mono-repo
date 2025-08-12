import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { message } from 'antd'
import { relationTypeService } from '@/services/relationType.service'
import type { RelationTypeCreateRequest } from '@/services/relationType.service'

const RELATION_TYPES_QUERY_KEY = ['relationTypes']

export const useRelationTypes = () => {
  return useQuery({
    queryKey: RELATION_TYPES_QUERY_KEY,
    queryFn: () => relationTypeService.getAll(),
  })
}

export const useRelationType = (id: string | undefined) => {
  return useQuery({
    queryKey: [...RELATION_TYPES_QUERY_KEY, id],
    queryFn: () => {
      if (!id) throw new Error('ID requis')
      return relationTypeService.getById(id)
    },
    enabled: !!id,
  })
}

export const useRelationTypeUsage = (id: string | undefined) => {
  return useQuery({
    queryKey: [...RELATION_TYPES_QUERY_KEY, id, 'usage'],
    queryFn: () => {
      if (!id) throw new Error('ID requis')
      return relationTypeService.checkUsage(id)
    },
    enabled: !!id,
  })
}

export const useCreateRelationType = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: RelationTypeCreateRequest) => relationTypeService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: RELATION_TYPES_QUERY_KEY })
      message.success('Type de relation créé avec succès')
    },
    onError: (error: any) => {
      message.error(
        error.response?.data?.message || 'Erreur lors de la création du type de relation'
      )
    },
  })
}

export const useUpdateRelationType = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<RelationTypeCreateRequest> }) =>
      relationTypeService.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: RELATION_TYPES_QUERY_KEY })
      queryClient.invalidateQueries({ queryKey: [...RELATION_TYPES_QUERY_KEY, variables.id] })
      message.success('Type de relation mis à jour avec succès')
    },
    onError: (error: any) => {
      message.error(
        error.response?.data?.message || 'Erreur lors de la mise à jour du type de relation'
      )
    },
  })
}

export const useDeleteRelationType = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => relationTypeService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: RELATION_TYPES_QUERY_KEY })
      message.success('Type de relation supprimé avec succès')
    },
    onError: (error: any) => {
      message.error(
        error.response?.data?.message || 'Erreur lors de la suppression du type de relation'
      )
    },
  })
}
