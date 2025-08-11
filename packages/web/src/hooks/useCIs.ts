import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ciService } from '@/services/ci.service'
import type { components } from '@/types/api'

/**
 * Parameters for searching CIs with basic filters
 */
interface CISearchParams {
  /** Page number for pagination (default: 1) */
  page?: number
  /** Number of items per page (default: 20) */
  limit?: number
  /** Text search across CI names and attributes */
  search?: string
  /** Filter by specific class ID */
  class_id?: string
  /** Filter by CI status */
  status?: components['schemas']['CIStatus']
  /** Filter by environment ID */
  env_id?: string
}

/**
 * Extended parameters for advanced CI search functionality
 */
interface CIAdvancedSearchParams extends CISearchParams {
  /** Filter by class name (alternative to class_id) */
  class_name?: string
  /** Search by external system key */
  external_key?: string
}

/**
 * Hook for fetching a paginated list of Configuration Items
 * @param params - Search and filtering parameters
 * @returns Query result with CIs data, loading state, and error handling
 */
export const useCIs = (params: CISearchParams = {}) => {
  return useQuery({
    queryKey: ['cis', params],
    queryFn: () => ciService.getCIs(params),
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000, // 30 seconds
  })
}

/**
 * Hook for advanced CI search with extended filtering capabilities
 * @param params - Advanced search parameters including class name and external key
 * @returns Query result that only executes when search criteria are provided
 */
export const useSearchCIs = (params: CIAdvancedSearchParams = {}) => {
  return useQuery({
    queryKey: ['cis', 'search', params],
    queryFn: () => ciService.searchCIs(params),
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000,
    enabled: Boolean(params.search || params.class_name || params.external_key),
  })
}

/**
 * Hook for fetching a single Configuration Item by ID
 * @param id - The CI identifier
 * @returns Query result with CI details or undefined if ID is not provided
 */
export const useCI = (id: string) => {
  return useQuery({
    queryKey: ['ci', id],
    queryFn: () => ciService.getCIById(id),
    enabled: Boolean(id),
  })
}

/**
 * Hook for fetching available CI classes for dropdowns and filters
 * @returns Query result with CI classes list, cached for 5 minutes
 */
export const useCIClasses = () => {
  return useQuery({
    queryKey: ['ci-classes'],
    queryFn: () => ciService.getClasses(),
    staleTime: 5 * 60 * 1000, // 5 minutes - classes don't change often
  })
}

/**
 * Hook for fetching available environments for CI filtering
 * @returns Query result with environments list, cached for 5 minutes
 */
export const useCIEnvironments = () => {
  return useQuery({
    queryKey: ['ci-environments'],
    queryFn: () => ciService.getEnvironments(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

/**
 * Hook for creating a new Configuration Item
 * @returns Mutation function with automatic cache invalidation on success
 */
export const useCreateCI = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ciService.createCI,
    onSuccess: () => {
      // Invalidate CI lists to refresh data
      queryClient.invalidateQueries({ queryKey: ['cis'] })
    },
  })
}

/**
 * Hook for updating an existing Configuration Item
 * @returns Mutation function that updates cache and invalidates related queries on success
 */
export const useUpdateCI = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: components['schemas']['CIUpdateRequest'] }) =>
      ciService.updateCI(id, data),
    onSuccess: (data, variables) => {
      // Update the specific CI in cache
      queryClient.setQueryData(['ci', variables.id], data)
      // Invalidate CI lists to refresh data
      queryClient.invalidateQueries({ queryKey: ['cis'] })
    },
  })
}

/**
 * Hook for deleting a Configuration Item
 * @returns Mutation function that removes CI from cache and refreshes lists on success
 */
export const useDeleteCI = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ciService.deleteCI,
    onSuccess: (_, id) => {
      // Remove the CI from cache
      queryClient.removeQueries({ queryKey: ['ci', id] })
      // Invalidate CI lists to refresh data
      queryClient.invalidateQueries({ queryKey: ['cis'] })
    },
  })
}

/**
 * Hook for fetching CI modification history with pagination
 * @param id - The CI identifier
 * @param params - Pagination parameters
 * @returns Query result with CI history entries or disabled if no ID provided
 */
export const useCIHistory = (id: string, params: { page?: number; limit?: number } = {}) => {
  return useQuery({
    queryKey: ['ci', id, 'history', params],
    queryFn: () => ciService.getCIHistory(id, params),
    enabled: Boolean(id),
    placeholderData: (previousData) => previousData,
  })
}

/**
 * Hook for fetching CI relationships and dependencies
 * @param id - The CI identifier
 * @returns Query result with CI relations or disabled if no ID provided
 */
export const useCIRelations = (id: string) => {
  return useQuery({
    queryKey: ['ci', id, 'relations'],
    queryFn: () => ciService.getCIRelations(id),
    enabled: Boolean(id),
  })
}

/**
 * Hook for fetching CI count by class ID
 * @param classId - CI Class ID
 * @returns Query result with CI count for the specified class
 */
export const useCICountByClass = (classId: string) => {
  return useQuery({
    queryKey: ['ci-count', 'class', classId],
    queryFn: () => ciService.getCICountByClass(classId),
    enabled: Boolean(classId),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}
