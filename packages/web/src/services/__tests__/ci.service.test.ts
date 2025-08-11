import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ciService } from '../ci.service'
import { api } from '../api'
import type { components } from '@/types/api'

vi.mock('../api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

const mockApi = api as any

type CIStatus = components['schemas']['CIStatus']
type ConfigurationItem = components['schemas']['ConfigurationItem']
type CICreateRequest = components['schemas']['CICreateRequest']
type CIUpdateRequest = components['schemas']['CIUpdateRequest']

describe('ciService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getCIs', () => {
    it('should fetch CIs with default parameters', async () => {
      const mockResponse = {
        data: {
          data: [
            {
              ci_id: '1',
              name: 'Test CI',
              class_id: 'class1',
              class_name: 'TestClass',
              status: 'in_production' as CIStatus,
              environment: 'production',
              external_key: 'test',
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
        },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      const result = await ciService.getCIs()

      expect(mockApi.get).toHaveBeenCalledWith('/ci', { params: {} })
      expect(result).toEqual({
        data: mockResponse.data.data,
        meta: mockResponse.data.meta,
      })
    })

    it('should fetch CIs with search parameters', async () => {
      const params = {
        page: 2,
        limit: 10,
        search: 'test',
        class_id: 'class1',
        status: 'in_production' as CIStatus,
        env_id: 'env1',
      }

      const mockResponse = {
        data: {
          data: [],
          meta: {
            page: 2,
            limit: 10,
            total: 0,
            totalPages: 0,
          },
        },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      const result = await ciService.getCIs(params)

      expect(mockApi.get).toHaveBeenCalledWith('/ci', { params })
      expect(result).toEqual({
        data: mockResponse.data.data,
        meta: mockResponse.data.meta,
      })
    })

    it('should filter out empty parameters', async () => {
      const params = {
        page: 1,
        search: '',
        class_id: undefined,
        status: 'in_production' as CIStatus,
        env_id: undefined,
      }

      mockApi.get.mockResolvedValue({ data: { data: [], meta: {} } })

      await ciService.getCIs(params)

      expect(mockApi.get).toHaveBeenCalledWith('/ci', {
        params: { page: 1, status: 'in_production' },
      })
    })
  })

  describe('searchCIs', () => {
    it('should search CIs with advanced parameters', async () => {
      const params = {
        search: 'test',
        class_name: 'VirtualMachine',
        external_key: 'vm-test',
      }

      const mockResponse = {
        data: {
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
        },
      }

      mockApi.get.mockResolvedValue(mockResponse)

      const result = await ciService.searchCIs(params)

      expect(mockApi.get).toHaveBeenCalledWith('/ci/search', { params })
      expect(result).toEqual({
        data: mockResponse.data.data,
        meta: mockResponse.data.meta,
      })
    })
  })

  describe('getCIById', () => {
    it('should fetch a single CI by ID', async () => {
      const mockCI: ConfigurationItem = {
        ci_id: '1',
        name: 'Test CI',
        class_id: 'class1',
        class_name: 'TestClass',
        status: 'in_production',
        environment: 'production',
        external_key: 'test',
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

      mockApi.get.mockResolvedValue({
        data: { data: mockCI },
      })

      const result = await ciService.getCIById('1')

      expect(mockApi.get).toHaveBeenCalledWith('/ci/1')
      expect(result).toEqual(mockCI)
    })
  })

  describe('createCI', () => {
    it('should create a new CI', async () => {
      const createData: CICreateRequest = {
        class_id: 'class1',
        name: 'New CI',
        external_key: 'new-ci',
        status: 'identified',
        env_id: 'env1',
        org_id: 1,
        attributes: null,
      }

      const mockCreatedCI: ConfigurationItem = {
        ci_id: '2',
        name: 'New CI',
        class_id: 'class1',
        class_name: 'TestClass',
        status: 'identified',
        environment: 'development',
        external_key: 'new-ci',
        org_id: 1,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        attributes: [],
      }

      mockApi.post.mockResolvedValue({
        data: { data: mockCreatedCI },
      })

      const result = await ciService.createCI(createData)

      expect(mockApi.post).toHaveBeenCalledWith('/ci', createData)
      expect(result).toEqual(mockCreatedCI)
    })
  })

  describe('updateCI', () => {
    it('should update an existing CI', async () => {
      const updateData: CIUpdateRequest = {
        name: 'Updated CI',
        external_key: 'updated-ci',
        status: 'in_production',
        env_id: 'env1',
        org_id: 2,
        attributes: null,
      }

      const mockUpdatedCI: ConfigurationItem = {
        ci_id: '1',
        name: 'Updated CI',
        class_id: 'class1',
        class_name: 'TestClass',
        status: 'in_production',
        environment: 'production',
        external_key: 'updated-ci',
        org_id: 2,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T01:00:00Z',
        attributes: [],
      }

      mockApi.put.mockResolvedValue({
        data: { data: mockUpdatedCI },
      })

      const result = await ciService.updateCI('1', updateData)

      expect(mockApi.put).toHaveBeenCalledWith('/ci/1', updateData)
      expect(result).toEqual(mockUpdatedCI)
    })
  })

  describe('deleteCI', () => {
    it('should delete a CI', async () => {
      mockApi.delete.mockResolvedValue({})

      await ciService.deleteCI('1')

      expect(mockApi.delete).toHaveBeenCalledWith('/ci/1')
    })
  })

  describe('getClasses', () => {
    it('should fetch CI classes', async () => {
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

      mockApi.get.mockResolvedValue({
        data: { data: mockClasses },
      })

      const result = await ciService.getClasses()

      expect(mockApi.get).toHaveBeenCalledWith('/classes')
      expect(result).toEqual(mockClasses)
    })

    it('should handle empty classes response', async () => {
      mockApi.get.mockResolvedValue({
        data: { data: null },
      })

      const result = await ciService.getClasses()

      expect(result).toEqual([])
    })
  })

  describe('getEnvironments', () => {
    it('should fetch CI environments', async () => {
      const mockEnvironments = [
        {
          env_id: 'env1',
          name: 'production',
          description: 'Production environment',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
        },
      ]

      mockApi.get.mockResolvedValue({
        data: { data: mockEnvironments },
      })

      const result = await ciService.getEnvironments()

      expect(mockApi.get).toHaveBeenCalledWith('/environments')
      expect(result).toEqual(mockEnvironments)
    })

    it('should handle empty environments response', async () => {
      mockApi.get.mockResolvedValue({
        data: { data: null },
      })

      const result = await ciService.getEnvironments()

      expect(result).toEqual([])
    })
  })

  describe('getCIHistory', () => {
    it('should fetch CI history', async () => {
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

      mockApi.get.mockResolvedValue({
        data: mockHistory,
      })

      const result = await ciService.getCIHistory('1', { page: 1, limit: 20 })

      expect(mockApi.get).toHaveBeenCalledWith('/ci/1/history', {
        params: { page: 1, limit: 20 },
      })
      expect(result).toEqual(mockHistory)
    })

    it('should handle empty history response', async () => {
      mockApi.get.mockResolvedValue({
        data: { data: null, meta: {} },
      })

      const result = await ciService.getCIHistory('1')

      expect(result).toEqual({
        data: [],
        meta: {},
      })
    })
  })

  describe('getCIRelations', () => {
    it('should fetch CI relations', async () => {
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

      mockApi.get.mockResolvedValue({
        data: { data: mockRelations },
      })

      const result = await ciService.getCIRelations('1')

      expect(mockApi.get).toHaveBeenCalledWith('/ci/1/relations')
      expect(result).toEqual(mockRelations)
    })
  })
})
