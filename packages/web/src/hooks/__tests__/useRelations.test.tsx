import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactNode } from 'react'
import { useRelations, useTransitiveRelations, useRelationTypes } from '../useRelations'
import { relationService } from '@/services/relation.service'

// Mock the relation service
vi.mock('@/services/relation.service', () => ({
  relationService: {
    getRelations: vi.fn(),
    getTransitiveRelations: vi.fn(),
    getRelationTypes: vi.fn(),
    createRelation: vi.fn(),
    updateRelation: vi.fn(),
    deleteRelation: vi.fn(),
  },
}))

const mockRelationService = vi.mocked(relationService)

// Create a test wrapper with QueryClient
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('useRelations hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('useRelations', () => {
    it('should fetch relations successfully', async () => {
      const mockRelationsData = {
        data: [
          {
            rel_id: '1',
            rel_type_id: '1',
            src_ci_id: '1',
            dst_ci_id: '2',
            status: 'active',
            rel_type_name: 'depends_on',
            src_ci_name: 'Server A',
            dst_ci_name: 'Database B',
            created_at: '2023-01-01T00:00:00Z',
            updated_at: '2023-01-01T00:00:00Z',
          },
        ],
        meta: { total: 1, page: 1, limit: 20 },
      }

      mockRelationService.getRelations.mockResolvedValue(mockRelationsData)

      const wrapper = createWrapper()
      const { result } = renderHook(() => useRelations({ page: 1, limit: 20 }), { wrapper })

      expect(result.current.isLoading).toBe(true)

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual(mockRelationsData)
      expect(mockRelationService.getRelations).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
      })
    })

    it('should handle relation fetch with filters', async () => {
      const mockRelationsData = {
        data: [],
        meta: { total: 0, page: 1, limit: 20 },
      }

      mockRelationService.getRelations.mockResolvedValue(mockRelationsData)

      const wrapper = createWrapper()
      const { result } = renderHook(
        () =>
          useRelations({
            page: 1,
            limit: 20,
            rel_type_id: '1',
            src_ci_id: '1',
            status: 'active',
          }),
        { wrapper }
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(mockRelationService.getRelations).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        rel_type_id: '1',
        src_ci_id: '1',
        status: 'active',
      })
    })
  })

  describe('useTransitiveRelations', () => {
    it('should fetch transitive relations for a CI', async () => {
      const mockTransitiveData = {
        direct: [
          {
            rel_id: '1',
            rel_type_id: '1',
            src_ci_id: '1',
            dst_ci_id: '2',
            status: 'active',
            rel_type_name: 'depends_on',
            dst_ci_name: 'Database',
            dst_class_name: 'Database',
            created_at: '2023-01-01T00:00:00Z',
            updated_at: '2023-01-01T00:00:00Z',
          },
        ],
        transitive: [],
      }

      mockRelationService.getTransitiveRelations.mockResolvedValue(mockTransitiveData)

      const wrapper = createWrapper()
      const { result } = renderHook(() => useTransitiveRelations('1', { depth: 2 }), { wrapper })

      expect(result.current.isLoading).toBe(true)

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual(mockTransitiveData)
      expect(mockRelationService.getTransitiveRelations).toHaveBeenCalledWith('1', {
        depth: 2,
      })
    })

    it('should not fetch when ciId is empty', () => {
      const wrapper = createWrapper()
      const { result } = renderHook(() => useTransitiveRelations('', { depth: 2 }), { wrapper })

      expect(result.current.isLoading).toBe(false)
      expect(result.current.fetchStatus).toBe('idle')
      expect(mockRelationService.getTransitiveRelations).not.toHaveBeenCalled()
    })
  })

  describe('useRelationTypes', () => {
    it('should fetch relation types successfully', async () => {
      const mockRelationTypes = [
        {
          rel_type_id: '1',
          name: 'depends_on',
          src_class_id: null,
          dst_class_id: null,
          cardinality: '1:N' as const,
          is_directional: true,
          description: 'Dependency relation',
          src_class_name: null,
          dst_class_name: null,
        },
        {
          rel_type_id: '2',
          name: 'connects_to',
          src_class_id: null,
          dst_class_id: null,
          cardinality: 'N:M' as const,
          is_directional: false,
          description: 'Connection relation',
          src_class_name: null,
          dst_class_name: null,
        },
      ]

      mockRelationService.getRelationTypes.mockResolvedValue(mockRelationTypes)

      const wrapper = createWrapper()
      const { result } = renderHook(() => useRelationTypes(), { wrapper })

      expect(result.current.isLoading).toBe(true)

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual(mockRelationTypes)
      expect(mockRelationService.getRelationTypes).toHaveBeenCalledTimes(1)
    })

    it('should use stale time for caching', async () => {
      const mockRelationTypes = [
        {
          rel_type_id: '1',
          name: 'depends_on',
          src_class_id: null,
          dst_class_id: null,
          cardinality: '1:N' as const,
          is_directional: true,
          description: 'Dependency relation',
          src_class_name: null,
          dst_class_name: null,
        },
      ]

      mockRelationService.getRelationTypes.mockResolvedValue(mockRelationTypes)

      const wrapper = createWrapper()

      // First render
      const { result: result1 } = renderHook(() => useRelationTypes(), { wrapper })

      await waitFor(() => {
        expect(result1.current.isSuccess).toBe(true)
      })

      // Second render should use cached data
      const { result: result2 } = renderHook(() => useRelationTypes(), { wrapper })

      expect(result2.current.data).toEqual(mockRelationTypes)
      // Should only be called once due to caching
      expect(mockRelationService.getRelationTypes).toHaveBeenCalledTimes(1)
    })
  })
})
