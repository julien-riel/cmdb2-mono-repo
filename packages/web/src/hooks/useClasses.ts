import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { message } from 'antd'
import { classService } from '../services/class.service'
import type {
  ClassUpdateRequest,
  AttributeCreateRequest,
  AttributeUpdateRequest,
} from '../services/class.service'

/**
 * Hook for fetching all available CI classes
 * @returns Query result with classes list, cached for 5 minutes
 */
export const useClasses = () => {
  return useQuery({
    queryKey: ['classes'],
    queryFn: classService.getClasses,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

/**
 * Hook for fetching class hierarchy data for visualization
 * @returns Query result with hierarchical class structure
 */
export const useClassHierarchy = () => {
  return useQuery({
    queryKey: ['classes', 'hierarchy'],
    queryFn: classService.getClassHierarchy,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Hook for fetching a single class by ID
 * @param id - The class identifier
 * @param enabled - Whether the query should be enabled (default: true)
 * @returns Query result with class details or disabled if conditions not met
 */
export const useClass = (id: string, enabled = true) => {
  return useQuery({
    queryKey: ['classes', id],
    queryFn: () => classService.getClass(id),
    enabled: !!id && enabled,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Hook for fetching attributes defined for a specific class
 * @param classId - The class identifier
 * @returns Query result with class attributes or disabled if no class ID provided
 */
export const useClassAttributes = (classId: string) => {
  return useQuery({
    queryKey: ['classes', classId, 'attributes'],
    queryFn: () => classService.getClassAttributes(classId),
    enabled: !!classId,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Hook for creating a new CI class
 * @returns Mutation function with success/error notifications and cache invalidation
 */
export const useCreateClass = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: classService.createClass,
    onSuccess: (newClass) => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['classes', 'hierarchy'] })
      message.success(`Classe "${newClass.name}" créée avec succès`)
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message || 'Erreur lors de la création de la classe'
      message.error(errorMessage)
    },
  })
}

/**
 * Hook for updating an existing CI class
 * @returns Mutation function with success/error notifications and cache updates
 */
export const useUpdateClass = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ClassUpdateRequest }) =>
      classService.updateClass(id, data),
    onSuccess: (updatedClass, variables) => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['classes', 'hierarchy'] })
      queryClient.invalidateQueries({ queryKey: ['classes', variables.id] })
      message.success(`Classe "${updatedClass.name}" mise à jour avec succès`)
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message || 'Erreur lors de la mise à jour de la classe'
      message.error(errorMessage)
    },
  })
}

/**
 * Hook for deleting a CI class
 * @returns Mutation function with success/error notifications and cache cleanup
 */
export const useDeleteClass = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: classService.deleteClass,
    onSuccess: (_, classId) => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['classes', 'hierarchy'] })
      queryClient.removeQueries({ queryKey: ['classes', classId] })
      message.success('Classe supprimée avec succès')
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message || 'Erreur lors de la suppression de la classe'
      message.error(errorMessage)
    },
  })
}

/**
 * Hook for creating a new attribute for a CI class
 * @returns Mutation function with success/error notifications and attribute cache invalidation
 */
export const useCreateAttr = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ classId, data }: { classId: string; data: AttributeCreateRequest }) =>
      classService.createAttribute(classId, data),
    onSuccess: (newAttr, { classId }) => {
      queryClient.invalidateQueries({ queryKey: ['classes', classId, 'attributes'] })
      message.success(`Attribut "${newAttr.name}" créé avec succès`)
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message || "Erreur lors de la création de l'attribut"
      message.error(errorMessage)
    },
  })
}

/**
 * Hook for updating an existing class attribute
 * @returns Mutation function with success/error notifications and attribute cache refresh
 */
export const useUpdateAttr = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      attrId,
      data,
    }: {
      attrId: string
      data: AttributeUpdateRequest
      classId: string
    }) => classService.updateAttribute(attrId, data),
    onSuccess: (updatedAttr, variables) => {
      queryClient.invalidateQueries({ queryKey: ['classes', variables.classId, 'attributes'] })
      message.success(`Attribut "${updatedAttr.name}" mis à jour avec succès`)
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message || "Erreur lors de la mise à jour de l'attribut"
      message.error(errorMessage)
    },
  })
}

/**
 * Hook for deleting a class attribute
 * @returns Mutation function with success/error notifications and attribute cache cleanup
 */
export const useDeleteAttr = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ attrId }: { attrId: string; classId: string }) =>
      classService.deleteAttribute(attrId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['classes', variables.classId, 'attributes'] })
      message.success('Attribut supprimé avec succès')
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message || "Erreur lors de la suppression de l'attribut"
      message.error(errorMessage)
    },
  })
}
