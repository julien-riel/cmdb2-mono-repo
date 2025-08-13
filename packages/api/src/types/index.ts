/**
 * Types généraux pour l'API
 */

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
    processing_time_ms?: number;
    dry_run?: boolean;
    [key: string]: any;
  };
}

export interface APIError {
  code: string;
  message: string;
  details?: any;
  field?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  offset?: number;
}

export interface SortParams {
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface QueryParams extends PaginationParams, SortParams {
  search?: string;
  filters?: Record<string, any>;
}

// Re-export des types spécifiques
export * from './ci';
export * from './relations';
export * from './auth';
