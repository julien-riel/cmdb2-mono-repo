/**
 * Service de réconciliation IRE pour gérer les conflits multi-sources
 */

import { Pool, PoolClient } from 'pg';
import { 
  IREReconciliationPolicy,
  ReconciliationStrategy,
  ReconciliationResult,
  ReconciliationDecision,
  ReconciliationConflict,
  ReconcileRequest,
  ReconciliationContext,
  MergeConfig,
  SourceData 
} from '../types/reconciliation';
import { IREReconciliationPolicyModel } from '../models/IREReconciliationPolicyModel';
import { CIModel } from '../../models/CIModel';
import { ReconciliationAuditService } from './ReconciliationAuditService';

export class ReconciliationService {
  private policyModel: IREReconciliationPolicyModel;
  private auditService: ReconciliationAuditService;

  constructor(private pool: Pool) {
    this.policyModel = new IREReconciliationPolicyModel(pool);
    this.auditService = new ReconciliationAuditService(pool);
  }

  /**
   * Réconcilie les données pour un CI donné
   */
  async reconcile(request: ReconcileRequest): Promise<ReconciliationResult> {
    const startTime = Date.now();
    
    try {
      // 1. Récupérer le CI existant
      const ciIdNumber = parseInt(request.ci_id);
      if (isNaN(ciIdNumber)) {
        return {
          success: false,
          ci_id: request.ci_id,
          decisions: [],
          conflicts: [],
          changes_applied: {},
          error: `Invalid CI ID format: ${request.ci_id}`,
          processing_time_ms: Date.now() - startTime
        };
      }

      const existingCI = await CIModel.findById(ciIdNumber);
      if (!existingCI) {
        return {
          success: false,
          ci_id: request.ci_id,
          decisions: [],
          conflicts: [],
          changes_applied: {},
          error: `CI with ID ${request.ci_id} not found`,
          processing_time_ms: Date.now() - startTime
        };
      }

      // 2. Charger les politiques de réconciliation pour cette classe
      const policies = await this.policyModel.findByClassId(parseInt(existingCI.class_id));
      
      // 3. Créer le contexte de réconciliation
      const context: ReconciliationContext = {
        ci_id: request.ci_id,
        class_id: parseInt(existingCI.class_id),
        source: request.source,
        timestamp: new Date(),
        dry_run: request.dry_run || false,
        policies
      };

      // 4. Appliquer la réconciliation attribut par attribut
      const decisions: ReconciliationDecision[] = [];
      const conflicts: ReconciliationConflict[] = [];
      const changesApplied: Record<string, any> = {};

      for (const [attributeName, newValue] of Object.entries(request.new_data)) {
        // Trouver l'attribut actuel dans le tableau d'attributs
        const currentAttribute = existingCI.attributes?.find(attr => attr.name === attributeName);
        const currentValue = currentAttribute?.value;
        
        
        const decision = await this.reconcileAttribute(
          attributeName,
          currentValue,
          newValue,
          request,
          context
        );

        decisions.push(decision);

        // Si la décision implique un changement
        if (decision.applied && decision.new_value !== decision.old_value) {
          changesApplied[attributeName] = decision.new_value;
        }

        // Détecter les conflits - si le changement n'est pas appliqué et il y a une différence de valeur
        if (!decision.applied && !this.deepEquals(currentValue, newValue)) {
          conflicts.push({
            attribute_name: attributeName,
            current_value: currentValue,
            new_value: newValue,
            source: request.source,
            strategy: this.getStrategyForAttribute(attributeName, policies),
            resolution: 'target', // La valeur actuelle gagne
            details: decision.reason
          });
        }
      }

      // 5. Appliquer les changements si ce n'est pas un dry-run
      if (!request.dry_run && Object.keys(changesApplied).length > 0) {
        await this.applyChanges(request.ci_id, changesApplied, context);
      }

      const processingTime = Date.now() - startTime;

      const result: ReconciliationResult = {
        success: true,
        ci_id: request.ci_id,
        decisions,
        conflicts,
        changes_applied: changesApplied,
        processing_time_ms: processingTime
      };

      // Enregistrer l'audit de la réconciliation
      try {
        await this.auditService.recordReconciliationAudit(result, context);
      } catch (auditError) {
        // Ne pas faire échouer la réconciliation si l'audit échoue
        console.warn('Failed to record reconciliation audit:', auditError);
      }

      return result;

    } catch (error) {
      const errorResult: ReconciliationResult = {
        success: false,
        ci_id: request.ci_id,
        decisions: [],
        conflicts: [],
        changes_applied: {},
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        processing_time_ms: Date.now() - startTime
      };

      // Enregistrer l'audit même en cas d'erreur pour le debugging
      try {
        const errorContext: ReconciliationContext = {
          ci_id: request.ci_id,
          class_id: 0, // Unknown class due to error
          source: request.source,
          timestamp: new Date(),
          dry_run: request.dry_run || false,
          policies: []
        };
        await this.auditService.recordReconciliationAudit(errorResult, errorContext);
      } catch (auditError) {
        console.warn('Failed to record error reconciliation audit:', auditError);
      }

      return errorResult;
    }
  }

