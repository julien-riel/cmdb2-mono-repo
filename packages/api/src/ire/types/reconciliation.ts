/**
 * Types pour le système de réconciliation IRE
 */

// Stratégies de réconciliation
export type ReconciliationStrategy = 
  | 'always'           // Toujours remplacer
  | 'if_null'         // Remplacer seulement si null/vide
  | 'if_changed'      // Remplacer seulement si différent
  | 'never'           // Ne jamais remplacer
  | 'merge'           // Merger (pour arrays/objets)
  | 'latest'          // Valeur la plus récente
  | 'source_priority'; // Basé sur priorité des sources

// Politique de réconciliation
export interface IREReconciliationPolicy {
  policy_id: number;
  class_id: number;
  attribute_name: string;
  strategy: ReconciliationStrategy;
  source_priorities: Record<string, number>; // source -> priority
  merge_config: MergeConfig;
  description?: string;
  created_at: Date;
  updated_at: Date;
}

// Configuration de merge pour arrays et objets
export interface MergeConfig {
  array_strategy?: 'union' | 'intersection' | 'source_wins' | 'target_wins';
  deduplicate?: boolean;
  max_items?: number;
  object_strategy?: 'merge_recursive' | 'source_wins' | 'target_wins';
  conflict_resolution?: 'source' | 'target' | 'latest' | 'error';
}

// Requête de création de politique de réconciliation
export interface IREReconciliationPolicyCreateRequest {
  class_id: number;
  attribute_name: string;
  strategy: ReconciliationStrategy;
  source_priorities?: Record<string, number>;
  merge_config?: MergeConfig;
  description?: string;
}

// Requête de mise à jour de politique de réconciliation
export interface IREReconciliationPolicyUpdateRequest {
  strategy?: ReconciliationStrategy;
  source_priorities?: Record<string, number>;
  merge_config?: MergeConfig;
  description?: string;
}

// Conflit de réconciliation
export interface ReconciliationConflict {
  attribute_name: string;
  current_value: any;
  new_value: any;
  source: string;
  strategy: ReconciliationStrategy;
  resolution: 'source' | 'target' | 'merged' | 'error';
  details?: string;
}

// Décision de réconciliation
export interface ReconciliationDecision {
  attribute_name: string;
  old_value: any;
  new_value: any;
  source: string;
  strategy: ReconciliationStrategy;
  applied: boolean;
  reason: string;
  metadata?: {
    source_priority?: number;
    timestamp?: Date;
    confidence?: number;
  };
}

// Résultat de réconciliation
export interface ReconciliationResult {
  success: boolean;
  ci_id: string;
  decisions: ReconciliationDecision[];
  conflicts: ReconciliationConflict[];
  changes_applied: Record<string, any>; // attribut -> nouvelle valeur
  warnings?: string[];
  error?: string;
  processing_time_ms?: number;
}

// Requête de réconciliation
export interface ReconcileRequest {
  ci_id: string;
  new_data: Record<string, any>;
  source: string;
  source_priority?: number;
  dry_run?: boolean;
  force_overwrite?: boolean;
  ignore_conflicts?: boolean;
}

// Données sources pour réconciliation
export interface SourceData {
  source: string;
  priority: number;
  timestamp: Date;
  data: Record<string, any>;
  metadata?: Record<string, any>;
}

// Contexte de réconciliation
export interface ReconciliationContext {
  ci_id: string;
  class_id: number;
  source: string;
  user?: string;
  request_id?: string;
  timestamp: Date;
  dry_run: boolean;
  policies: IREReconciliationPolicy[];
}