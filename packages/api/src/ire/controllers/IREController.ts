/**
 * Contrôleur IRE pour les endpoints d'identification et réconciliation
 */

import { Request, Response } from 'express';
import { APIResponse } from '../../types';
import { AuthenticatedRequest } from '../../types/auth';
import { logger } from '../../config/logger';
import { ApiResponseHelper } from '../../utils/apiResponse';
import { getDb } from '../../config/database';

import { IdentityService } from '../services/IdentityService';
import { AliasService } from '../services/AliasService';
import { IREService } from '../services/IREService';
import { CIService } from '../../services/CIService';
import { 
  IREUpsertRequest, 
  IREUpsertResult, 
  IREValidationRequest, 
  IREValidationResult,
  UpsertCIInfo,
  UpsertIdentifierInfo,
  UpsertDiff,
  IRECompleteResult
} from '../types/upsert';
import { IdentifyRequest, IdentificationResult, CIIdentifierCreateRequest } from '../types/identity';
import { CICreateRequest } from '../../types/ci';

export class IREController {
  /**
   * POST /api/ire/upsert
   * Effectue un upsert complet d'un CI avec identification ET réconciliation
   */
  static async upsert(req: AuthenticatedRequest, res: Response): Promise<void> {
    const startTime = performance.now();
    
    try {
      const request: IREUpsertRequest = req.body;
      
      // Enrichir la requête avec le contexte d'authentification
      request.user = req.user?.name || 'anonymous';
      request.request_id = req.headers['x-request-id'] as string || `req_${Date.now()}`;
      
      // Utiliser le nouveau IREService pour l'upsert complet
      const ireService = new IREService(getDb());
      
      logger.info('Starting complete IRE upsert operation', {
        user: request.user,
        request_id: request.request_id,
        class_id: request.class_id,
        dry_run: request.dry_run,
        source: request.source
      });

      const result: IRECompleteResult = await ireService.completeUpsert(request);

      const processingTime = performance.now() - startTime;
      logger.info('Complete IRE upsert operation completed', {
        user: request.user,
        request_id: request.request_id,
        success: result.success,
        processing_time_ms: processingTime,
        ci_id: result.ci_id,
        is_new_ci: result.is_new_ci,
        diffs_count: result.diffs_applied.length,
        decisions_count: result.reconciliation_decisions.length
      });

      const response: APIResponse<IRECompleteResult> = {
        success: true,
        data: result,
        message: `CI ${result.is_new_ci ? 'created' : 'updated'} successfully with ${result.diffs_applied.length} changes applied`,
        meta: {
          processing_time_ms: Math.round(processingTime),
          dry_run: request.dry_run,
          decisions_count: result.reconciliation_decisions.length,
          identifiers_count: result.identifiers.length
        }
      };

      res.json(response);

    } catch (error) {
      const processingTime = performance.now() - startTime;
      const message = error instanceof Error ? error.message : 'Unknown upsert error';
      
      logger.error('Complete IRE upsert operation failed', {
        error: message,
        processing_time_ms: processingTime,
        request_body: req.body
      });

      const response: APIResponse = {
        success: false,
        message: 'Complete upsert operation failed',
        errors: [message],
        meta: {
          processing_time_ms: Math.round(processingTime)
        }
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/ire/upsert-legacy
   * Effectue un upsert d'un CI avec identification seulement (legacy endpoint)
   */
  static async upsertLegacy(req: AuthenticatedRequest, res: Response): Promise<void> {
    const startTime = performance.now();
    
    try {
      const request: IREUpsertRequest = req.body;
      
      // Services requis
      const identityService = new IdentityService(getDb());
      const aliasService = new AliasService(getDb());

      // Contexte d'opération
      const operationContext = {
        source: request.source || 'api',
        user: req.user?.name || 'anonymous',
        request_id: req.headers['x-request-id'] as string || `req_${Date.now()}`,
        dry_run: request.dry_run || false
      };

      logger.info('Starting IRE upsert operation', {
        context: operationContext,
        class_id: request.class_id,
        dry_run: request.dry_run
      });

      // Étape 1: Identification
      const identifyRequest: IdentifyRequest = {
        class_id: request.class_id,
        attributes: request.attributes,
        scope: request.scope,
        scope_value: request.scope_value,
        source: operationContext.source,
        strict_mode: request.strict_mode
      };

      const identificationResult: IdentificationResult = await identityService.identify(identifyRequest);

      let ciInfo: UpsertCIInfo;
      let identifierInfos: UpsertIdentifierInfo[] = [];
      let diffs: UpsertDiff[] = [];

      if (identificationResult.success && identificationResult.ci_id) {
        // CI trouvé - mise à jour si nécessaire
        ciInfo = await IREController.handleExistingCI(
          identificationResult.ci_id,
          request,
          operationContext
        );
        
        // Identifiants existants
        const existingIdentifiers = await aliasService.findByCIId(identificationResult.ci_id, true);
        identifierInfos = existingIdentifiers.map(id => ({
          identifier_id: id.identifier_id,
          rule_id: id.rule_id,
          rule_name: identificationResult.rule_applied?.name || 'unknown',
          identifier_value: id.identifier_value,
          normalized_value: id.normalized_value,
          is_new: false,
          was_updated: false
        }));

      } else {
        // CI non trouvé - création
        ciInfo = await IREController.handleNewCI(
          request,
          operationContext
        );

        // Création des identifiants pour le nouveau CI
        if (identificationResult.rule_applied && !request.dry_run) {
          const identifierRequest: CIIdentifierCreateRequest = {
            ci_id: ciInfo.ci_id,
            rule_id: identificationResult.rule_applied.rule_id,
            identifier_value: IREController.buildIdentifierValue(
              identificationResult.rule_applied.attributes,
              request.attributes
            ),
            normalized_value: IREController.buildNormalizedValue(
              identificationResult.rule_applied.attributes,
              request.attributes,
              identificationResult.rule_applied.normalizers
            ),
            source_data: request.attributes
          };

          const newIdentifier = await aliasService.registerIdentifier(
            identifierRequest,
            operationContext
          );

          identifierInfos.push({
            identifier_id: newIdentifier.identifier_id,
            rule_id: newIdentifier.rule_id,
            rule_name: identificationResult.rule_applied.name,
            identifier_value: newIdentifier.identifier_value,
            normalized_value: newIdentifier.normalized_value,
            is_new: true,
            was_updated: false
          });
        }
      }

      // Construction du résultat
      const result: IREUpsertResult = {
        success: true,
        ci_info: ciInfo,
        identifiers: identifierInfos,
        diffs: diffs,
        identification_result: identificationResult.success ? {
          rule_applied: identificationResult.rule_applied?.name,
          confidence_score: identificationResult.confidence_score,
          ambiguous_matches: identificationResult.ambiguous_matches?.length || 0
        } : undefined,
        dry_run_mode: request.dry_run,
        warnings: identificationResult.suggestions || []
      };

      const processingTime = performance.now() - startTime;
      logger.info('IRE upsert operation completed', {
        context: operationContext,
        success: true,
        processing_time_ms: processingTime,
        ci_id: ciInfo.ci_id,
        is_new_ci: ciInfo.is_new
      });

      const response: APIResponse<IREUpsertResult> = {
        success: true,
        data: result,
        message: `CI ${ciInfo.is_new ? 'created' : 'updated'} successfully`,
        meta: {
          processing_time_ms: Math.round(processingTime),
          dry_run: request.dry_run
        }
      };

      res.json(response);

    } catch (error) {
      const processingTime = performance.now() - startTime;
      const message = error instanceof Error ? error.message : 'Unknown upsert error';
      
      logger.error('IRE upsert operation failed', {
        error: message,
        processing_time_ms: processingTime,
        request_body: req.body
      });

      const response: APIResponse = {
        success: false,
        message: 'Upsert operation failed',
        errors: [message],
        meta: {
          processing_time_ms: Math.round(processingTime)
        }
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/ire/validate
   * Valide une requête sans effectuer de modification
   */
  static async validate(req: AuthenticatedRequest, res: Response): Promise<void> {
    const startTime = performance.now();

    try {
      const request: IREValidationRequest = req.body;

      const identityService = new IdentityService(getDb());

      logger.info('Starting IRE validation', {
        class_id: request.class_id,
        user: req.user?.name
      });

      // Tentative d'identification
      const identifyRequest: IdentifyRequest = {
        class_id: request.class_id,
        attributes: request.attributes,
        scope: request.scope,
        scope_value: request.scope_value,
        source: 'validation',
        strict_mode: true
      };

      const identificationResult = await identityService.identify(identifyRequest);

      // Récupération de toutes les règles applicables pour information
      const ruleModel = identityService['ruleModel']; // Accès privé pour validation
      const allRules = await ruleModel.findActiveRulesForClass(
        request.class_id,
        request.scope,
        request.scope_value
      );

      const applicableRules = allRules.map(rule => {
        const missingAttributes = rule.attributes.filter(attr => 
          request.attributes[attr] === undefined || 
          request.attributes[attr] === null || 
          request.attributes[attr] === ''
        );

        return {
          rule_id: rule.rule_id,
          name: rule.name,
          priority: rule.priority,
          missing_attributes: missingAttributes,
          can_apply: missingAttributes.length === 0
        };
      });

      const result: IREValidationResult = {
        success: identificationResult.success,
        ci_found: identificationResult.success ? {
          ci_id: identificationResult.ci_id!,
          name: 'Found CI', // TODO: récupérer le vrai nom
          confidence_score: identificationResult.confidence_score || 0,
          rule_applied: identificationResult.rule_applied?.name || 'unknown'
        } : undefined,
        applicable_rules: applicableRules,
        validation_errors: identificationResult.success ? [] : [identificationResult.error || 'Validation failed'],
        suggestions: identificationResult.suggestions
      };

      const processingTime = performance.now() - startTime;
      
      const response: APIResponse<IREValidationResult> = {
        success: true,
        data: result,
        message: 'Validation completed',
        meta: {
          processing_time_ms: Math.round(processingTime)
        }
      };

      res.json(response);

    } catch (error) {
      const processingTime = performance.now() - startTime;
      const message = error instanceof Error ? error.message : 'Unknown validation error';
      
      logger.error('IRE validation failed', {
        error: message,
        processing_time_ms: processingTime
      });

      const response: APIResponse = {
        success: false,
        message: 'Validation failed',
        errors: [message],
        meta: {
          processing_time_ms: Math.round(processingTime)
        }
      };

      res.status(500).json(response);
    }
  }

  /**
   * Gère la mise à jour d'un CI existant
   */
  private static async handleExistingCI(
    ciId: number,
    request: IREUpsertRequest,
    context: { source: string; user: string; request_id: string; dry_run: boolean }
  ): Promise<UpsertCIInfo> {
    // Récupérer le CI existant
    const existingCI = await CIService.getById(ciId.toString());
    if (!existingCI) {
      throw new Error(`CI ${ciId} not found`);
    }

    // Préparer les mises à jour
    const updates: any = {};
    if (request.name && request.name !== existingCI.name) {
      updates.name = request.name;
    }
    if (request.external_key && request.external_key !== existingCI.external_key) {
      updates.external_key = request.external_key;
    }
    if (request.status && request.status !== existingCI.status) {
      updates.status = request.status;
    }
    if (request.env_id && request.env_id !== parseInt(existingCI.env_id || '0')) {
      updates.env_id = request.env_id.toString();
    }

    // Mise à jour des attributs si fournis
    if (request.attributes && Object.keys(request.attributes).length > 0) {
      updates.attributes = request.attributes;
    }

    let updatedCI = existingCI;

    // Appliquer les mises à jour si nécessaire et si pas en dry-run
    if (Object.keys(updates).length > 0 && !context.dry_run) {
      updatedCI = await CIService.update(ciId.toString(), updates);
    }

    return {
      ci_id: ciId,
      name: updatedCI.name,
      class_id: parseInt(updatedCI.class_id),
      class_name: existingCI.class_name || 'Unknown',
      status: updatedCI.status,
      is_new: false,
      previous_values: Object.keys(updates).length > 0 ? {
        name: existingCI.name,
        external_key: existingCI.external_key,
        status: existingCI.status,
        env_id: request.env_id
      } : undefined,
      updated_attributes: Object.keys(updates)
    };
  }

  /**
   * Gère la création d'un nouveau CI
   */
  private static async handleNewCI(
    request: IREUpsertRequest,
    context: { source: string; user: string; request_id: string; dry_run: boolean }
  ): Promise<UpsertCIInfo> {
    const createRequest: CICreateRequest = {
      class_id: request.class_id.toString(),
      name: request.name || `Auto-created CI ${Date.now()}`,
      external_key: request.external_key,
      status: request.status,
      env_id: request.env_id?.toString(),
      attributes: request.attributes
    };

    let newCI: any;

    if (context.dry_run) {
      // En dry-run, simuler la création
      newCI = {
        ci_id: -1, // ID fictif pour dry-run
        name: createRequest.name,
        class_id: request.class_id,
        class_name: 'Unknown', // Sera résolu en production
        status: createRequest.status || 'active',
        external_key: createRequest.external_key,
        env_id: request.env_id
      };
    } else {
      // Création réelle
      newCI = await CIService.create(createRequest);
    }

    return {
      ci_id: newCI.ci_id,
      name: newCI.name,
      class_id: newCI.class_id,
      class_name: newCI.class_name || 'Unknown',
      status: newCI.status,
      is_new: true
    };
  }

  /**
   * Construit la valeur d'identifiant composite
   */
  private static buildIdentifierValue(attributes: string[], values: Record<string, any>): string {
    return attributes
      .map(attr => String(values[attr] || ''))
      .join('|');
  }

  /**
   * Construit la valeur normalisée
   */
  private static buildNormalizedValue(
    attributes: string[], 
    values: Record<string, any>, 
    normalizers: any
  ): string {
    // Import des normalizers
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

  /**
   * GET /api/ire/metrics
   * Récupère les métriques sur les opérations de réconciliation
   */
  static async getMetrics(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { from_date, to_date, source, class_id } = req.query;
      
      const ireService = new IREService(getDb());
      
      // Récupérer les métriques de réconciliation depuis l'audit service
      const auditService = ireService['reconciliationService']['auditService'];
      
      const startDate = from_date ? new Date(from_date as string) : new Date(Date.now() - 24 * 60 * 60 * 1000); // 24h par défaut
      const endDate = to_date ? new Date(to_date as string) : new Date();
      
      const metrics = await auditService.getReconciliationAuditStats(startDate, endDate);

      const response: APIResponse<typeof metrics> = {
        success: true,
        data: metrics,
        message: 'IRE metrics retrieved successfully',
        meta: {
          period: {
            from: startDate.toISOString(),
            to: endDate.toISOString()
          },
          filters: {
            source: source || null,
            class_id: class_id || null
          }
        }
      };

      res.json(response);

    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to retrieve metrics';
      
      logger.error('IRE metrics retrieval failed', {
        error: message,
        query: req.query
      });

      const response: APIResponse = {
        success: false,
        message: 'Failed to retrieve IRE metrics',
        errors: [message]
      };

      res.status(500).json(response);
    }
  }
}