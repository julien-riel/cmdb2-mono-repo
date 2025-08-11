import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  useCIs,
  useCI,
  useCIClasses,
  useCIEnvironments,
  useCreateCI,
  useUpdateCI,
  useDeleteCI,
  useCIHistory,
  useCIRelations,
} from '../useCIs'
import { ciService } from '@/services/ci.service'

vi.mock('@/services/ci.service', () => ({
  ciService: {
    getCIs: vi.fn(),
    getCIById: vi.fn(),
    getClasses: vi.fn(),
    getEnvironments: vi.fn(),
    createCI: vi.fn(),
    updateCI: vi.fn(),
    deleteCI: vi.fn(),
    getCIHistory: vi.fn(),
    getCIRelations: vi.fn(),
  },
}))

const mockCiService = ciService as any

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  })

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('useCIs hook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('useCIs', () => {
    it('should fetch CIs list successfully', async () => {
      const mockCIList = {
        data: [
          {
            ci_id: '1',
            name: 'Test CI 1',
            class_id: 'class1',
            class_name: 'TestClass',
            status: 'in_production' as const,
            environment: 'production',
            external_key: 'test-ci-1',
            org_id: 1,
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z',
            attributes: [],
          },
        ],
        meta: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        },
      }

      mockCiService.getCIs.mockResolvedValue(mockCIList)

      const { result } = renderHook(() => useCIs({ page: 1, limit: 20 }), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      expect(result.current.data).toEqual(mockCIList)
      expect(result.current.error).toBeNull()
      expect(mockCiService.getCIs).toHaveBeenCalledWith({ page: 1, limit: 20 })
    })

    it('should handle search parameters', async () => {
      const searchParams = {
        page: 1,
        limit: 10,
        search: 'test',
        class_id: 'class1',
        status: 'in_production' as const,
        env_id: 'env1',
      }

      mockCiService.getCIs.mockResolvedValue({
        data: [],
        meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
      })

      renderHook(() => useCIs(searchParams), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(mockCiService.getCIs).toHaveBeenCalledWith(searchParams)
      })
    })
  })

  describe('useCI', () => {
    it('should fetch single CI successfully', async () => {
      const mockCI = {
        ci_id: '1',
        name: 'Test CI',
        class_id: 'class1',
        class_name: 'TestClass',
        status: 'in_production' as const,
        environment: 'production',
        external_key: 'test-ci',
        org_id: 1,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        attributes: [
          {
            attr_id: 'attr1',
            name: 'hostname',
            value: 'test-host',
            data_type: 'string',
            is_multi: false,
          },
        ],
      }

      mockCiService.getCIById.mockResolvedValue(mockCI)

      const { result } = renderHook(() => useCI('1'), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      expect(result.current.data).toEqual(mockCI)
      expect(mockCiService.getCIById).toHaveBeenCalledWith('1')
    })

    it('should not fetch when id is empty', () => {
      renderHook(() => useCI(''), {
        wrapper: createWrapper(),
      })

      expect(mockCiService.getCIById).not.toHaveBeenCalled()
    })
  })

  describe('useCIClasses', () => {
    it('should fetch CI classes successfully', async () => {
      const mockClasses = [
        {
          class_id: 'class1',
          name: 'VirtualMachine',
          description: 'Virtual machine class',
          is_abstract: false,
          parent_class_id: null,
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
        },
      ]

      mockCiService.getClasses.mockResolvedValue(mockClasses)

      const { result } = renderHook(() => useCIClasses(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      expect(result.current.data).toEqual(mockClasses)
      expect(mockCiService.getClasses).toHaveBeenCalled()
    })
  })

  describe('useCIEnvironments', () => {
    it('should fetch CI environments successfully', async () => {
      const mockEnvironments = [
        {
          env_id: 'env1',
          name: 'production',
          description: 'Production environment',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
        },
      ]

      mockCiService.getEnvironments.mockResolvedValue(mockEnvironments)

      const { result } = renderHook(() => useCIEnvironments(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      expect(result.current.data).toEqual(mockEnvironments)
      expect(mockCiService.getEnvironments).toHaveBeenCalled()
    })
  })

  describe('useCreateCI', () => {
    it('should create CI successfully', async () => {
      const mockNewCI = {
        ci_id: '2',
        name: 'New CI',
        class_id: 'class1',
        class_name: 'TestClass',
        status: 'identified' as const,
        environment: null,
        external_key: null,
        org_id: null,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        attributes: [],
      }

      const createData = {
        class_id: 'class1',
        name: 'New CI',
        external_key: null,
        status: 'identified' as const,
        env_id: null,
        org_id: null,
        attributes: null,
      }

      mockCiService.createCI.mockResolvedValue(mockNewCI)

      const { result } = renderHook(() => useCreateCI(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isIdle).toBe(true)
      })

      result.current.mutate(createData)

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(mockCiService.createCI).toHaveBeenCalledWith(createData)
      expect(result.current.data).toEqual(mockNewCI)
    })
  })

  describe('useUpdateCI', () => {
    it('should update CI successfully', async () => {
      const mockUpdatedCI = {
        ci_id: '1',
        name: 'Updated CI',
        class_id: 'class1',
        class_name: 'TestClass',
        status: 'in_production' as const,
        environment: 'production',
        external_key: 'updated-ci',
        org_id: 1,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T01:00:00Z',
        attributes: [],
      }

      const updateData = {
        name: 'Updated CI',
        external_key: 'updated-ci',
        status: 'in_production' as const,
        env_id: 'env1',
        org_id: 1,
        attributes: null,
      }

      mockCiService.updateCI.mockResolvedValue(mockUpdatedCI)

      const { result } = renderHook(() => useUpdateCI(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isIdle).toBe(true)
      })

      result.current.mutate({ id: '1', data: updateData })

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(mockCiService.updateCI).toHaveBeenCalledWith('1', updateData)
      expect(result.current.data).toEqual(mockUpdatedCI)
    })
  })

  describe('useDeleteCI', () => {
    it('should delete CI successfully', async () => {
      mockCiService.deleteCI.mockResolvedValue(undefined)

      const { result } = renderHook(() => useDeleteCI(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isIdle).toBe(true)
      })

      result.current.mutate('1')

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(mockCiService.deleteCI).toHaveBeenCalledWith('1')
    })
  })

  describe('useCIHistory', () => {
    it('should fetch CI history successfully', async () => {
      const mockHistory = {
        data: [
          {
            history_id: 'hist1',
            ci_id: '1',
            operation: 'UPDATE',
            changed_at: '2024-01-01T01:00:00Z',
            changed_by: 'user1',
            old_values: { name: 'Old Name' },
            new_values: { name: 'New Name' },
          },
        ],
        meta: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        },
      }

      mockCiService.getCIHistory.mockResolvedValue(mockHistory)

      const { result } = renderHook(() => useCIHistory('1', { page: 1, limit: 20 }), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      expect(result.current.data).toEqual(mockHistory)
      expect(mockCiService.getCIHistory).toHaveBeenCalledWith('1', { page: 1, limit: 20 })
    })
  })

  describe('useCIRelations', () => {
    it('should fetch CI relations successfully', async () => {
      const mockRelations = {
        outgoing_relations: [
          {
            rel_id: 'rel1',
            src_ci_id: '1',
            dst_ci_id: '2',
            dst_ci_name: 'Target CI',
            rel_type_id: 'type1',
            rel_type_name: 'depends_on',
            created_at: '2024-01-01T00:00:00Z',
          },
        ],
        incoming_relations: [],
      }

      mockCiService.getCIRelations.mockResolvedValue(mockRelations)

      const { result } = renderHook(() => useCIRelations('1'), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })

      expect(result.current.data).toEqual(mockRelations)
      expect(mockCiService.getCIRelations).toHaveBeenCalledWith('1')
    })
  })
})
