import type { paths, components } from './api'

// Extract types from OpenAPI schema
export type CI = components['schemas']['ConfigurationItem']
export type Class = components['schemas']['CIClass']
export type Relation = components['schemas']['CIRelation']
export type RelationType = components['schemas']['CIRelationType']
export type Environment = components['schemas']['CIEnvironment']
export type Attribute = components['schemas']['CIAttribute']
export type AttributeDefinition = components['schemas']['CIAttributeDefinition']
export type HistoryEntry = components['schemas']['CIHistory']
export type APIResponse<T = unknown> = components['schemas']['APIResponse'] & { data?: T }
export type APIError = components['schemas']['APIError']
export type CIStatus = components['schemas']['CIStatus']

// Pagination types
export interface PaginationParams {
  page?: number
  pageSize?: number
  sort?: string
}

// Filter types
export interface CIFilter {
  class?: string
  status?: string
  environment?: string
  search?: string
  externalKey?: string
}

// User and Auth types
export interface User {
  id: string
  email: string
  roles: string[]
  permissions: string[]
}

export interface AuthTokens {
  access_token: string
  refresh_token: string
  expires_in: number
}

// Application state types
export type LoadingState = 'idle' | 'loading' | 'success' | 'error'

export interface QueryState<T> {
  data: T | null
  loading: LoadingState
  error: Error | null
}

// Re-export form types
export * from './forms'

// Re-export OpenAPI types
export type { paths, components }
