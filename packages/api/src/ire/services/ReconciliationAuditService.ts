/**
 * Service d'audit pour les décisions de réconciliation IRE - Sprint 5
 * Enregistre toutes les décisions et conflits de réconciliation pour audit et debugging
 */

import { Pool, PoolClient } from 'pg';
import { 
  ReconciliationDecision, 
  ReconciliationConflict,
  ReconciliationContext,
  ReconciliationResult 
} from '../types/reconciliation';
import { IREEventModel } from '../models/IREEventModel';
import { DatabaseConnection } from '../../config/database';

export interface ReconciliationAuditEntry {
  audit_id?: number;
  ci_id: string;
  source: string;
  user_name?: string;
  request_id?: string;
  reconciliation_timestamp: Date;
  decisions: ReconciliationDecision[];
  conflicts: ReconciliationConflict[];
  changes_applied: Record<string, any>;
  processing_time_ms: number;
  success: boolean;
  error_message?: string;
  context_metadata?: Record<string, any>;
  created_at?: Date;
}

export interface ReconciliationAuditQuery {
  ci_id?: string;
  source?: string;
  user_name?: string;
  from_date?: Date;
  to_date?: Date;
  success?: boolean;
  has_conflicts?: boolean;
  attribute_name?: string;
  strategy?: string;
  limit?: number;
  offset?: number;
}

export class ReconciliationAuditService {
  private eventModel: IREEventModel | undefined;
  private db: DatabaseConnection | undefined;

  constructor(private pool: Pool) {
    // IREEventModel sera initialisé quand on en aura besoin avec une DatabaseConnection
    // Pour l'instant, on travaille directement avec Pool pour les requêtes d'audit
  }

  private getEventModel(): IREEventModel {
    if (!this.eventModel && this.db) {
      this.eventModel = new IREEventModel(this.db);
    }
    if (!this.eventModel) {
      throw new Error('EventModel not available - DatabaseConnection required');
    }
    return this.eventModel;
  }

  /**
   * Définit la connection à la base de données pour activer les fonctionnalités d'événements
   */
  setDatabaseConnection(db: DatabaseConnection): void {
    this.db = db;
    this.eventModel = new IREEventModel(db);
  }

  /**
   * Enregistre une entrée d'audit pour une opération de réconciliation
   */
  async recordReconciliationAudit(
    result: ReconciliationResult,
    context: ReconciliationContext,
    client?: PoolClient
  ): Promise<number> {
    const auditEntry: ReconciliationAuditEntry = {
      ci_id: result.ci_id,
      source: context.source,
      user_name: context.user,
      request_id: context.request_id,
      reconciliation_timestamp: context.timestamp,
      decisions: result.decisions,
      conflicts: result.conflicts,
      changes_applied: result.changes_applied,
      processing_time_ms: result.processing_time_ms || 0,
      success: result.success,
      error_message: result.error,
      context_metadata: {
        class_id: context.class_id,
        dry_run: context.dry_run,
        policies_count: context.policies.length
      }
    };

    return await this.insertAuditEntry(auditEntry, client);
  }

  /**
   * Enregistre directement une entrée d'audit
   */
  async insertAuditEntry(
    entry: ReconciliationAuditEntry,
    client?: PoolClient
  ): Promise<number> {
    const query = `
      INSERT INTO cmdb.ire_reconciliation_audit (
        ci_id, source, user_name, request_id, reconciliation_timestamp,
        decisions, conflicts, changes_applied, processing_time_ms,
        success, error_message, context_metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING audit_id
    `;

    const values = [
      entry.ci_id,
      entry.source,
      entry.user_name,
      entry.request_id,
      entry.reconciliation_timestamp,
      this.serializeJson(entry.decisions),
      this.serializeJson(entry.conflicts),
      this.serializeJson(entry.changes_applied),
      entry.processing_time_ms,
      entry.success,
      entry.error_message,
      this.serializeJson(entry.context_metadata || {})
    ];

    const dbClient = client || this.pool;
    const result = await dbClient.query(query, values);
    
    return result.rows[0].audit_id;
  }

