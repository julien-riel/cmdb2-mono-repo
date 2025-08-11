/**
 * Types pour les Configuration Items (CI)
 */

export enum CIStatus {
  IDENTIFIED = 'identified',
  PLANNED = 'planned',
  APPROVED = 'approved',
  IN_BUILD = 'in_build',
  IN_TEST = 'in_test',
  IN_PRODUCTION = 'in_production',
  IN_MAINTENANCE = 'in_maintenance',
  RETIRED = 'retired',
  ARCHIVED = 'archived',
}

export enum AttributeDataType {
  STRING = 'string',
  TEXT = 'text',
  INT = 'int',
  NUMERIC = 'numeric',
  BOOL = 'bool',
  DATE = 'date',
  TIMESTAMP = 'timestamp',
  JSON = 'json',
  REF = 'ref',
  INET = 'inet',
  CIDR = 'cidr',
}

export interface CIClass {
  class_id: string;
  parent_class_id?: string;
  name: string;
  description?: string;
  is_abstract: boolean;
}

export interface CIAttributeDefinition {
  attr_id: string;
  class_id: string;
  name: string;
  data_type: AttributeDataType;
  is_required: boolean;
  is_multi: boolean;
  allowed_values?: string[];
  units?: string;
  description?: string;
  created_at: Date;
}

export interface CIEnvironment {
  env_id: string;
  name: string;
  description?: string;
}

export interface ConfigurationItem {
  ci_id: string;
  class_id: string;
  name: string;
  external_key?: string;
  status: CIStatus;
  env_id?: string;
  org_id?: number;
  created_at: Date;
  updated_at: Date;
  class_name?: string;
  environment?: string;
  attributes?: CIAttribute[];
}

export interface CIAttribute {
  attr_id: string;
  name: string;
  data_type: AttributeDataType;
  value: any;
  is_multi: boolean;
  units?: string;
  description?: string;
}

export interface CIAttributeValue {
  ci_id: string;
  attr_id: string;
  val_string?: string;
  val_number?: number;
  val_bool?: boolean;
  val_date?: Date;
  val_ts?: Date;
  val_json?: any;
  val_ref_ci?: string;
  val_inet?: string;
  val_cidr?: string;
}

export interface CIHistory {
  history_id: string;
  ci_id: string;
  operation: string;
  old_values?: any;
  new_values?: any;
  changed_by?: string;
  changed_at: Date;
}

export interface CICreateRequest {
  class_id: string;
  name: string;
  external_key?: string;
  status?: CIStatus;
  env_id?: string;
  org_id?: number;
  attributes?: Record<string, any>;
}

export interface CIUpdateRequest {
  name?: string;
  external_key?: string;
  status?: CIStatus;
  env_id?: string;
  org_id?: number;
  attributes?: Record<string, any>;
}

export interface CIQueryFilters {
  class_id?: string;
  class_name?: string;
  status?: CIStatus;
  env_id?: string;
  name?: string;
  external_key?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface CIPaginatedResponse {
  data: ConfigurationItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
