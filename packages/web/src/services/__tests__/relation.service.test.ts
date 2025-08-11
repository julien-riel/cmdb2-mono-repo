import { describe, it, expect, vi, beforeEach } from 'vitest'
import { relationService } from '../relation.service'
import { api } from '../api'

// Mock the api module
vi.mock('../api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

const mockApi = api as any

describe('relationService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getRelations', () => {
    it('should fetch relations with default parameters', async () => {
      const mockResponse = {
        data: {
          data: [
            {
              rel_id: '1',
              rel_type_id: '1',
              src_ci_id: '1',
              dst_ci_id: '2',
              status: 'active',
              created_at: '2023-01-01T00:00:00Z',
              updated_at: '2023-01-01T00:00:00Z',
            },
          ],
          meta: { total: 1, page: 1, limit: 20 },
        },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      const result = await relationService.getRelations()

      expect(mockApi.get).toHaveBeenCalledWith('/relations', {
        params: {},
      })
      expect(result).toEqual({
        data: mockResponse.data.data,
        meta: mockResponse.data.meta,
      })
    })

    it('should filter out empty parameters', async () => {
      const mockResponse = {
        data: { data: [], meta: { total: 0, page: 1, limit: 20 } },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      await relationService.getRelations({
        page: 1,
        limit: 10,
        rel_type_id: '',
        src_ci_id: undefined,
        status: 'active',
      })

      expect(mockApi.get).toHaveBeenCalledWith('/relations', {
        params: { page: 1, limit: 10, status: 'active' },
      })
    })
  })

  describe('getRelationById', () => {
    it('should fetch a specific relation', async () => {
      const mockRelation = {
        rel_id: '1',
        rel_type_id: '1',
        src_ci_id: '1',
        dst_ci_id: '2',
        status: 'active',
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z',
      }

      const mockResponse = {
        data: { data: mockRelation },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      const result = await relationService.getRelationById('1')

      expect(mockApi.get).toHaveBeenCalledWith('/relations/1')
      expect(result).toEqual(mockRelation)
    })
  })

  describe('createRelation', () => {
    it('should create a new relation', async () => {
      const newRelation = {
        rel_type_id: '1',
        src_ci_id: '1',
        dst_ci_id: '2',
        status: 'active',
      }

      const mockCreatedRelation = {
        ...newRelation,
        rel_id: '1',
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T00:00:00Z',
      }

      const mockResponse = {
        data: { data: mockCreatedRelation },
      }

      mockApi.post.mockResolvedValue(mockResponse)

      const result = await relationService.createRelation(newRelation)

      expect(mockApi.post).toHaveBeenCalledWith('/relations', newRelation)
      expect(result).toEqual(mockCreatedRelation)
    })
  })

  describe('updateRelation', () => {
    it('should update an existing relation', async () => {
      const updateData = { status: 'inactive' }
      const mockUpdatedRelation = {
        rel_id: '1',
        rel_type_id: '1',
        src_ci_id: '1',
        dst_ci_id: '2',
        status: 'inactive',
        created_at: '2023-01-01T00:00:00Z',
        updated_at: '2023-01-01T01:00:00Z',
      }

      const mockResponse = {
        data: { data: mockUpdatedRelation },
      }

      mockApi.put.mockResolvedValue(mockResponse)

      const result = await relationService.updateRelation('1', updateData)

      expect(mockApi.put).toHaveBeenCalledWith('/relations/1', updateData)
      expect(result).toEqual(mockUpdatedRelation)
    })
  })

  describe('deleteRelation', () => {
    it('should delete a relation', async () => {
      mockApi.delete.mockResolvedValue({})

      await relationService.deleteRelation('1')

      expect(mockApi.delete).toHaveBeenCalledWith('/relations/1')
    })
  })

  describe('getTransitiveRelations', () => {
    it('should fetch transitive relations with parameters', async () => {
      const mockTransitiveData = {
        ci_id: '1',
        ci_name: 'Test CI',
        class_name: 'Server',
        outgoing_relations: [],
        incoming_relations: [],
      }

      const mockResponse = {
        data: { data: mockTransitiveData },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      const result = await relationService.getTransitiveRelations('1', {
        depth: 3,
        rel_type_id: '2',
      })

      expect(mockApi.get).toHaveBeenCalledWith('/ci/1/relations/transitive', {
        params: { depth: 3, rel_type_id: '2' },
      })
      expect(result).toEqual(mockTransitiveData)
    })
  })

  describe('getRelationTypes', () => {
    it('should fetch all relation types', async () => {
      const mockRelationTypes = [
        {
          rel_type_id: '1',
          name: 'depends_on',
          src_class_id: null,
          dst_class_id: null,
          cardinality: '1:N' as const,
          is_directional: true,
          description: 'Dependency relation',
        },
      ]

      const mockResponse = {
        data: { data: mockRelationTypes },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      const result = await relationService.getRelationTypes()

      expect(mockApi.get).toHaveBeenCalledWith('/relation-types')
      expect(result).toEqual(mockRelationTypes)
    })
  })

  describe('createRelationType', () => {
    it('should create a new relation type', async () => {
      const newRelationType = {
        name: 'connects_to',
        src_class_id: null,
        dst_class_id: null,
        cardinality: 'N:M' as const,
        is_directional: false,
        description: 'Connection relation',
      }

      const mockCreatedType = {
        ...newRelationType,
        rel_type_id: '2',
      }

      const mockResponse = {
        data: { data: mockCreatedType },
      }

      mockApi.post.mockResolvedValue(mockResponse)

      const result = await relationService.createRelationType(newRelationType)

      expect(mockApi.post).toHaveBeenCalledWith('/relation-types', newRelationType)
      expect(result).toEqual(mockCreatedType)
    })
  })

  describe('getRelationHistory', () => {
    it('should fetch relation history with pagination', async () => {
      const mockHistory = [
        {
          history_id: '1',
          rel_id: '1',
          operation: 'CREATE',
          changed_at: '2023-01-01T00:00:00Z',
          changed_by: 'user@example.com',
          old_values: null,
          new_values: { status: 'active' },
        },
      ]

      const mockResponse = {
        data: {
          data: mockHistory,
          meta: { total: 1, page: 1, limit: 20 },
        },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      const result = await relationService.getRelationHistory('1', {
        page: 1,
        limit: 10,
      })

      expect(mockApi.get).toHaveBeenCalledWith('/relations/1/history', {
        params: { page: 1, limit: 10 },
      })
      expect(result).toEqual({
        data: mockHistory,
        meta: mockResponse.data.meta,
      })
    })
  })
})
