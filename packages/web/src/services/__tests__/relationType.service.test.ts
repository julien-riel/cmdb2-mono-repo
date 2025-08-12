import { describe, it, expect, vi, beforeEach } from 'vitest'
import { relationTypeService } from '../relationType.service'
import { api } from '../api'

// Mock the API module
vi.mock('../api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

const mockApi = api as unknown as {
  get: ReturnType<typeof vi.fn>
  post: ReturnType<typeof vi.fn>
  put: ReturnType<typeof vi.fn>
  delete: ReturnType<typeof vi.fn>
}

describe('relationTypeService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getAll', () => {
    it('should fetch all relation types successfully', async () => {
      const mockRelationTypes = [
        {
          rel_type_id: '1',
          name: 'contains',
          description: 'Contains relationship',
          forward_label: 'contains',
          backward_label: 'contained by',
          cardinality: '1:n' as const,
        },
        {
          rel_type_id: '2',
          name: 'depends_on',
          description: 'Dependency relationship',
          forward_label: 'depends on',
          backward_label: 'is required by',
          cardinality: 'n:n' as const,
        },
      ]

      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockRelationTypes,
        },
      })

      const result = await relationTypeService.getAll()

      expect(mockApi.get).toHaveBeenCalledWith('/relation-types')
      expect(result).toEqual(mockRelationTypes)
    })

    it('should return empty array when no data', async () => {
      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: undefined,
        },
      })

      const result = await relationTypeService.getAll()

      expect(result).toEqual([])
    })

    it('should handle API error', async () => {
      const error = new Error('Network error')
      mockApi.get.mockRejectedValueOnce(error)

      await expect(relationTypeService.getAll()).rejects.toThrow('Network error')
    })
  })

  describe('getById', () => {
    it('should fetch a specific relation type successfully', async () => {
      const mockRelationType = {
        rel_type_id: '1',
        name: 'contains',
        description: 'Contains relationship',
        forward_label: 'contains',
        backward_label: 'contained by',
        cardinality: '1:n' as const,
      }

      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockRelationType,
        },
      })

      const result = await relationTypeService.getById('1')

      expect(mockApi.get).toHaveBeenCalledWith('/relation-types/1')
      expect(result).toEqual(mockRelationType)
    })

    it('should throw error when relation type not found', async () => {
      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: undefined,
        },
      })

      await expect(relationTypeService.getById('invalid')).rejects.toThrow(
        'Type de relation non trouvé'
      )
    })

    it('should handle API error', async () => {
      const error = new Error('Not found')
      mockApi.get.mockRejectedValueOnce(error)

      await expect(relationTypeService.getById('1')).rejects.toThrow('Not found')
    })
  })

  describe('create', () => {
    it('should create a new relation type successfully', async () => {
      const createData = {
        name: 'runs_on',
        description: 'Runs on relationship',
        forward_label: 'runs on',
        backward_label: 'hosts',
        cardinality: '1:N' as const,
        is_directional: true,
      }

      const mockCreatedRelationType = {
        rel_type_id: '3',
        ...createData,
      }

      mockApi.post.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockCreatedRelationType,
        },
      })

      const result = await relationTypeService.create(createData)

      expect(mockApi.post).toHaveBeenCalledWith('/relation-types', createData)
      expect(result).toEqual(mockCreatedRelationType)
    })

    it('should throw error when creation fails', async () => {
      const createData = {
        name: 'invalid',
        description: '',
        forward_label: '',
        backward_label: '',
        cardinality: '1:1' as const,
        is_directional: true,
      }

      mockApi.post.mockResolvedValueOnce({
        data: {
          success: false,
          data: undefined,
        },
      })

      await expect(relationTypeService.create(createData)).rejects.toThrow(
        'Erreur lors de la création du type de relation'
      )
    })

    it('should handle API error during creation', async () => {
      const createData = {
        name: 'test',
        description: 'test',
        forward_label: 'test',
        backward_label: 'test',
        cardinality: '1:1' as const,
        is_directional: true,
      }

      const error = new Error('Validation failed')
      mockApi.post.mockRejectedValueOnce(error)

      await expect(relationTypeService.create(createData)).rejects.toThrow('Validation failed')
    })
  })

  describe('update', () => {
    it('should update a relation type successfully', async () => {
      const updateData = {
        name: 'updated_contains',
        description: 'Updated contains relationship',
        forward_label: 'contains',
        backward_label: 'is contained in',
      }

      const mockUpdatedRelationType = {
        rel_type_id: '1',
        ...updateData,
        cardinality: '1:n' as const,
      }

      mockApi.put.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockUpdatedRelationType,
        },
      })

      const result = await relationTypeService.update('1', updateData)

      expect(mockApi.put).toHaveBeenCalledWith('/relation-types/1', updateData)
      expect(result).toEqual(mockUpdatedRelationType)
    })

    it('should throw error when update fails', async () => {
      const updateData = {
        name: 'invalid_update',
      }

      mockApi.put.mockResolvedValueOnce({
        data: {
          success: false,
          data: undefined,
        },
      })

      await expect(relationTypeService.update('1', updateData)).rejects.toThrow(
        'Erreur lors de la mise à jour du type de relation'
      )
    })

    it('should handle API error during update', async () => {
      const updateData = {
        name: 'test_update',
      }

      const error = new Error('Update failed')
      mockApi.put.mockRejectedValueOnce(error)

      await expect(relationTypeService.update('1', updateData)).rejects.toThrow('Update failed')
    })
  })

  describe('delete', () => {
    it('should delete a relation type successfully', async () => {
      mockApi.delete.mockResolvedValueOnce({ data: { success: true } })

      await relationTypeService.delete('1')

      expect(mockApi.delete).toHaveBeenCalledWith('/relation-types/1')
    })

    it('should handle deletion error', async () => {
      const error = new Error('Cannot delete: relation type is in use')
      mockApi.delete.mockRejectedValueOnce(error)

      await expect(relationTypeService.delete('1')).rejects.toThrow(
        'Cannot delete: relation type is in use'
      )
    })
  })

  describe('checkUsage', () => {
    it('should check relation type usage successfully', async () => {
      const mockUsageData = {
        count: 5,
        relations: [
          {
            rel_id: '1',
            rel_type_id: '1',
            src_ci_id: 'ci1',
            dst_ci_id: 'ci2',
            status: 'active' as const,
            confidence: 1.0,
            created_at: '2023-01-01T00:00:00Z',
            updated_at: '2023-01-01T00:00:00Z',
          },
          {
            rel_id: '2',
            rel_type_id: '1',
            src_ci_id: 'ci3',
            dst_ci_id: 'ci4',
            status: 'active' as const,
            confidence: 0.9,
            created_at: '2023-01-02T00:00:00Z',
            updated_at: '2023-01-02T00:00:00Z',
          },
        ],
      }

      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockUsageData,
        },
      })

      const result = await relationTypeService.checkUsage('1')

      expect(mockApi.get).toHaveBeenCalledWith('/relations?rel_type_id=1')
      expect(result).toEqual(mockUsageData)
    })

    it('should return empty usage when no data', async () => {
      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: undefined,
        },
      })

      const result = await relationTypeService.checkUsage('1')

      expect(result).toEqual({ count: 0, relations: [] })
    })

    it('should handle usage check error', async () => {
      const error = new Error('Failed to check usage')
      mockApi.get.mockRejectedValueOnce(error)

      await expect(relationTypeService.checkUsage('1')).rejects.toThrow('Failed to check usage')
    })
  })
})
