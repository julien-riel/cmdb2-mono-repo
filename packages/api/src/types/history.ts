/**
 * Types pour l'historisation des Configuration Items et Relations
 */

export enum HistoryOperation {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  ATTRIBUTE_ADD = 'ATTRIBUTE_ADD',
  ATTRIBUTE_UPDATE = 'ATTRIBUTE_UPDATE',
  ATTRIBUTE_DELETE = 'ATTRIBUTE_DELETE',
}

export enum HistoryEntityType {
  CI = 'CI',
  RELATION = 'RELATION',
}

export interface HistoryEntry {
  history_id: number;
  entity_type: HistoryEntityType;
  entity_id: number;
  operation: HistoryOperation;
  old_values?: any;
  new_values?: any;
  changed_by?: string;
  changed_at: Date;
  transaction_id?: string;
  context?: Record<string, any>;
}

export interface CIHistoryEntry extends HistoryEntry {
  entity_type: HistoryEntityType.CI;
  ci_id: number;
}

export interface RelationHistoryEntry extends HistoryEntry {
  entity_type: HistoryEntityType.RELATION;
  rel_id: number;
}

export interface HistoryCreateRequest {
  entity_type: HistoryEntityType;
  entity_id: number;
  operation: HistoryOperation;
  old_values?: any;
  new_values?: any;
  changed_by?: string;
  transaction_id?: string;
  context?: Record<string, any>;
}

export interface HistoryContext {
  user_id?: string;
  user_name?: string;
  request_id?: string;
  source_system?: string;
  api_endpoint?: string;
  transaction_id?: string;
}

export interface HistoryQueryFilters {
  entity_type?: HistoryEntityType;
  entity_id?: number;
  operation?: HistoryOperation;
  changed_by?: string;
  date_from?: Date;
  date_to?: Date;
  transaction_id?: string;
  limit?: number;
  offset?: number;
}

export interface HistoryPaginatedResponse {
  data: HistoryEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