  /**
   * Récupère l'historique d'audit avec filtres
   */
  async getReconciliationAuditHistory(
    query: ReconciliationAuditQuery,
    client?: PoolClient
  ): Promise<{ entries: ReconciliationAuditEntry[]; total_count: number }> {
    const whereConditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    // Construction de la clause WHERE
    if (query.ci_id) {
      whereConditions.push(`ci_id = $${paramIndex++}`);
      values.push(query.ci_id);
    }

    if (query.source) {
      whereConditions.push(`source = $${paramIndex++}`);
      values.push(query.source);
    }

    if (query.user_name) {
      whereConditions.push(`user_name = $${paramIndex++}`);
      values.push(query.user_name);
    }

    if (query.from_date) {
      whereConditions.push(`reconciliation_timestamp >= $${paramIndex++}`);
      values.push(query.from_date);
    }

    if (query.to_date) {
      whereConditions.push(`reconciliation_timestamp <= $${paramIndex++}`);
      values.push(query.to_date);
    }

    if (query.success !== undefined) {
      whereConditions.push(`success = $${paramIndex++}`);
      values.push(query.success);
    }

    if (query.has_conflicts !== undefined) {
      const condition = query.has_conflicts 
        ? `jsonb_array_length(conflicts) > 0`
        : `jsonb_array_length(conflicts) = 0`;
      whereConditions.push(condition);
    }

    if (query.attribute_name) {
      whereConditions.push(`
        EXISTS (
          SELECT 1 FROM jsonb_array_elements(decisions) AS decision
          WHERE decision->>'attribute_name' = $${paramIndex++}
        )
      `);
      values.push(query.attribute_name);
    }

    if (query.strategy) {
      whereConditions.push(`
        EXISTS (
          SELECT 1 FROM jsonb_array_elements(decisions) AS decision
          WHERE decision->>'strategy' = $${paramIndex++}
        )
      `);
      values.push(query.strategy);
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(' AND ')}`
      : '';

    // Requête de comptage
    const countQuery = `
      SELECT COUNT(*) as total_count
      FROM cmdb.ire_reconciliation_audit
      ${whereClause}
    `;

    // Requête principale avec pagination
    const limit = query.limit || 50;
    const offset = query.offset || 0;
    
    const selectQuery = `
      SELECT 
        audit_id, ci_id, source, user_name, request_id,
        reconciliation_timestamp, decisions, conflicts, changes_applied,
        processing_time_ms, success, error_message, context_metadata,
        created_at
      FROM cmdb.ire_reconciliation_audit
      ${whereClause}
      ORDER BY reconciliation_timestamp DESC, audit_id DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    values.push(limit, offset);

    const dbClient = client || this.pool;

    // Exécuter les requêtes
    const [countResult, selectResult] = await Promise.all([
      dbClient.query(countQuery, values.slice(0, values.length - 2)),
      dbClient.query(selectQuery, values)
    ]);

    const entries = selectResult.rows.map(row => this.mapRowToAuditEntry(row));
    const totalCount = parseInt(countResult.rows[0].total_count);

    return { entries, total_count: totalCount };
  }

  /**
   * Récupère les statistiques d'audit de réconciliation
   */
  async getReconciliationAuditStats(
    fromDate?: Date,
    toDate?: Date,
    client?: PoolClient
  ): Promise<{
    total_reconciliations: number;
    successful_reconciliations: number;
    failed_reconciliations: number;
    avg_processing_time_ms: number;
    total_conflicts: number;
    most_active_sources: Array<{ source: string; count: number }>;
    most_reconciled_attributes: Array<{ attribute_name: string; count: number }>;
    strategy_usage: Record<string, number>;
  }> {
    const whereClause = this.buildDateWhereClause(fromDate, toDate);
    const dateParams = this.buildDateParams(fromDate, toDate);

    const dbClient = client || this.pool;

    // Statistiques générales
    const generalStatsQuery = `
      SELECT 
        COUNT(*) as total_reconciliations,
        COUNT(*) FILTER (WHERE success = true) as successful_reconciliations,
        COUNT(*) FILTER (WHERE success = false) as failed_reconciliations,
        AVG(processing_time_ms)::INTEGER as avg_processing_time_ms,
        SUM(jsonb_array_length(conflicts)) as total_conflicts
      FROM cmdb.ire_reconciliation_audit
      ${whereClause}
    `;

    // Sources les plus actives
    const sourcesStatsQuery = `
      SELECT source, COUNT(*) as count
      FROM cmdb.ire_reconciliation_audit
      ${whereClause}
      GROUP BY source
      ORDER BY count DESC
      LIMIT 10
    `;

    // Attributs les plus réconciliés
    const attributesStatsQuery = `
      SELECT 
        decision->>'attribute_name' as attribute_name,
        COUNT(*) as count
      FROM cmdb.ire_reconciliation_audit,
           jsonb_array_elements(decisions) AS decision
      ${whereClause}
      GROUP BY decision->>'attribute_name'
      ORDER BY count DESC
      LIMIT 10
    `;

    // Utilisation des stratégies
    const strategiesStatsQuery = `
      SELECT 
        decision->>'strategy' as strategy,
        COUNT(*) as count
      FROM cmdb.ire_reconciliation_audit,
           jsonb_array_elements(decisions) AS decision
      ${whereClause}
      GROUP BY decision->>'strategy'
      ORDER BY count DESC
    `;

    const [generalResult, sourcesResult, attributesResult, strategiesResult] = await Promise.all([
      dbClient.query(generalStatsQuery, dateParams),
      dbClient.query(sourcesStatsQuery, dateParams),
      dbClient.query(attributesStatsQuery, dateParams),
      dbClient.query(strategiesStatsQuery, dateParams)
    ]);

    const stats = generalResult.rows[0];
    const strategyUsage: Record<string, number> = {};
    strategiesResult.rows.forEach(row => {
      if (row.strategy) {
        strategyUsage[row.strategy] = parseInt(row.count);
      }
    });

    return {
      total_reconciliations: parseInt(stats.total_reconciliations),
      successful_reconciliations: parseInt(stats.successful_reconciliations),
      failed_reconciliations: parseInt(stats.failed_reconciliations),
      avg_processing_time_ms: parseInt(stats.avg_processing_time_ms) || 0,
      total_conflicts: parseInt(stats.total_conflicts) || 0,
      most_active_sources: sourcesResult.rows.map(row => ({
        source: row.source,
        count: parseInt(row.count)
      })),
      most_reconciled_attributes: attributesResult.rows.map(row => ({
        attribute_name: row.attribute_name,
        count: parseInt(row.count)
      })),
      strategy_usage: strategyUsage
    };
  }

