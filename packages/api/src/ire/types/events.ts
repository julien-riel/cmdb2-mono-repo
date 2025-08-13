/**
 * Types pour les événements IRE
 */

import { IREIdentityRule } from './identity';
import { ReconciliationDecision, ReconciliationConflict } from './reconciliation';

// Types d'événements IRE
export type IREEventType = 'identify' | 'reconcile' | 'upsert' | 'conflict' | 'error';

// Status d'événement
export type IREEventStatus = 'success' | 'warning' | 'error';

// Événement IRE
export interface IREEvent {
  event_id: number;
  ci_id?: number;
  event_type: IREEventType;
  status: IREEventStatus;
  source: string;
  rules_applied: IREEventRuleApplied[];
  identifiers_found: IREEventIdentifier[];
  conflicts_detected: ReconciliationConflict[];
  reconciliation_decisions: ReconciliationDecision[];
  input_data?: Record<string, any>;
  output_data?: Record<string, any>;
  error_details?: string;
  processing_time_ms?: number;
  created_at: Date;
  processed_by?: string;
}

// Règle appliquée dans un événement
export interface IREEventRuleApplied {
  rule_id: number;
  rule_name: string;
  rule_type: 'identity' | 'reconciliation';
  priority: number;
  result: 'matched' | 'no_match' | 'error';
  details?: {
    matched_attributes?: string[];
    score?: number;
    reason?: string;
  };
}

// Identifiant trouvé dans un événement
export interface IREEventIdentifier {
  identifier_id?: number;
  rule_id: number;
  identifier_value: string;
  normalized_value: string;
  confidence: number;
  is_new: boolean;
}

// Requête de création d'événement IRE
export interface IREEventCreateRequest {
  ci_id?: number;
  event_type: IREEventType;
  status: IREEventStatus;
  source: string;
  rules_applied?: IREEventRuleApplied[];
  identifiers_found?: IREEventIdentifier[];
  conflicts_detected?: ReconciliationConflict[];
  reconciliation_decisions?: ReconciliationDecision[];
  input_data?: Record<string, any>;
  output_data?: Record<string, any>;
  error_details?: string;
  processing_time_ms?: number;
  processed_by?: string;
}

// Filtres pour requêtes d'événements
export interface IREEventFilters {
  ci_id?: number;
  event_type?: IREEventType | IREEventType[];
  status?: IREEventStatus | IREEventStatus[];
  source?: string | string[];
  date_from?: Date;
  date_to?: Date;
  processed_by?: string;
  has_errors?: boolean;
  has_conflicts?: boolean;
  limit?: number;
  offset?: number;
}

// Statistiques d'événements
export interface IREEventStats {
  total_events: number;
  events_by_type: Record<IREEventType, number>;
  events_by_status: Record<IREEventStatus, number>;
  events_by_source: Record<string, number>;
  success_rate: number;
  average_processing_time_ms: number;
  most_active_sources: Array<{
    source: string;
    count: number;
    success_rate: number;
  }>;
  recent_errors: IREEvent[];
}

// Résultat d'upsert IRE complet
export interface UpsertResult {
  success: boolean;
  ci_id?: number;
  operation: 'created' | 'updated' | 'no_change';
  identification_result?: {
    rule_applied?: IREIdentityRule;
    identifiers_created: number;
    identifiers_updated: number;
  };
  reconciliation_result?: {
    decisions: ReconciliationDecision[];
    conflicts: ReconciliationConflict[];
    changes_applied: Record<string, any>;
  };
  events_created: number[];
  processing_time_ms: number;
  warnings?: string[];
  error?: string;
}

// Métriques de performance IRE
export interface IREPerformanceMetrics {
  operations_per_second: number;
  average_identification_time_ms: number;
  average_reconciliation_time_ms: number;
  average_upsert_time_ms: number;
  cache_hit_rate?: number;
  error_rate: number;
  conflict_rate: number;
  queue_length?: number;
  active_connections: number;
}