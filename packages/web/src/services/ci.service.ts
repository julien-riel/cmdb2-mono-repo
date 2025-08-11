import { api } from '@/services/api'
import type { paths, components } from '@/types/api'

type ConfigurationItem = components['schemas']['ConfigurationItem']
type CIClass = components['schemas']['CIClass']
type CIEnvironment = components['schemas']['CIEnvironment']
type CICreateRequest = components['schemas']['CICreateRequest']
type CIUpdateRequest = components['schemas']['CIUpdateRequest']
type PaginationMeta = components['schemas']['PaginationMeta']

interface CIListResponse {
  data: ConfigurationItem[]
  meta?: PaginationMeta
}

interface CISearchParams {
  page?: number
  limit?: number
  search?: string
  class_id?: string
  status?: components['schemas']['CIStatus']
  env_id?: string
}

interface CIAdvancedSearchParams extends CISearchParams {
  class_name?: string
  external_key?: string
}

export const ciService = {
  async getCIs(params: CISearchParams = {}): Promise<CIListResponse> {
    // Filter out empty parameters to avoid API errors
    const filteredParams = Object.fromEntries(
      Object.entries(params).filter(
        ([_, value]) => value !== undefined && value !== null && value !== ''
      )
    )

    const response = await api.get<
      paths['/ci']['get']['responses']['200']['content']['application/json']
    >('/ci', {
      params: filteredParams,
    })
    return {
      data: response.data.data || [],
      meta: response.data.meta,
    }
  },

  async searchCIs(params: CIAdvancedSearchParams = {}): Promise<CIListResponse> {
    // Filter out empty parameters to avoid API errors
    const filteredParams = Object.fromEntries(
      Object.entries(params).filter(
        ([_, value]) => value !== undefined && value !== null && value !== ''
      )
    )

    const response = await api.get<
      paths['/ci/search']['get']['responses']['200']['content']['application/json']
    >('/ci/search', {
      params: filteredParams,
    })
    return {
      data: response.data.data || [],
      meta: response.data.meta,
    }
  },

  async getCIById(id: string): Promise<ConfigurationItem> {
    const response = await api.get<
      paths['/ci/{id}']['get']['responses']['200']['content']['application/json']
    >(`/ci/${id}`)
    return response.data.data!
  },

  async createCI(data: CICreateRequest): Promise<ConfigurationItem> {
    const response = await api.post<
      paths['/ci']['post']['responses']['201']['content']['application/json']
    >('/ci', data)
    return response.data.data!
  },

  async updateCI(id: string, data: CIUpdateRequest): Promise<ConfigurationItem> {
    const response = await api.put<
      paths['/ci/{id}']['put']['responses']['200']['content']['application/json']
    >(`/ci/${id}`, data)
    return response.data.data!
  },

  async deleteCI(id: string): Promise<void> {
    await api.delete(`/ci/${id}`)
  },

  async getClasses(): Promise<CIClass[]> {
    const response =
      await api.get<paths['/classes']['get']['responses']['200']['content']['application/json']>(
        '/classes'
      )
    return response.data.data || []
  },

  async getEnvironments(): Promise<CIEnvironment[]> {
    const response =
      await api.get<
        paths['/environments']['get']['responses']['200']['content']['application/json']
      >('/environments')
    return response.data.data || []
  },

  async getCIHistory(id: string, params: { page?: number; limit?: number } = {}) {
    const response = await api.get<
      paths['/ci/{id}/history']['get']['responses']['200']['content']['application/json']
    >(`/ci/${id}/history`, {
      params,
    })
    return {
      data: response.data.data || [],
      meta: response.data.meta,
    }
  },

  async getCIRelations(id: string) {
    const response = await api.get<
      paths['/ci/{id}/relations']['get']['responses']['200']['content']['application/json']
    >(`/ci/${id}/relations`)
    return response.data.data!
  },

  /**
   * Get CI count for a specific class
   */
  async getCICountByClass(classId: string): Promise<number> {
    const response = await this.getCIs({ class_id: classId, limit: 1 })
    return response.meta?.total || 0
  },
}