  /**
   * Réconcilie un attribut spécifique
   */
  private async reconcileAttribute(
    attributeName: string,
    currentValue: any,
    newValue: any,
    request: ReconcileRequest,
    context: ReconciliationContext
  ): Promise<ReconciliationDecision> {
    // Trouver la politique pour cet attribut
    const policy = context.policies.find(p => p.attribute_name === attributeName);
    const strategy = policy?.strategy || 'source_priority';

    const decision: ReconciliationDecision = {
      attribute_name: attributeName,
      old_value: currentValue,
      new_value: newValue,
      source: request.source,
      strategy,
      applied: false,
      reason: '',
      metadata: {
        source_priority: request.source_priority || 0,
        timestamp: new Date(),
        confidence: 1.0
      }
    };

    // Appliquer la stratégie appropriée
    switch (strategy) {
      case 'always':
        return this.applyAlwaysStrategy(decision);
      
      case 'if_null':
        return this.applyIfNullStrategy(decision);
      
      case 'if_changed':
        return this.applyIfChangedStrategy(decision);
      
      case 'never':
        return this.applyNeverStrategy(decision);
      
      case 'merge':
        return this.applyMergeStrategy(decision, policy?.merge_config);
      
      case 'latest':
        return this.applyLatestStrategy(decision);
      
      case 'source_priority':
        return this.applySourcePriorityStrategy(decision, policy, request.source_priority);
      
      default:
        decision.reason = `Unknown strategy: ${strategy}`;
        return decision;
    }
  }

  /**
   * Stratégie 'always' - Toujours remplacer
   */
  private applyAlwaysStrategy(decision: ReconciliationDecision): ReconciliationDecision {
    decision.applied = true;
    decision.reason = 'Always replace strategy applied';
    return decision;
  }

  /**
   * Stratégie 'if_null' - Remplacer seulement si null/vide
   */
  private applyIfNullStrategy(decision: ReconciliationDecision): ReconciliationDecision {
    const isNull = decision.old_value === null || 
                   decision.old_value === undefined || 
                   decision.old_value === '';

    if (isNull) {
      decision.applied = true;
      decision.reason = 'Replaced null/empty value';
    } else {
      decision.applied = false;
      decision.reason = 'Current value is not null/empty';
    }
    
    return decision;
  }

  /**
   * Stratégie 'if_changed' - Remplacer seulement si différent
   */
  private applyIfChangedStrategy(decision: ReconciliationDecision): ReconciliationDecision {
    const hasChanged = !this.deepEquals(decision.old_value, decision.new_value);

    if (hasChanged) {
      decision.applied = true;
      decision.reason = 'Value has changed';
    } else {
      decision.applied = false;
      decision.reason = 'Value unchanged';
    }
    
    return decision;
  }

