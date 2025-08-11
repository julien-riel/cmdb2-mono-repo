import { api } from './api'
import type { components } from '../types/api'

export type CIClass = components['schemas']['CIClass']
export type CIAttributeDefinition = components['schemas']['CIAttributeDefinition']
export type AttributeDataType = components['schemas']['AttributeDataType']

export interface ClassCreateRequest {
  name: string
  description?: string
  is_abstract?: boolean
  parent_class_id?: string | null
}

export interface ClassUpdateRequest {
  name?: string
  description?: string
  is_abstract?: boolean
  parent_class_id?: number
}

export interface AttributeCreateRequest {
  name: string
  data_type: AttributeDataType
  is_required?: boolean
  is_multi?: boolean
  allowed_values?: string[] | null
  units?: string | null
  description?: string | null
}

export interface AttributeUpdateRequest {
  name?: string
  data_type?: AttributeDataType
  is_required?: boolean
  is_multi?: boolean
  allowed_values?: string[] | null
  units?: string | null
  description?: string | null
}

export const classService = {
  getClasses: async (): Promise<CIClass[]> => {
    const response = await api.get<{
      success: boolean
      data: CIClass[]
    }>('/classes')
    return response.data.data
  },

  getClassHierarchy: async (): Promise<CIClass[]> => {
    const response = await api.get<{
      success: boolean
      data: CIClass[]
    }>('/classes/hierarchy')
    return response.data.data
  },

  getClass: async (id: string): Promise<CIClass> => {
    const response = await api.get<{
      success: boolean
      data: CIClass
    }>(`/classes/${id}`)
    return response.data.data
  },

  createClass: async (classData: ClassCreateRequest): Promise<CIClass> => {
    const response = await api.post<{
      success: boolean
      data: CIClass
    }>('/classes', classData)
    return response.data.data
  },

  updateClass: async (id: string, classData: ClassUpdateRequest): Promise<CIClass> => {
    const response = await api.put<{
      success: boolean
      data: CIClass
    }>(`/classes/${id}`, classData)
    return response.data.data
  },

  deleteClass: async (id: string): Promise<void> => {
    await api.delete(`/classes/${id}`)
  },

  getClassAttributes: async (classId: string): Promise<CIAttributeDefinition[]> => {
    const response = await api.get<{
      success: boolean
      data: CIAttributeDefinition[]
    }>(`/classes/${classId}/attributes`)
    return response.data.data
  },

  createAttribute: async (
    classId: string,
    attributeData: AttributeCreateRequest
  ): Promise<CIAttributeDefinition> => {
    const response = await api.post<{
      success: boolean
      data: CIAttributeDefinition
    }>(`/classes/${classId}/attributes`, attributeData)
    return response.data.data
  },

  updateAttribute: async (
    attrId: string,
    attributeData: AttributeUpdateRequest
  ): Promise<CIAttributeDefinition> => {
    const response = await api.put<{
      success: boolean
      data: CIAttributeDefinition
    }>(`/classes/attributes/${attrId}`, attributeData)
    return response.data.data
  },

  deleteAttribute: async (attrId: string): Promise<void> => {
    await api.delete(`/classes/attributes/${attrId}`)
  },
}
