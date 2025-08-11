/**
 * Types pour les relations entre Configuration Items
 */

export enum RelationCardinality {
  ONE_TO_ONE = '1:1',
  ONE_TO_MANY = '1:N',
  MANY_TO_MANY = 'N:M',
}

export interface CIRelationType {
  rel_type_id: string;
  name: string;
  src_class_id?: string;
  dst_class_id?: string;
  cardinality?: RelationCardinality;
  is_directional: boolean;
  description?: string;
  src_class_name?: string;
  dst_class_name?: string;
}

export interface CIRelation {
  rel_id: string;
  rel_type_id: string;
  src_ci_id: string;
  dst_ci_id: string;
  status: string;
  valid_from?: Date;
  valid_to?: Date;
  discovered_by?: string;
  confidence?: number;
  rel_type_name?: string;
  src_ci_name?: string;
  dst_ci_name?: string;
  src_class_name?: string;
  dst_class_name?: string;
}

export interface CIRelationCreateRequest {
  rel_type_id: string;
  src_ci_id: string;
  dst_ci_id: string;
  status?: string;
  valid_from?: Date;
  valid_to?: Date;
  discovered_by?: string;
  confidence?: number;
}

export interface CIRelationUpdateRequest {
  status?: string;
  valid_from?: Date;
  valid_to?: Date;
  discovered_by?: string;
  confidence?: number;
}

export interface RelationQueryFilters {
  rel_type_id?: string;
  src_ci_id?: string;
  dst_ci_id?: string;
  status?: string;
  src_class_id?: string;
  dst_class_id?: string;
  limit?: number;
  offset?: number;
}

export interface CIRelationGraph {
  ci_id: string;
  ci_name: string;
  class_name: string;
  outgoing_relations: CIRelation[];
  incoming_relations: CIRelation[];
}

export interface RelationTypeCreateRequest {
  name: string;
  src_class_id?: string;
  dst_class_id?: string;
  cardinality?: RelationCardinality;
  is_directional: boolean;
  description?: string;
}

export interface RelationTypeUpdateRequest {
  name?: string;
  src_class_id?: string;
  dst_class_id?: string;
  cardinality?: RelationCardinality;
  is_directional?: boolean;
  description?: string;
}

export interface RelationHistory {
  history_id: string;
  rel_id: string;
  operation: string;
  old_values?: any;
  new_values?: any;
  changed_by?: string;
  changed_at: Date;
}