  /**
   * Nettoie les anciens enregistrements d'audit
   */
  async cleanupOldAuditEntries(
    retentionDays: number,
    client?: PoolClient
  ): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const query = `
      DELETE FROM cmdb.ire_reconciliation_audit
      WHERE created_at < $1
    `;

    const dbClient = client || this.pool;
    const result = await dbClient.query(query, [cutoffDate]);

    return result.rowCount || 0;
  }

  /**
   * Enregistre un événement IRE pour une décision de réconciliation
   */
  async recordReconciliationEvent(
    decision: ReconciliationDecision,
    ciId: string,
    context: ReconciliationContext
  ): Promise<void> {
    try {
      const eventModel = this.getEventModel();
      const ciIdNumber = parseInt(ciId);
      
      await eventModel.create({
        ci_id: isNaN(ciIdNumber) ? undefined : ciIdNumber,
        event_type: 'reconcile',
        status: decision.applied ? 'success' : 'warning',
        source: context.source,
        reconciliation_decisions: [decision],
        input_data: {
          attribute_name: decision.attribute_name,
          old_value: decision.old_value,
          new_value: decision.new_value,
          strategy: decision.strategy
        },
        output_data: {
          applied: decision.applied,
          reason: decision.reason
        },
        processed_by: context.user
      });
    } catch (error) {
      // Silently fail if event model is not available - audit table is the primary mechanism
      console.warn('Failed to record reconciliation event:', error);
    }
  }

  /**
   * Construit la clause WHERE pour les dates
   */
  private buildDateWhereClause(fromDate?: Date, toDate?: Date): string {
    const conditions: string[] = [];
    if (fromDate) conditions.push('reconciliation_timestamp >= $1');
    if (toDate) conditions.push(`reconciliation_timestamp <= $${fromDate ? '2' : '1'}`);
    
    return conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  }

  /**
   * Construit les paramètres de date
   */
  private buildDateParams(fromDate?: Date, toDate?: Date): any[] {
    const params: any[] = [];
    if (fromDate) params.push(fromDate);
    if (toDate) params.push(toDate);
    return params;
  }

  /**
   * Mappe une ligne de base de données vers un objet ReconciliationAuditEntry
   */
  private mapRowToAuditEntry(row: any): ReconciliationAuditEntry {
    return {
      audit_id: row.audit_id,
      ci_id: row.ci_id,
      source: row.source,
      user_name: row.user_name,
      request_id: row.request_id,
      reconciliation_timestamp: row.reconciliation_timestamp,
      decisions: this.parseJsonSafely(row.decisions, []),
      conflicts: this.parseJsonSafely(row.conflicts, []),
      changes_applied: this.parseJsonSafely(row.changes_applied, {}),
      processing_time_ms: row.processing_time_ms,
      success: row.success,
      error_message: row.error_message,
      context_metadata: this.parseJsonSafely(row.context_metadata, {}),
      created_at: row.created_at
    };
  }

  /**
   * Parse JSON de manière sécurisée avec fallback
   */
  private parseJsonSafely(jsonString: any, fallback: any): any {
    if (typeof jsonString === 'object' && jsonString !== null) {
      return jsonString; // Déjà un objet (PostgreSQL peut retourner directement l'objet)
    }
    
    if (typeof jsonString === 'string') {
      try {
        return JSON.parse(jsonString);
      } catch (error) {
        console.warn('Failed to parse JSON:', jsonString, error);
        return fallback;
      }
    }
    
    return fallback;
  }

  /**
   * Sérialise un objet en JSON en gérant les dates
   */
  private serializeJson(obj: any): string {
    return JSON.stringify(obj, (key, value) => {
      if (value instanceof Date) {
        return value.toISOString();
      }
      return value;
    });
  }
}