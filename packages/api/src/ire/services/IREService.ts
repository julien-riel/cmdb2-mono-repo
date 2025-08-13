/**
 * Service principal IRE orchestrant l'identification et la réconciliation
 */

import { PoolClient } from 'pg';
import { DatabaseConnection } from '../../config/database';
import { IdentityService } from './IdentityService';
import { ReconciliationService } from './ReconciliationService';
import { AliasService } from './AliasService';
import { HistoryService } from '../../services/HistoryService';
import { logger } from '../../config/logger';

import {
  IREUpsertRequest,
  IRECompleteResult,
  IREOperationContext,
  IREDiff,
  IREIdentifierInfo,
  IREDecisionInfo
} from '../types/upsert';
import {
  IdentifyRequest,
  IdentificationResult,
  CIIdentifierCreateRequest
} from '../types/identity';
import {
  ReconcileRequest,
  ReconciliationResult
} from '../types/reconciliation';
import { CIService } from '../../services/CIService';
import { CICreateRequest } from '../../types/ci';
import { HistoryOperation } from '../../types/history';

export class IREService {
  private identityService: IdentityService;
  private reconciliationService: ReconciliationService;
  private aliasService: AliasService;
  private historyService: HistoryService;

  constructor(private db: DatabaseConnection) {
    this.identityService = new IdentityService(db);
    this.reconciliationService = new ReconciliationService(db.getPool());
    this.aliasService = new AliasService(db);
    this.historyService = new HistoryService(db);
  }

  /**
   * Effectue un upsert complet avec identification ET réconciliation
   */
  async completeUpsert(request: IREUpsertRequest): Promise<IRECompleteResult> {
    const startTime = performance.now();
    const client = await this.db.getPool().connect();

    try {
      await client.query('BEGIN');

      const context: IREOperationContext = {
        source: request.source || 'api',
        user: request.user || 'system',
        request_id: request.request_id || `ire_${Date.now()}`,
        dry_run: request.dry_run || false,
        operation_id: `${request.request_id || 'ire'}_${Date.now()}`
      };

      logger.info('Starting complete IRE upsert operation', {
        context,
        class_id: request.class_id,
        dry_run: request.dry_run
      });

      // Étape 1: Identification
      const identificationResult = await this.performIdentification(request, context);

      let ciId: number;
      let isNewCI = false;
      let identifierInfos: IREIdentifierInfo[] = [];
      let diffs: IREDiff[] = [];
      let reconciliationDecisions: IREDecisionInfo[] = [];

      if (identificationResult.success && identificationResult.ci_id) {
        // CI existant trouvé
        ciId = identificationResult.ci_id;
        
        // Étape 2: Réconciliation des données
        const reconciliationResult = await this.performReconciliation(
          ciId,
          request,
          context,
          client
        );

        diffs = this.convertReconciliationToDiffs(reconciliationResult);
        reconciliationDecisions = this.convertToDecisionInfo(reconciliationResult);

        // Gestion des identifiants existants
        identifierInfos = await this.manageExistingIdentifiers(
          ciId,
          identificationResult,
          context
        );

      } else {
        // Nouveau CI à créer
        const newCIResult = await this.createNewCI(request, context, client);
        ciId = newCIResult.ci_id;
        isNewCI = true;

        // Création des identifiants pour le nouveau CI
        if (identificationResult.rule_applied) {
          identifierInfos = await this.createNewIdentifiers(
            ciId,
            identificationResult,
            request,
            context
          );
        }

        // Pour un nouveau CI, tous les attributs sont des "ajouts"
        diffs = this.createNewCIDiffs(request);
      }

      // Étape 3: Historisation des changements
      if (!context.dry_run && (diffs.length > 0 || isNewCI)) {
        await this.recordHistory(ciId, isNewCI, diffs, reconciliationDecisions, context);
      }

      if (!context.dry_run) {
        await client.query('COMMIT');
      } else {
        await client.query('ROLLBACK');
      }

      const processingTime = performance.now() - startTime;

      // Construction du résultat complet
      const result: IRECompleteResult = {
        success: true,
        ci_id: ciId,
        is_new_ci: isNewCI,
        diffs_applied: diffs,
        reconciliation_decisions: reconciliationDecisions,
        identifiers: identifierInfos,
        identification_result: identificationResult.success ? {
          rule_applied: identificationResult.rule_applied?.name,
          confidence_score: identificationResult.confidence_score,
          ambiguous_matches: identificationResult.ambiguous_matches?.length || 0
        } : undefined,
        dry_run_mode: context.dry_run,
        warnings: identificationResult.suggestions || [],
        processing_time_ms: Math.round(processingTime)
      };

      logger.info('Complete IRE upsert operation finished', {
        context,
        success: true,
        ci_id: ciId,
        is_new_ci: isNewCI,
        diffs_count: diffs.length,
        decisions_count: reconciliationDecisions.length,
        processing_time_ms: Math.round(processingTime)
      });

      return result;

    } catch (error) {
      await client.query('ROLLBACK');
      
      const processingTime = performance.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Complete IRE upsert operation failed', {
        error: errorMessage,
        request,
        processing_time_ms: Math.round(processingTime)
      });

