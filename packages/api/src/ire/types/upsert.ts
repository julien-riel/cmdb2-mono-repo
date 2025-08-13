/**
 * Types pour l'API Upsert IRE
 */

import { IdentityScope } from './identity';
import { CIStatus } from '../../types/ci';
import { ReconciliationStrategy } from './reconciliation';

// Requête d'upsert
export interface IREUpsertRequest {
  class_id: number;
  attributes: Record<string, any>;
  scope?: IdentityScope;
  scope_value?: string;
  source?: string;
  source_priority?: number;
  dry_run?: boolean;
  name?: string;
  external_key?: string;
  status?: CIStatus;
  env_id?: number;
  strict_mode?: boolean;
  user?: string;
  request_id?: string;
}

// Informations sur le CI créé ou mis à jour
export interface UpsertCIInfo {
  ci_id: number;
  name: string;
  class_id: number;
  class_name: string;
  status: CIStatus;
  is_new: boolean;
  previous_values?: Record<string, any>;
  updated_attributes?: string[];
}

// Informations sur les identifiants
export interface UpsertIdentifierInfo {
  identifier_id: number;
  rule_id: number;
  rule_name: string;
  identifier_value: string;
  normalized_value: string;
  is_new: boolean;
  was_updated: boolean;
}

// Diff des changements appliqués
export interface UpsertDiff {
  attribute: string;
  old_value: any;
  new_value: any;
  action: 'created' | 'updated' | 'unchanged';
}

// Résultat d'upsert
export interface IREUpsertResult {
  success: boolean;
  ci_info: UpsertCIInfo;
  identifiers: UpsertIdentifierInfo[];
  diffs: UpsertDiff[];
  identification_result?: {
    rule_applied?: string;
    confidence_score?: number;
    ambiguous_matches?: number;
  };
  dry_run_mode?: boolean;
  warnings?: string[];
  error?: string;
}

// Résultat de validation
export interface IREValidationResult {
  success: boolean;
  ci_found?: {
    ci_id: number;
    name: string;
    confidence_score: number;
    rule_applied: string;
  };
  applicable_rules: Array<{
    rule_id: number;
    name: string;
    priority: number;
    missing_attributes: string[];
    can_apply: boolean;
  }>;
  validation_errors?: string[];
  suggestions?: string[];
}

// Requête de validation
export interface IREValidationRequest {
  class_id: number;
  attributes: Record<string, any>;
  scope?: IdentityScope;
  scope_value?: string;
}

// === Sprint 6: Types pour l'upsert complet avec réconciliation ===

// Contexte d'opération IRE
export interface IREOperationContext {
  source: string;
  user: string;
  request_id: string;
  dry_run: boolean;
  operation_id: string;
  source_priority?: number;
}

// Diff détaillé des changements
export interface IREDiff {
  attribute_name: string;
  operation: 'create' | 'update' | 'delete';
  old_value: any;
  new_value: any;
  source: string;
  strategy: ReconciliationStrategy;
  reason: string;
}

// Informations sur les identifiants (version améliorée)
export interface IREIdentifierInfo {
  identifier_id: number;
  rule_id: number;
  rule_name: string;
  identifier_value: string;
  normalized_value: string;
  is_new: boolean;
  was_updated: boolean;
}

// Informations sur les décisions de réconciliation
export interface IREDecisionInfo {
  attribute_name: string;
  strategy: ReconciliationStrategy;
  applied: boolean;
  reason: string;
  source: string;
  old_value: any;
  new_value: any;
  source_priority?: number;
  confidence?: number;
}

// Résultat complet avec identification ET réconciliation
export interface IRECompleteResult {
  success: boolean;
  ci_id: number;
  is_new_ci: boolean;
  diffs_applied: IREDiff[];
  reconciliation_decisions: IREDecisionInfo[];
  identifiers: IREIdentifierInfo[];
  identification_result?: {
    rule_applied?: string;
    confidence_score?: number;
    ambiguous_matches?: number;
  };
  dry_run_mode?: boolean;
  warnings?: string[];
  error?: string;
  processing_time_ms?: number;
}