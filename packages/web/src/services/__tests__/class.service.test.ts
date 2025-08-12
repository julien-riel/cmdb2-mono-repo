import { describe, it, expect, vi, beforeEach } from 'vitest'
import { classService } from '../class.service'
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

describe('classService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getClasses', () => {
    it('should fetch all classes successfully', async () => {
      const mockClasses = [
        {
          class_id: '1',
          name: 'Server',
          description: 'Physical or virtual server',
          is_abstract: false,
          parent_class_id: null,
        },
        {
          class_id: '2',
          name: 'Database',
          description: 'Database instance',
          is_abstract: false,
          parent_class_id: '1',
        },
      ]

      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockClasses,
        },
      })

      const result = await classService.getClasses()

      expect(mockApi.get).toHaveBeenCalledWith('/classes')
      expect(result).toEqual(mockClasses)
    })

    it('should handle API error', async () => {
      const error = new Error('API Error')
      mockApi.get.mockRejectedValueOnce(error)

      await expect(classService.getClasses()).rejects.toThrow('API Error')
    })
  })

  describe('getClassHierarchy', () => {
    it('should fetch class hierarchy successfully', async () => {
      const mockHierarchy = [
        {
          class_id: '1',
          name: 'Hardware',
          description: 'Hardware components',
          is_abstract: true,
          parent_class_id: null,
        },
        {
          class_id: '2',
          name: 'Server',
          description: 'Server hardware',
          is_abstract: false,
          parent_class_id: '1',
        },
      ]

      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockHierarchy,
        },
      })

      const result = await classService.getClassHierarchy()

      expect(mockApi.get).toHaveBeenCalledWith('/classes/hierarchy')
      expect(result).toEqual(mockHierarchy)
    })
  })

  describe('getClass', () => {
    it('should fetch a specific class successfully', async () => {
      const mockClass = {
        class_id: '1',
        name: 'Server',
        description: 'Physical or virtual server',
        is_abstract: false,
        parent_class_id: null,
      }

      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockClass,
        },
      })

      const result = await classService.getClass('1')

      expect(mockApi.get).toHaveBeenCalledWith('/classes/1')
      expect(result).toEqual(mockClass)
    })

    it('should handle class not found', async () => {
      const error = new Error('Class not found')
      mockApi.get.mockRejectedValueOnce(error)

      await expect(classService.getClass('invalid')).rejects.toThrow('Class not found')
    })
  })

  describe('createClass', () => {
    it('should create a new class successfully', async () => {
      const classData = {
        name: 'Application',
        description: 'Software application',
        is_abstract: false,
        parent_class_id: null,
      }

      const mockCreatedClass = {
        class_id: '3',
        ...classData,
      }

      mockApi.post.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockCreatedClass,
        },
      })

      const result = await classService.createClass(classData)

      expect(mockApi.post).toHaveBeenCalledWith('/classes', classData)
      expect(result).toEqual(mockCreatedClass)
    })

    it('should handle creation error', async () => {
      const classData = {
        name: 'Invalid Class',
        description: '',
      }

      const error = new Error('Validation error')
      mockApi.post.mockRejectedValueOnce(error)

      await expect(classService.createClass(classData)).rejects.toThrow('Validation error')
    })
  })

  describe('updateClass', () => {
    it('should update a class successfully', async () => {
      const updateData = {
        name: 'Updated Server',
        description: 'Updated description',
        is_abstract: false,
        parent_class_id: 1,
      }

      const mockUpdatedClass = {
        class_id: '1',
        ...updateData,
      }

      mockApi.put.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockUpdatedClass,
        },
      })

      const result = await classService.updateClass('1', updateData)

      expect(mockApi.put).toHaveBeenCalledWith('/classes/1', updateData)
      expect(result).toEqual(mockUpdatedClass)
    })

    it('should handle update error', async () => {
      const updateData = {
        name: 'Invalid Update',
        is_abstract: false,
        parent_class_id: 1,
      }

      const error = new Error('Update failed')
      mockApi.put.mockRejectedValueOnce(error)

      await expect(classService.updateClass('1', updateData)).rejects.toThrow('Update failed')
    })
  })

  describe('deleteClass', () => {
    it('should delete a class successfully', async () => {
      mockApi.delete.mockResolvedValueOnce({ data: { success: true } })

      await classService.deleteClass('1')

      expect(mockApi.delete).toHaveBeenCalledWith('/classes/1')
    })

    it('should handle deletion error', async () => {
      const error = new Error('Cannot delete class with dependencies')
      mockApi.delete.mockRejectedValueOnce(error)

      await expect(classService.deleteClass('1')).rejects.toThrow(
        'Cannot delete class with dependencies'
      )
    })
  })

  describe('getClassAttributes', () => {
    it('should fetch class attributes successfully', async () => {
      const mockAttributes = [
        {
          attr_id: '1',
          class_id: '1',
          name: 'hostname',
          data_type: 'string' as const,
          is_required: true,
          is_multi: false,
          allowed_values: null,
          units: null,
          description: 'Server hostname',
        },
        {
          attr_id: '2',
          class_id: '1',
          name: 'cpu_count',
          data_type: 'int' as const,
          is_required: false,
          is_multi: false,
          allowed_values: null,
          units: 'cores',
          description: 'Number of CPU cores',
        },
      ]

      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockAttributes,
        },
      })

      const result = await classService.getClassAttributes('1')

      expect(mockApi.get).toHaveBeenCalledWith('/classes/1/attributes')
      expect(result).toEqual(mockAttributes)
    })

    it('should handle empty attributes list', async () => {
      mockApi.get.mockResolvedValueOnce({
        data: {
          success: true,
          data: [],
        },
      })

      const result = await classService.getClassAttributes('1')

      expect(result).toEqual([])
    })
  })

  describe('createAttribute', () => {
    it('should create a new attribute successfully', async () => {
      const attributeData = {
        name: 'memory_gb',
        data_type: 'int' as const,
        is_required: true,
        is_multi: false,
        allowed_values: null,
        units: 'GB',
        description: 'Memory in gigabytes',
      }

      const mockCreatedAttribute = {
        attr_id: '3',
        class_id: '1',
        ...attributeData,
      }

      mockApi.post.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockCreatedAttribute,
        },
      })

      const result = await classService.createAttribute('1', attributeData)

      expect(mockApi.post).toHaveBeenCalledWith('/classes/1/attributes', attributeData)
      expect(result).toEqual(mockCreatedAttribute)
    })

    it('should handle attribute creation error', async () => {
      const attributeData = {
        name: '', // Invalid empty name
        data_type: 'string' as const,
      }

      const error = new Error('Invalid attribute data')
      mockApi.post.mockRejectedValueOnce(error)

      await expect(classService.createAttribute('1', attributeData)).rejects.toThrow(
        'Invalid attribute data'
      )
    })
  })

  describe('updateAttribute', () => {
    it('should update an attribute successfully', async () => {
      const updateData = {
        name: 'updated_hostname',
        data_type: 'string' as const,
        is_required: false,
        is_multi: false,
        allowed_values: ['web', 'db', 'app'],
        units: null,
        description: 'Updated hostname field',
      }

      const mockUpdatedAttribute = {
        attr_id: '1',
        class_id: '1',
        ...updateData,
      }

      mockApi.put.mockResolvedValueOnce({
        data: {
          success: true,
          data: mockUpdatedAttribute,
        },
      })

      const result = await classService.updateAttribute('1', updateData)

      expect(mockApi.put).toHaveBeenCalledWith('/classes/attributes/1', updateData)
      expect(result).toEqual(mockUpdatedAttribute)
    })
  })

  describe('deleteAttribute', () => {
    it('should delete an attribute successfully', async () => {
      mockApi.delete.mockResolvedValueOnce({ data: { success: true } })

      await classService.deleteAttribute('1')

      expect(mockApi.delete).toHaveBeenCalledWith('/classes/attributes/1')
    })

    it('should handle attribute deletion error', async () => {
      const error = new Error('Cannot delete required attribute')
      mockApi.delete.mockRejectedValueOnce(error)

      await expect(classService.deleteAttribute('1')).rejects.toThrow(
        'Cannot delete required attribute'
      )
    })
  })
})