  /**
   * Stratégie 'never' - Ne jamais remplacer
   */
  private applyNeverStrategy(decision: ReconciliationDecision): ReconciliationDecision {
    decision.applied = false;
    decision.reason = 'Protected attribute (never strategy)';
    return decision;
  }

  /**
   * Stratégie 'merge' - Merger les valeurs (arrays/objets)
   */
  private applyMergeStrategy(
    decision: ReconciliationDecision, 
    mergeConfig?: MergeConfig
  ): ReconciliationDecision {
    if (!mergeConfig) {
      decision.applied = false;
      decision.reason = 'No merge configuration found';
      return decision;
    }

    try {
      const merged = this.mergeValues(
        decision.old_value,
        decision.new_value,
        mergeConfig
      );

      decision.new_value = merged;
      decision.applied = true;
      decision.reason = 'Values merged successfully';
    } catch (error) {
      decision.applied = false;
      decision.reason = `Merge failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }

    return decision;
  }

  /**
   * Stratégie 'latest' - Valeur la plus récente
   */
  private applyLatestStrategy(decision: ReconciliationDecision): ReconciliationDecision {
    // Pour cette implémentation, on considère que la nouvelle valeur est plus récente
    decision.applied = true;
    decision.reason = 'Latest value applied';
    return decision;
  }

  /**
   * Stratégie 'source_priority' - Basé sur priorité des sources
   */
  private applySourcePriorityStrategy(
    decision: ReconciliationDecision,
    policy?: IREReconciliationPolicy,
    requestPriority?: number
  ): ReconciliationDecision {
    if (!policy?.source_priorities) {
      decision.applied = true;
      decision.reason = 'No source priorities defined, defaulting to replace';
      return decision;
    }

    const sourcePriority = policy.source_priorities[decision.source];
    const currentPriority = requestPriority || sourcePriority || 0;

    // Pour simplifier, on accepte si la priorité est définie
    if (currentPriority > 0) {
      decision.applied = true;
      decision.reason = `Source priority ${currentPriority} allows update`;
      decision.metadata!.source_priority = currentPriority;
    } else {
      decision.applied = false;
      decision.reason = 'Source priority too low or undefined';
    }

    return decision;
  }

  /**
   * Merge deux valeurs selon la configuration
   */
  private mergeValues(oldValue: any, newValue: any, config: MergeConfig): any {
    // Si l'une des valeurs est null/undefined
    if (oldValue === null || oldValue === undefined) return newValue;
    if (newValue === null || newValue === undefined) return oldValue;

    // Merge d'arrays
    if (Array.isArray(oldValue) && Array.isArray(newValue)) {
      return this.mergeArrays(oldValue, newValue, config);
    }

    // Merge d'objets
    if (typeof oldValue === 'object' && typeof newValue === 'object') {
      return this.mergeObjects(oldValue, newValue, config);
    }

    // Pour les valeurs primitives, appliquer la stratégie de conflit
    switch (config.conflict_resolution) {
      case 'source': return newValue;
      case 'target': return oldValue;
      case 'latest': return newValue; // On considère la nouvelle valeur comme plus récente
      case 'error': throw new Error(`Conflict between values: ${oldValue} vs ${newValue}`);
      default: return newValue;
    }
  }

  /**
   * Merge deux arrays selon la configuration
   */
  private mergeArrays(oldArray: any[], newArray: any[], config: MergeConfig): any[] {
    let result: any[];

    switch (config.array_strategy) {
      case 'union':
        result = [...oldArray, ...newArray];
        break;
      case 'intersection':
        result = oldArray.filter(item => newArray.includes(item));
        break;
      case 'source_wins':
        result = newArray;
        break;
      case 'target_wins':
        result = oldArray;
        break;
      default:
        result = [...oldArray, ...newArray];
    }

    // Déduplication si demandée
    if (config.deduplicate) {
      result = [...new Set(result)];
    }

    // Limitation du nombre d'éléments si spécifiée
    if (config.max_items && result.length > config.max_items) {
      result = result.slice(0, config.max_items);
    }

    return result;
  }

  /**
   * Merge deux objets selon la configuration
   */
  private mergeObjects(oldObj: Record<string, any>, newObj: Record<string, any>, config: MergeConfig): Record<string, any> {
    switch (config.object_strategy) {
      case 'merge_recursive':
        // Deep merge with recursive logic
        return this.deepMerge(oldObj, newObj);
      case 'source_wins':
        return newObj;
      case 'target_wins':
        return oldObj;
      default:
        return this.deepMerge(oldObj, newObj);
    }
  }

  /**
   * Deep merge de deux objets
   */
  private deepMerge(target: Record<string, any>, source: Record<string, any>): Record<string, any> {
    const result = { ...target };
    
    for (const key in source) {
      if (source.hasOwnProperty(key)) {
        if (typeof source[key] === 'object' && source[key] !== null && !Array.isArray(source[key]) &&
            typeof target[key] === 'object' && target[key] !== null && !Array.isArray(target[key])) {
          // Recursive merge for nested objects
          result[key] = this.deepMerge(target[key], source[key]);
        } else {
          // Simple assignment for primitive values and arrays
          result[key] = source[key];
        }
      }
    }
    
    return result;
  }

  /**
   * Applique les changements à la base de données
   */
  private async applyChanges(
    ciId: string,
    changes: Record<string, any>,
    context: ReconciliationContext
  ): Promise<void> {
    // Format the changes for CIModel.update
    // The CIModel expects attributes as a flat object where keys are attribute names
    if (Object.keys(changes).length > 0) {
      await CIModel.update(parseInt(ciId), { attributes: changes });
    }
  }

  /**
   * Obtient la stratégie pour un attribut donné
   */
  private getStrategyForAttribute(
    attributeName: string, 
    policies: IREReconciliationPolicy[]
  ): ReconciliationStrategy {
    const policy = policies.find(p => p.attribute_name === attributeName);
    return policy?.strategy || 'source_priority';
  }

  /**
   * Comparaison profonde de deux valeurs
   */
  private deepEquals(a: any, b: any): boolean {
    if (a === b) return true;
    
    if (a instanceof Date && b instanceof Date) {
      return a.getTime() === b.getTime();
    }
    
    if (!a || !b || (typeof a !== 'object' && typeof b !== 'object')) {
      return a === b;
    }
    
    if (a === null || a === undefined || b === null || b === undefined) {
      return false;
    }
    
    if (a.prototype !== b.prototype) return false;
    
    let keys = Object.keys(a);
    if (keys.length !== Object.keys(b).length) {
      return false;
    }
    
    return keys.every(k => this.deepEquals(a[k], b[k]));
  }

  /**
   * Charge les politiques de réconciliation pour un CI
   */
  async loadPoliciesForCI(ciId: string): Promise<IREReconciliationPolicy[]> {
    const ci = await CIModel.findById(parseInt(ciId));
    if (!ci) {
      throw new Error(`CI with ID ${ciId} not found`);
    }

    return await this.policyModel.findByClassId(parseInt(ci.class_id));
  }

  /**
   * Statistiques de réconciliation
   */
  async getReconciliationStats(): Promise<Record<string, any>> {
    const strategyStats = await this.policyModel.countByStrategy();
    
    return {
      policies_by_strategy: strategyStats,
      total_policies: Object.values(strategyStats).reduce((sum, count) => sum + count, 0)
    };
  }

  /**
   * Réconcilie plusieurs CIs en batch avec audit centralisé
   */
  async reconcileBatch(
    requests: ReconcileRequest[],
    options?: {
      continue_on_error?: boolean;
      max_concurrent?: number;
    }
  ): Promise<{ 
    results: ReconciliationResult[];
    summary: {
      total: number;
      successful: number;
      failed: number;
      total_changes: number;
      total_conflicts: number;
    }
  }> {
    const maxConcurrent = options?.max_concurrent || 10;
    const continueOnError = options?.continue_on_error !== false;

    const results: ReconciliationResult[] = [];
    const batches = this.chunkArray(requests, maxConcurrent);

    for (const batch of batches) {
      const batchPromises = batch.map(async (request) => {
        try {
          return await this.reconcile(request);
        } catch (error) {
          if (!continueOnError) throw error;
          return {
            success: false,
            ci_id: request.ci_id,
            decisions: [],
            conflicts: [],
            changes_applied: {},
            error: error instanceof Error ? error.message : 'Unknown error',
            processing_time_ms: 0
          } as ReconciliationResult;
        }
      });

      if (continueOnError) {
        const batchResults = await Promise.allSettled(batchPromises);
        results.push(...batchResults.map(r => 
          r.status === 'fulfilled' ? r.value : {
            success: false,
            ci_id: 'unknown',
            decisions: [],
            conflicts: [],
            changes_applied: {},
            error: 'Promise rejected',
            processing_time_ms: 0
          } as ReconciliationResult
        ));
      } else {
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);
      }
    }

    // Calculer les statistiques
    const summary = {
      total: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      total_changes: results.reduce((sum, r) => sum + Object.keys(r.changes_applied).length, 0),
      total_conflicts: results.reduce((sum, r) => sum + r.conflicts.length, 0)
    };

    return { results, summary };
  }

  /**
   * Obtient l'historique d'audit de réconciliation pour un CI
   */
  async getReconciliationHistory(
    ciId: string,
    limit: number = 50,
    offset: number = 0
  ) {
    return await this.auditService.getReconciliationAuditHistory({
      ci_id: ciId,
      limit,
      offset
    });
  }

  /**
   * Obtient les statistiques d'audit de réconciliation
   */
  async getAuditStats(fromDate?: Date, toDate?: Date) {
    return await this.auditService.getReconciliationAuditStats(fromDate, toDate);
  }

  /**
   * Valide une politique de réconciliation
   */
  validateReconciliationPolicy(policy: {
    strategy: ReconciliationStrategy;
    source_priorities?: Record<string, number>;
    merge_config?: MergeConfig;
  }): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validation des stratégies
    const validStrategies: ReconciliationStrategy[] = [
      'always', 'if_null', 'if_changed', 'never', 'merge', 'latest', 'source_priority'
    ];
    if (!validStrategies.includes(policy.strategy)) {
      errors.push(`Invalid strategy: ${policy.strategy}`);
    }

    // Validation des priorités de sources pour la stratégie source_priority
    if (policy.strategy === 'source_priority') {
      if (!policy.source_priorities || Object.keys(policy.source_priorities).length === 0) {
        errors.push('source_priority strategy requires source_priorities configuration');
      } else {
        for (const [source, priority] of Object.entries(policy.source_priorities)) {
          if (typeof priority !== 'number' || priority < 0) {
            errors.push(`Invalid priority for source '${source}': must be a positive number`);
          }
        }
      }
    }

    // Validation de la configuration de merge
    if (policy.strategy === 'merge' && policy.merge_config) {
      const config = policy.merge_config;
      
      if (config.array_strategy && !['union', 'intersection', 'source_wins', 'target_wins'].includes(config.array_strategy)) {
        errors.push(`Invalid array_strategy: ${config.array_strategy}`);
      }
      
      if (config.object_strategy && !['merge_recursive', 'source_wins', 'target_wins'].includes(config.object_strategy)) {
        errors.push(`Invalid object_strategy: ${config.object_strategy}`);
      }
      
      if (config.conflict_resolution && !['source', 'target', 'latest', 'error'].includes(config.conflict_resolution)) {
        errors.push(`Invalid conflict_resolution: ${config.conflict_resolution}`);
      }
      
      if (config.max_items !== undefined && (typeof config.max_items !== 'number' || config.max_items < 1)) {
        errors.push('max_items must be a positive number');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Divise un tableau en chunks de taille donnée
   */
  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }
}