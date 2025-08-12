import { api } from './api'
import type { components } from '@/types/api'

export type CIRelationType = components['schemas']['CIRelationType']
export type RelationTypeCreateRequest = components['schemas']['RelationTypeCreateRequest']
export type APIResponse = components['schemas']['APIResponse']

interface RelationTypeResponse extends APIResponse {
  data?: CIRelationType
}

interface RelationTypesResponse extends APIResponse {
  data?: CIRelationType[]
}

interface RelationUsageResponse extends APIResponse {
  data?: {
    count: number
    relations: components['schemas']['CIRelation'][]
  }
}

class RelationTypeService {
  async getAll(): Promise<CIRelationType[]> {
    const response = await api.get<RelationTypesResponse>('/relation-types')
    return response.data.data || []
  }

  async getById(id: string): Promise<CIRelationType> {
    const response = await api.get<RelationTypeResponse>(`/relation-types/${id}`)
    if (!response.data.data) {
      throw new Error('Type de relation non trouvé')
    }
    return response.data.data
  }

  async create(data: RelationTypeCreateRequest): Promise<CIRelationType> {
    const response = await api.post<RelationTypeResponse>('/relation-types', data)
    if (!response.data.data) {
      throw new Error('Erreur lors de la création du type de relation')
    }
    return response.data.data
  }

  async update(id: string, data: Partial<RelationTypeCreateRequest>): Promise<CIRelationType> {
    const response = await api.put<RelationTypeResponse>(`/relation-types/${id}`, data)
    if (!response.data.data) {
      throw new Error('Erreur lors de la mise à jour du type de relation')
    }
    return response.data.data
  }

  async delete(id: string): Promise<void> {
    await api.delete(`/relation-types/${id}`)
  }

  async checkUsage(
    id: string
  ): Promise<{ count: number; relations: components['schemas']['CIRelation'][] }> {
    const response = await api.get<RelationUsageResponse>(`/relations?rel_type_id=${id}`)
    return response.data.data || { count: 0, relations: [] }
  }
}

export const relationTypeService = new RelationTypeService()
