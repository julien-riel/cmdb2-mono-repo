import { useQuery } from '@tanstack/react-query'
import { dashboardService } from '@/services/dashboard.service'

export const useDashboard = () => {
  const healthQuery = useQuery({
    queryKey: ['dashboard', 'health'],
    queryFn: dashboardService.getHealth,
    refetchInterval: 30000, // Refresh every 30 seconds
    staleTime: 15000, // Consider data stale after 15 seconds
  })

  const systemInfoQuery = useQuery({
    queryKey: ['dashboard', 'systemInfo'],
    queryFn: dashboardService.getSystemInfo,
    refetchInterval: 300000, // Refresh every 5 minutes
    staleTime: 60000, // Consider data stale after 1 minute
  })

  const countsQuery = useQuery({
    queryKey: ['dashboard', 'counts'],
    queryFn: dashboardService.getSystemCounts,
    refetchInterval: 60000, // Refresh every minute
    staleTime: 30000, // Consider data stale after 30 seconds
  })

  return {
    health: healthQuery.data,
    systemInfo: systemInfoQuery.data,
    counts: countsQuery.data,
    isLoading: healthQuery.isLoading || systemInfoQuery.isLoading || countsQuery.isLoading,
    isError: healthQuery.isError || systemInfoQuery.isError || countsQuery.isError,
    error: healthQuery.error || systemInfoQuery.error || countsQuery.error,
    refetch: () => {
      healthQuery.refetch()
      systemInfoQuery.refetch()
      countsQuery.refetch()
    },
  }
}
