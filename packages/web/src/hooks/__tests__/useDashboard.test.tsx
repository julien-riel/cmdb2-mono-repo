import { describe, it, expect, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useDashboard } from '../useDashboard'
import { dashboardService } from '@/services/dashboard.service'

vi.mock('@/services/dashboard.service', () => ({
  dashboardService: {
    getHealth: vi.fn(),
    getSystemInfo: vi.fn(),
    getSystemCounts: vi.fn(),
  },
}))

const mockDashboardService = dashboardService as any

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

describe('useDashboard', () => {
  it('should return dashboard data when all services succeed', async () => {
    const mockHealth = {
      status: 'healthy' as const,
      timestamp: '2024-01-01T00:00:00Z',
      uptime: 3600,
      database: { status: 'connected' as const, responseTime: 50 },
      memory: { used: 500000000, total: 1000000000, percentage: 50 },
    }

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

    const mockCounts = {
      ci: 100,
      classes: 25,
      relations: 200,
      environments: 5,
    }

    mockDashboardService.getHealth.mockResolvedValue(mockHealth)
    mockDashboardService.getSystemInfo.mockResolvedValue(mockSystemInfo)
    mockDashboardService.getSystemCounts.mockResolvedValue(mockCounts)

    const { result } = renderHook(() => useDashboard(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.health).toEqual(mockHealth)
    expect(result.current.systemInfo).toEqual(mockSystemInfo)
    expect(result.current.counts).toEqual(mockCounts)
    expect(result.current.isError).toBe(false)
  })

  it('should handle service errors gracefully', async () => {
    mockDashboardService.getHealth.mockRejectedValue(new Error('Health check failed'))
    mockDashboardService.getSystemInfo.mockRejectedValue(new Error('System info failed'))
    mockDashboardService.getSystemCounts.mockRejectedValue(new Error('Counts failed'))

    const { result } = renderHook(() => useDashboard(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.isError).toBe(true)
    expect(result.current.health).toBeUndefined()
    expect(result.current.systemInfo).toBeUndefined()
    expect(result.current.counts).toBeUndefined()
  })
})
