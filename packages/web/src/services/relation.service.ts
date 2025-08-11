import { api } from '@/services/api'
import type { paths, components } from '@/types/api'

type CIRelation = components['schemas']['CIRelation']
type CIRelationType = components['schemas']['CIRelationType']
type CIRelationCreateRequest = components['schemas']['CIRelationCreateRequest']
type CIRelationUpdateRequest = components['schemas']['CIRelationUpdateRequest']
type RelationTypeCreateRequest = components['schemas']['RelationTypeCreateRequest']
type PaginationMeta = components['schemas']['PaginationMeta']

interface RelationListResponse {
  data: CIRelation[]
  meta?: PaginationMeta
}

interface RelationSearchParams {
  page?: number
  limit?: number
  rel_type_id?: string
  src_ci_id?: string
  dst_ci_id?: string
  status?: string
  search?: string
}

interface TransitiveRelationsParams {
  depth?: number
  rel_type_id?: string
}

export const relationService = {
  async getRelations(params: RelationSearchParams = {}): Promise<RelationListResponse> {
    // Filter out empty parameters to avoid API errors
    const filteredParams = Object.fromEntries(
      Object.entries(params).filter(
        ([_, value]) => value !== undefined && value !== null && value !== ''
      )
    )

    const response = await api.get<
      paths['/relations']['get']['responses']['200']['content']['application/json']
    >('/relations', {
      params: filteredParams,
    })
    return {
      data: response.data.data || [],
      meta: response.data.meta,
    }
  },

  async getRelationById(id: string): Promise<CIRelation> {
    const response = await api.get<
      paths['/relations/{id}']['get']['responses']['200']['content']['application/json']
    >(`/relations/${id}`)
    return response.data.data!
  },

  async createRelation(data: CIRelationCreateRequest): Promise<CIRelation> {
    const response = await api.post<
      paths['/relations']['post']['responses']['201']['content']['application/json']
    >('/relations', data)
    return response.data.data!
  },

  async updateRelation(id: string, data: CIRelationUpdateRequest): Promise<CIRelation> {
    const response = await api.put<
      paths['/relations/{id}']['put']['responses']['200']['content']['application/json']
    >(`/relations/${id}`, data)
    return response.data.data!
  },

  async deleteRelation(id: string): Promise<void> {
    await api.delete(`/relations/${id}`)
  },

  async getTransitiveRelations(ciId: string, params: TransitiveRelationsParams = {}) {
    const response = await api.get<
      paths['/ci/{id}/relations/transitive']['get']['responses']['200']['content']['application/json']
    >(`/ci/${ciId}/relations/transitive`, {
      params,
    })
    return response.data.data!
  },

  async getRelationTypes(): Promise<CIRelationType[]> {
    const response =
      await api.get<
        paths['/relation-types']['get']['responses']['200']['content']['application/json']
      >('/relation-types')
    return response.data.data || []
  },

  async createRelationType(data: RelationTypeCreateRequest): Promise<CIRelationType> {
    const response = await api.post<
      paths['/relation-types']['post']['responses']['201']['content']['application/json']
    >('/relation-types', data)
    return response.data.data!
  },

  async getRelationHistory(id: string, params: { page?: number; limit?: number } = {}) {
    const response = await api.get<
      paths['/relations/{id}/history']['get']['responses']['200']['content']['application/json']
    >(`/relations/${id}/history`, {
      params,
    })
    return {
      data: response.data.data || [],
      meta: response.data.meta,
    }
  },
}