      throw new Error(`IRE upsert failed: ${errorMessage}`);
      
    } finally {
      client.release();
    }
  }

  /**
   * Effectue l'identification
   */
  private async performIdentification(
    request: IREUpsertRequest,
    context: IREOperationContext
  ): Promise<IdentificationResult> {
    const identifyRequest: IdentifyRequest = {
      class_id: request.class_id,
      attributes: request.attributes,
      scope: request.scope,
      scope_value: request.scope_value,
      source: context.source,
      strict_mode: request.strict_mode
    };

    return await this.identityService.identify(identifyRequest);
  }

  /**
   * Effectue la réconciliation
   */
  private async performReconciliation(
    ciId: number,
    request: IREUpsertRequest,
    context: IREOperationContext,
    client: PoolClient
  ): Promise<ReconciliationResult> {
    // Préparer les données à réconcilier
    const reconciliationData: Record<string, any> = {
      ...request.attributes
    };

    // Ajouter les champs système si fournis
    if (request.name) reconciliationData.name = request.name;
    if (request.external_key) reconciliationData.external_key = request.external_key;
    if (request.status) reconciliationData.status = request.status;
    if (request.env_id) reconciliationData.env_id = request.env_id;

    const reconcileRequest: ReconcileRequest = {
      ci_id: ciId.toString(),
      new_data: reconciliationData,
      source: context.source,
      source_priority: request.source_priority,
      dry_run: context.dry_run
    };

    return await this.reconciliationService.reconcile(reconcileRequest);
  }

  /**
   * Crée un nouveau CI
   */
  private async createNewCI(
    request: IREUpsertRequest,
    context: IREOperationContext,
    client: PoolClient
  ): Promise<{ ci_id: number }> {
    const createRequest: CICreateRequest = {
      class_id: request.class_id.toString(),
      name: request.name || `Auto-created CI ${Date.now()}`,
      external_key: request.external_key,
      status: request.status,
      env_id: request.env_id?.toString(),
      attributes: request.attributes
    };

    if (context.dry_run) {
      // En dry-run, retourner un ID fictif
      return { ci_id: -1 };
    }

    const newCI = await CIService.create(createRequest);
    return { ci_id: parseInt(newCI.ci_id) };
  }

  /**
   * Gère les identifiants existants
   */
  private async manageExistingIdentifiers(
    ciId: number,
    identificationResult: IdentificationResult,
    context: IREOperationContext
  ): Promise<IREIdentifierInfo[]> {
    const existingIdentifiers = await this.aliasService.findByCIId(ciId, true);
    
    return existingIdentifiers.map(id => ({
      identifier_id: id.identifier_id,
      rule_id: id.rule_id,
      rule_name: identificationResult.rule_applied?.name || 'unknown',
      identifier_value: id.identifier_value,
      normalized_value: id.normalized_value,
      is_new: false,
      was_updated: false
    }));
  }

  /**
   * Crée de nouveaux identifiants
   */
  private async createNewIdentifiers(
    ciId: number,
    identificationResult: IdentificationResult,
    request: IREUpsertRequest,
    context: IREOperationContext
  ): Promise<IREIdentifierInfo[]> {
    if (!identificationResult.rule_applied || context.dry_run) {
      return [];
    }

    const identifierRequest: CIIdentifierCreateRequest = {
      ci_id: ciId,
      rule_id: identificationResult.rule_applied.rule_id,
      identifier_value: this.buildIdentifierValue(
        identificationResult.rule_applied.attributes,
        request.attributes
      ),
      normalized_value: this.buildNormalizedValue(
        identificationResult.rule_applied.attributes,
        request.attributes,
        identificationResult.rule_applied.normalizers
      ),
      source_data: request.attributes
    };

    const newIdentifier = await this.aliasService.registerIdentifier(
      identifierRequest,
      context
    );

    return [{
      identifier_id: newIdentifier.identifier_id,
      rule_id: newIdentifier.rule_id,
      rule_name: identificationResult.rule_applied.name,
      identifier_value: newIdentifier.identifier_value,
      normalized_value: newIdentifier.normalized_value,
      is_new: true,
      was_updated: false
    }];
  }

  /**
   * Enregistre dans l'historique
   */
  private async recordHistory(
    ciId: number,
    isNewCI: boolean,
    diffs: IREDiff[],
    decisions: IREDecisionInfo[],
    context: IREOperationContext
  ): Promise<void> {
    const historyContext = {
      user_name: context.user,
      source: context.source,
      request_id: context.request_id,
      operation_id: context.operation_id,
      metadata: {
        ire_operation: true,
        decisions_count: decisions.length,
        source_priority: context.source_priority
      }
    };

    if (isNewCI) {
      // Enregistrer la création du CI
      const newValues: Record<string, any> = {};
      diffs.forEach(diff => {
        if (diff.operation === 'create') {
          newValues[diff.attribute_name] = diff.new_value;
        }
      });

      await this.historyService.recordCIHistory(
        ciId,
        HistoryOperation.CREATE,
        null,
        newValues,
        historyContext
      );
    } else {
      // Enregistrer les modifications
      const oldValues: Record<string, any> = {};
      const newValues: Record<string, any> = {};

      diffs.forEach(diff => {
        if (diff.operation === 'update') {
          oldValues[diff.attribute_name] = diff.old_value;
          newValues[diff.attribute_name] = diff.new_value;
        }
      });

      if (Object.keys(newValues).length > 0) {
        await this.historyService.recordCIHistory(
          ciId,
          HistoryOperation.UPDATE,
          oldValues,
          newValues,
          historyContext
        );
      }
    }
  }

  /**
   * Convertit les résultats de réconciliation en diffs
   */
  private convertReconciliationToDiffs(result: ReconciliationResult): IREDiff[] {
    return result.decisions
      .filter(decision => decision.applied && decision.new_value !== decision.old_value)
      .map(decision => ({
        attribute_name: decision.attribute_name,
        operation: decision.old_value === null || decision.old_value === undefined ? 'create' : 'update',
        old_value: decision.old_value,
        new_value: decision.new_value,
        source: decision.source,
        strategy: decision.strategy,
        reason: decision.reason
      }));
  }

  /**
   * Convertit les résultats de réconciliation en infos de décision
   */
  private convertToDecisionInfo(result: ReconciliationResult): IREDecisionInfo[] {
    return result.decisions.map(decision => ({
      attribute_name: decision.attribute_name,
      strategy: decision.strategy,
      applied: decision.applied,
      reason: decision.reason,
      source: decision.source,
      old_value: decision.old_value,
      new_value: decision.new_value,
      source_priority: decision.metadata?.source_priority,
      confidence: decision.metadata?.confidence
    }));
  }

  /**
   * Crée les diffs pour un nouveau CI
   */
  private createNewCIDiffs(request: IREUpsertRequest): IREDiff[] {
    const diffs: IREDiff[] = [];

    // Attributs
    if (request.attributes) {
      for (const [name, value] of Object.entries(request.attributes)) {
        diffs.push({
          attribute_name: name,
          operation: 'create',
          old_value: null,
          new_value: value,
          source: request.source || 'api',
          strategy: 'always',
          reason: 'New CI creation'
        });
      }
    }

    // Champs système
    if (request.name) {
      diffs.push({
        attribute_name: 'name',
        operation: 'create',
        old_value: null,
        new_value: request.name,
        source: request.source || 'api',
        strategy: 'always',
        reason: 'New CI creation'
      });
    }

    return diffs;
  }

  /**
   * Construit la valeur d'identifiant composite
   */
  private buildIdentifierValue(attributes: string[], values: Record<string, any>): string {
    return attributes
      .map(attr => String(values[attr] || ''))
      .join('|');
  }

  /**
   * Construit la valeur normalisée
   */
  private buildNormalizedValue(
    attributes: string[], 
    values: Record<string, any>, 
    normalizers: any
  ): string {
    const { applyNormalizers } = require('../utils/normalizers');
    
    const ruleAttributes: Record<string, any> = {};
    for (const attr of attributes) {
      ruleAttributes[attr] = values[attr];
    }

    const normalizedValues = applyNormalizers(ruleAttributes, normalizers);
    
    return attributes
      .map(attr => String(normalizedValues[attr] || ''))
      .join('|');
  }
}