import { describe, it, expect, vi, beforeEach } from 'vitest'
import { dashboardService } from '../dashboard.service'
import { api } from '../api'

vi.mock('../api', () => ({
  api: {
    get: vi.fn(),
  },
}))

const mockApi = api as any

describe('dashboardService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getHealth', () => {
    it('should return health data', async () => {
      const mockHealthData = {
        status: 'healthy',
        timestamp: '2024-01-01T00:00:00Z',
        uptime: 3600,
        database: {
          status: 'connected',
          responseTime: 50,
        },
        memory: {
          used: 1024 * 1024 * 500, // 500MB
          total: 1024 * 1024 * 1024, // 1GB
          percentage: 50,
        },
      }

      mockApi.get.mockResolvedValueOnce({
        data: { data: mockHealthData },
      })

      const result = await dashboardService.getHealth()

      expect(mockApi.get).toHaveBeenCalledWith('/health')
      expect(result).toEqual(mockHealthData)
    })
  })

  describe('getSystemInfo', () => {
    it('should return system information', async () => {
      const mockSystemInfo = {
        version: '1.0.0',
        timestamp: '2024-01-01T00:00:00Z',
        endpoints: {
          ci: '/api/ci',
          relations: '/api/relations',
          classes: '/api/classes',
          environments: '/api/environments',
          'relation-types': '/api/relation-types',
        },
        uptime: 3600,
      }

      mockApi.get.mockResolvedValueOnce({
        data: { data: mockSystemInfo },
      })

      const result = await dashboardService.getSystemInfo()

      expect(mockApi.get).toHaveBeenCalledWith('/')
      expect(result).toEqual(mockSystemInfo)
    })
  })

  describe('getSystemCounts', () => {
    it('should return system counts from all endpoints', async () => {
      // Mock API responses for each endpoint
      mockApi.get
        .mockResolvedValueOnce({ data: { meta: { total: 100 } } }) // CI
        .mockResolvedValueOnce({ data: { data: Array(25).fill({}) } }) // Classes (array length)
        .mockResolvedValueOnce({ data: { meta: { total: 200 } } }) // Relations
        .mockResolvedValueOnce({ data: { data: Array(5).fill({}) } }) // Environments (array length)

      const result = await dashboardService.getSystemCounts()

      expect(result).toEqual({
        ci: 100,
        classes: 25,
        relations: 200,
        environments: 5,
      })
    })

    it('should handle failed requests gracefully', async () => {
      // Mock API responses with some failures
      mockApi.get
        .mockRejectedValueOnce(new Error('Network error')) // CI fails
        .mockResolvedValueOnce({ data: { data: Array(25).fill({}) } }) // Classes succeeds
        .mockRejectedValueOnce(new Error('Network error')) // Relations fails
        .mockResolvedValueOnce({ data: { data: Array(5).fill({}) } }) // Environments succeeds

      const result = await dashboardService.getSystemCounts()

      expect(result).toEqual({
        ci: 0,
        classes: 25,
        relations: 0,
        environments: 5,
      })
    })

    it('should handle missing pagination data', async () => {
      // Mock API responses with missing or null data
      mockApi.get
        .mockResolvedValueOnce({ data: {} }) // CI - no meta data
        .mockResolvedValueOnce({ data: { data: null } }) // Classes - null data
        .mockResolvedValueOnce({ data: { meta: { total: 200 } } }) // Relations - has total
        .mockResolvedValueOnce({ data: { data: Array(5).fill({}) } }) // Environments - has array

      const result = await dashboardService.getSystemCounts()

      expect(result).toEqual({
        ci: 0,
        classes: 0,
        relations: 200,
        environments: 5,
      })
    })
  })
})
