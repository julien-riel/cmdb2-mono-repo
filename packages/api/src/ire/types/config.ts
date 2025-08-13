/**
 * Types pour la configuration IRE
 */

import { IREIdentityRule } from './identity';
import { IREReconciliationPolicy } from './reconciliation';

// Configuration globale IRE
export interface IREConfig {
  enabled: boolean;
  identification: {
    enabled: boolean;
    default_scope: 'global' | 'environment' | 'site';
    max_ambiguous_results: number;
    timeout_ms: number;
  };
  reconciliation: {
    enabled: boolean;
    default_source_priority: number;
    conflict_behavior: 'warn' | 'error' | 'ignore';
    timeout_ms: number;
  };
  performance: {
    cache_enabled: boolean;
    cache_ttl_seconds: number;
    batch_size: number;
    max_parallel_operations: number;
  };
  monitoring: {
    metrics_enabled: boolean;
    detailed_logging: boolean;
    performance_tracking: boolean;
  };
}

// Configuration par classe de CI
export interface ClassIREConfig {
  class_id: number;
  class_name: string;
  identity_rules: IREIdentityRule[];
  reconciliation_policies: IREReconciliationPolicy[];
  config: {
    identification_enabled: boolean;
    reconciliation_enabled: boolean;
    default_scope?: 'global' | 'environment' | 'site';
    priority_boost?: number;
  };
}

// Configuration YAML/JSON pour import/export
export interface IREConfigFile {
  version: string;
  global_config: IREConfig;
  classes: {
    [className: string]: {
      identity_rules: Array<{
        name: string;
        priority: number;
        attributes: string[];
        normalizers?: Record<string, any>;
        scope?: 'global' | 'environment' | 'site';
        description?: string;
      }>;
      reconciliation_policies: Array<{
        attribute: string;
        strategy: string;
        source_priorities?: Record<string, number>;
        merge_config?: Record<string, any>;
        description?: string;
      }>;
    };
  };
}

// Résultat de validation de configuration
export interface ConfigValidationResult {
  valid: boolean;
  errors: ConfigError[];
  warnings: ConfigWarning[];
}

// Erreur de configuration
export interface ConfigError {
  type: 'missing_required' | 'invalid_value' | 'conflict' | 'reference_error';
  path: string;
  message: string;
  details?: any;
}

// Avertissement de configuration
export interface ConfigWarning {
  type: 'deprecated' | 'performance' | 'best_practice';
  path: string;
  message: string;
  recommendation?: string;
}

// Statistiques de configuration
export interface ConfigStats {
  total_classes: number;
  total_identity_rules: number;
  total_reconciliation_policies: number;
  active_rules: number;
  inactive_rules: number;
  classes_without_rules: string[];
  potential_conflicts: Array<{
    class_id: number;
    class_name: string;
    issue: string;
    severity: 'low' | 'medium' | 'high';
  }>;
}

// Options de chargement de configuration
export interface LoadConfigOptions {
  validate: boolean;
  merge_with_existing: boolean;
  backup_existing: boolean;
  dry_run: boolean;
  class_filter?: number[];
}

// Résultat de chargement de configuration
export interface LoadConfigResult {
  success: boolean;
  loaded_classes: number;
  loaded_rules: number;
  loaded_policies: number;
  validation_result?: ConfigValidationResult;
  backup_id?: string;
  errors?: string[];
  warnings?: string[];
}