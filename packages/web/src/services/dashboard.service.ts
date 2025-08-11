import { api } from './api'

export interface SystemHealth {
  status: 'healthy' | 'unhealthy'
  timestamp: string
  uptime: number
  database: {
    status: 'connected' | 'disconnected'
    responseTime?: number
  }
  memory: {
    used: number
    total: number
    percentage: number
  }
}

export interface SystemInfo {
  version: string
  timestamp: string
  endpoints: {
    ci: string
    relations: string
    classes: string
    environments: string
    'relation-types': string
  }
  uptime: number
}

export interface SystemCounts {
  ci: number
  classes: number
  relations: number
  environments: number
}

export const dashboardService = {
  /**
   * Get system health status
   */
  async getHealth(): Promise<SystemHealth> {
    const response = await api.get('/health')
    return response.data.data
  },

  /**
   * Get general system information
   */
  async getSystemInfo(): Promise<SystemInfo> {
    const response = await api.get('/')
    return response.data.data
  },

  /**
   * Get system counts for dashboard metrics
   */
  async getSystemCounts(): Promise<SystemCounts> {
    const [ciResponse, classesResponse, relationsResponse, environmentsResponse] =
      await Promise.allSettled([
        api.get('/ci', { params: { limit: 1, page: 1 } }),
        api.get('/classes', { params: {} }),
        api.get('/relations', { params: { limit: 1, page: 1 } }),
        api.get('/environments', { params: {} }),
      ])

    return {
      ci:
        ciResponse.status === 'fulfilled'
          ? ciResponse.value.data.meta?.total ||
            (Array.isArray(ciResponse.value.data.data) ? ciResponse.value.data.data.length : 0)
          : 0,
      classes:
        classesResponse.status === 'fulfilled'
          ? Array.isArray(classesResponse.value.data.data)
            ? classesResponse.value.data.data.length
            : 0
          : 0,
      relations:
        relationsResponse.status === 'fulfilled'
          ? relationsResponse.value.data.meta?.total ||
            (Array.isArray(relationsResponse.value.data.data)
              ? relationsResponse.value.data.data.length
              : 0)
          : 0,
      environments:
        environmentsResponse.status === 'fulfilled'
          ? Array.isArray(environmentsResponse.value.data.data)
            ? environmentsResponse.value.data.data.length
            : 0
          : 0,
    }
  },
}
