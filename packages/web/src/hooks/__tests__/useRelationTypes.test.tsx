import { renderHook, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { message } from 'antd'
import {
  useRelationTypes,
  useRelationType,
  useCreateRelationType,
  useUpdateRelationType,
  useDeleteRelationType,
} from '../useRelationTypes'
import { relationTypeService } from '@/services/relationType.service'

vi.mock('@/services/relationType.service', () => ({
  relationTypeService: {
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    checkUsage: vi.fn(),
  },
}))

vi.mock('antd', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('useRelationTypes hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('useRelationTypes', () => {
    it('should fetch all relation types', async () => {
      const mockRelationTypes = [
        {
          rel_type_id: '1',
          name: 'depends_on',
          is_directional: true,
          cardinality: '1:N' as const,
        },
        {
          rel_type_id: '2',
          name: 'hosted_on',
          is_directional: true,
          cardinality: '1:1' as const,
        },
      ]

      vi.mocked(relationTypeService.getAll).mockResolvedValue(mockRelationTypes)

      const { result } = renderHook(() => useRelationTypes(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual(mockRelationTypes)
      expect(relationTypeService.getAll).toHaveBeenCalledTimes(1)
    })
  })

  describe('useRelationType', () => {
    it('should fetch a single relation type by id', async () => {
      const mockRelationType = {
        rel_type_id: '1',
        name: 'depends_on',
        is_directional: true,
        cardinality: '1:N' as const,
        description: 'Dependency relationship',
      }

      vi.mocked(relationTypeService.getById).mockResolvedValue(mockRelationType)

      const { result } = renderHook(() => useRelationType('1'), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual(mockRelationType)
      expect(relationTypeService.getById).toHaveBeenCalledWith('1')
    })

    it('should not fetch when id is undefined', () => {
      const { result } = renderHook(() => useRelationType(undefined), {
        wrapper: createWrapper(),
      })

      expect(result.current.isSuccess).toBe(false)
      expect(relationTypeService.getById).not.toHaveBeenCalled()
    })
  })

  describe('useCreateRelationType', () => {
    it('should create a new relation type', async () => {
      const newRelationType = {
        name: 'connected_to',
        is_directional: false,
        cardinality: 'N:M' as const,
      }

      const createdRelationType = {
        rel_type_id: '3',
        ...newRelationType,
      }

      vi.mocked(relationTypeService.create).mockResolvedValue(createdRelationType)

      const { result } = renderHook(() => useCreateRelationType(), {
        wrapper: createWrapper(),
      })

      await result.current.mutateAsync(newRelationType)

      await waitFor(() => {
        expect(message.success).toHaveBeenCalledWith('Type de relation créé avec succès')
      })

      expect(relationTypeService.create).toHaveBeenCalledWith(newRelationType)
    })

    it('should handle creation errors', async () => {
      const error = {
        response: {
          data: {
            message: 'Nom déjà utilisé',
          },
        },
      }

      vi.mocked(relationTypeService.create).mockRejectedValue(error)

      const { result } = renderHook(() => useCreateRelationType(), {
        wrapper: createWrapper(),
      })

      await expect(
        result.current.mutateAsync({ name: 'test', is_directional: true })
      ).rejects.toThrow()

      await waitFor(() => {
        expect(message.error).toHaveBeenCalledWith('Nom déjà utilisé')
      })
    })
  })

  describe('useUpdateRelationType', () => {
    it('should update an existing relation type', async () => {
      const updateData = {
        description: 'Updated description',
      }

      const updatedRelationType = {
        rel_type_id: '1',
        name: 'depends_on',
        is_directional: true,
        cardinality: '1:N' as const,
        description: 'Updated description',
      }

      vi.mocked(relationTypeService.update).mockResolvedValue(updatedRelationType)

      const { result } = renderHook(() => useUpdateRelationType(), {
        wrapper: createWrapper(),
      })

      await result.current.mutateAsync({ id: '1', data: updateData })

      await waitFor(() => {
        expect(message.success).toHaveBeenCalledWith('Type de relation mis à jour avec succès')
      })

      expect(relationTypeService.update).toHaveBeenCalledWith('1', updateData)
    })
  })

  describe('useDeleteRelationType', () => {
    it('should delete a relation type', async () => {
      vi.mocked(relationTypeService.delete).mockResolvedValue(undefined)

      const { result } = renderHook(() => useDeleteRelationType(), {
        wrapper: createWrapper(),
      })

      await result.current.mutateAsync('1')

      await waitFor(() => {
        expect(message.success).toHaveBeenCalledWith('Type de relation supprimé avec succès')
      })

      expect(relationTypeService.delete).toHaveBeenCalledWith('1')
    })

    it('should handle deletion errors', async () => {
      const error = {
        response: {
          data: {
            message: 'Type de relation utilisé par des relations actives',
          },
        },
      }

      vi.mocked(relationTypeService.delete).mockRejectedValue(error)

      const { result } = renderHook(() => useDeleteRelationType(), {
        wrapper: createWrapper(),
      })

      await expect(result.current.mutateAsync('1')).rejects.toThrow()

      await waitFor(() => {
        expect(message.error).toHaveBeenCalledWith(
          'Type de relation utilisé par des relations actives'
        )
      })
    })
  })
})
