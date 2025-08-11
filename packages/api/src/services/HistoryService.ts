/**
 * Service centralisé pour la gestion de l'historisation
 * Utilise les tables ci_history et ci_rel_history existantes
 */

import { Pool, PoolClient } from 'pg';
import { DatabaseConnection } from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import {
  HistoryEntry,
  CIHistoryEntry,
  RelationHistoryEntry,
  HistoryCreateRequest,
  HistoryContext,
  HistoryQueryFilters,
  HistoryPaginatedResponse,
  HistoryOperation,
  HistoryEntityType,
} from '../types/history';

export class HistoryService {
  private pool: Pool;

  constructor(db: DatabaseConnection) {
    this.pool = db.getPool();
  }

  /**
   * Enregistre une entrée d'historique dans la table appropriée
   */
  async recordHistory(request: HistoryCreateRequest, context?: HistoryContext, client?: PoolClient): Promise<number> {
    if (request.entity_type === HistoryEntityType.CI) {
      return this.recordCIHistory(
        request.entity_id,
        request.operation,
        request.old_values,
        request.new_values,
        context,
        client,
      );
    } else if (request.entity_type === HistoryEntityType.RELATION) {
      return this.recordRelationHistory(
        request.entity_id,
        request.operation,
        request.old_values,
        request.new_values,
        context,
        client,
      );
    } else {
      throw new Error(`Type d'entité non supporté: ${request.entity_type}`);
    }
  }

  /**
   * Enregistre l'historique d'un CI
   */
  async recordCIHistory(
    ciId: number,
    operation: HistoryOperation,
    oldValues?: any,
    newValues?: any,
    context?: HistoryContext,
    client?: PoolClient,
  ): Promise<number> {
    const useExistingClient = !!client;
    const dbClient = client || (await this.pool.connect());

    try {
      // Convertir l'opération en format legacy si nécessaire
      const legacyOperation = this.convertToLegacyOperation(operation);

      const query = `
        INSERT INTO cmdb.ci_history (
          ci_id, operation, old_values, new_values, changed_by
        ) VALUES ($1, $2, $3, $4, $5)
        RETURNING history_id
      `;

      const values = [
        ciId,
        legacyOperation,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        context?.user_name || context?.user_id || 'system',
      ];

      const result = await dbClient.query(query, values);
      return parseInt(result.rows[0].history_id);
    } finally {
      if (!useExistingClient) {
        dbClient.release();
      }
    }
  }

  /**
   * Enregistre l'historique d'une relation
   */
  async recordRelationHistory(
    relId: number,
    operation: HistoryOperation,
    oldValues?: any,
    newValues?: any,
    context?: HistoryContext,
    client?: PoolClient,
  ): Promise<number> {
    const useExistingClient = !!client;
    const dbClient = client || (await this.pool.connect());

    try {
      // Convertir l'opération en format legacy si nécessaire
      const legacyOperation = this.convertToLegacyOperation(operation);

      const query = `
        INSERT INTO cmdb.ci_rel_history (
          rel_id, operation, old_values, new_values, changed_by
        ) VALUES ($1, $2, $3, $4, $5)
        RETURNING history_id
      `;

      const values = [
        relId,
        legacyOperation,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        context?.user_name || context?.user_id || 'system',
      ];

      const result = await dbClient.query(query, values);
      return parseInt(result.rows[0].history_id);
    } finally {
      if (!useExistingClient) {
        dbClient.release();
      }
    }
  }

  /**
   * Enregistre plusieurs entrées d'historique dans une transaction
   */
  async recordMultipleHistory(requests: HistoryCreateRequest[], context?: HistoryContext): Promise<number[]> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const transactionId = context?.transaction_id || uuidv4();
      const contextWithTx = { ...context, transaction_id: transactionId };

      const historyIds: number[] = [];

      for (const request of requests) {
        const historyId = await this.recordHistory(
          { ...request, transaction_id: transactionId },
          contextWithTx,
          client,
        );
        historyIds.push(historyId);
      }

      await client.query('COMMIT');
      return historyIds;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Convertit les opérations nouvelles vers le format legacy des tables existantes
   */
  private convertToLegacyOperation(operation: HistoryOperation): string {
    switch (operation) {
      case HistoryOperation.CREATE:
        return 'INSERT';
      case HistoryOperation.UPDATE:
      case HistoryOperation.ATTRIBUTE_ADD:
      case HistoryOperation.ATTRIBUTE_UPDATE:
      case HistoryOperation.ATTRIBUTE_DELETE:
        return 'UPDATE';
      case HistoryOperation.DELETE:
        return 'DELETE';
      default:
        return 'UPDATE';
    }
  }

  /**
   * Convertit les opérations legacy vers le format nouveau
   */
  private convertFromLegacyOperation(operation: string): HistoryOperation {
    switch (operation) {
      case 'INSERT':
        return HistoryOperation.CREATE;
      case 'UPDATE':
        return HistoryOperation.UPDATE;
      case 'DELETE':
        return HistoryOperation.DELETE;
      default:
        return HistoryOperation.UPDATE;
    }
  }

  /**
   * Récupère l'historique avec pagination et filtres en combinant les deux tables
   */
  async getHistory(filters: HistoryQueryFilters = {}): Promise<HistoryPaginatedResponse> {
    const limit = filters.limit || 50;
    const offset = filters.offset || 0;
    const page = Math.floor(offset / limit) + 1;

    // Construire les requêtes pour les deux tables en fonction des filtres
    const queries: string[] = [];
    let paramIndex = 1;

    // Conditions communes
    const dateConditions: string[] = [];
    const commonParams: any[] = [];

    if (filters.date_from) {
      dateConditions.push(`changed_at >= $${paramIndex++}`);
      commonParams.push(filters.date_from);
    }

    if (filters.date_to) {
      dateConditions.push(`changed_at <= $${paramIndex++}`);
      commonParams.push(filters.date_to);
    }

    if (filters.changed_by) {
      dateConditions.push(`changed_by = $${paramIndex++}`);
      commonParams.push(filters.changed_by);
    }

    // Query pour CI history si pas filtré sur RELATION uniquement
    if (!filters.entity_type || filters.entity_type === HistoryEntityType.CI) {
      const ciWhereConditions = [...dateConditions];

      if (filters.entity_id && filters.entity_type === HistoryEntityType.CI) {
        ciWhereConditions.push(`ci_id = $${paramIndex++}`);
        commonParams.push(filters.entity_id);
      }

      if (filters.operation) {
        const legacyOp = this.convertToLegacyOperation(filters.operation);
        ciWhereConditions.push(`operation = $${paramIndex++}`);
        commonParams.push(legacyOp);
      }

      const ciWhereClause = ciWhereConditions.length > 0 ? `WHERE ${ciWhereConditions.join(' AND ')}` : '';

      queries.push(`
        SELECT 
          history_id,
          'CI'::text as entity_type,
          ci_id as entity_id,
          operation,
          old_values,
          new_values,
          changed_by,
          changed_at,
          null::uuid as transaction_id,
          null::jsonb as context
        FROM cmdb.ci_history
        ${ciWhereClause}
      `);
    }

    // Query pour relation history si pas filtré sur CI uniquement
    if (!filters.entity_type || filters.entity_type === HistoryEntityType.RELATION) {
      const relWhereConditions = [...dateConditions];

      if (filters.entity_id && filters.entity_type === HistoryEntityType.RELATION) {
        relWhereConditions.push(`rel_id = $${paramIndex++}`);
        commonParams.push(filters.entity_id);
      }

      if (filters.operation) {
        const legacyOp = this.convertToLegacyOperation(filters.operation);
        relWhereConditions.push(`operation = $${paramIndex++}`);
        commonParams.push(legacyOp);
      }

      const relWhereClause = relWhereConditions.length > 0 ? `WHERE ${relWhereConditions.join(' AND ')}` : '';

      queries.push(`
        SELECT 
          history_id,
          'RELATION'::text as entity_type,
          rel_id as entity_id,
          operation,
          old_values,
          new_values,
          changed_by,
          changed_at,
          null::uuid as transaction_id,
          null::jsonb as context
        FROM cmdb.ci_rel_history
        ${relWhereClause}
      `);
    }

    // Combiner les requêtes avec UNION ALL
    const unionQuery = queries.join(' UNION ALL ');

    // Requête pour compter le total
    const countQuery = `
      SELECT COUNT(*) as total
      FROM (${unionQuery}) as combined_history
    `;

    const countResult = await this.pool.query(countQuery, commonParams);
    const total = parseInt(countResult.rows[0].total);

    // Requête pour récupérer les données avec pagination
    const dataQuery = `
      SELECT * FROM (${unionQuery}) as combined_history
      ORDER BY changed_at DESC, history_id DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    const allParams = [...commonParams, limit, offset];
    const dataResult = await this.pool.query(dataQuery, allParams);

    const data: HistoryEntry[] = dataResult.rows.map(row => ({
      history_id: parseInt(row.history_id),
      entity_type: row.entity_type as HistoryEntityType,
      entity_id: parseInt(row.entity_id),
      operation: this.convertFromLegacyOperation(row.operation),
      old_values: row.old_values
        ? typeof row.old_values === 'string'
          ? JSON.parse(row.old_values)
          : row.old_values
        : null,
      new_values: row.new_values
        ? typeof row.new_values === 'string'
          ? JSON.parse(row.new_values)
          : row.new_values
        : null,
      changed_by: row.changed_by,
      changed_at: row.changed_at,
      transaction_id: row.transaction_id,
      context: row.context ? (typeof row.context === 'string' ? JSON.parse(row.context) : row.context) : null,
    }));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Récupère l'historique d'un CI spécifique
   */
  async getCIHistory(ciId: number, limit = 50, offset = 0): Promise<CIHistoryEntry[]> {
    const query = `
      SELECT 
        history_id,
        ci_id,
        operation,
        old_values,
        new_values,
        changed_by,
        changed_at
      FROM cmdb.ci_history
      WHERE ci_id = $1
      ORDER BY changed_at DESC, history_id DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await this.pool.query(query, [ciId, limit, offset]);

    return result.rows.map(row => ({
      history_id: parseInt(row.history_id),
      entity_type: HistoryEntityType.CI,
      entity_id: parseInt(row.ci_id),
      ci_id: parseInt(row.ci_id),
      operation: this.convertFromLegacyOperation(row.operation),
      old_values: row.old_values
        ? typeof row.old_values === 'string'
          ? JSON.parse(row.old_values)
          : row.old_values
        : null,
      new_values: row.new_values
        ? typeof row.new_values === 'string'
          ? JSON.parse(row.new_values)
          : row.new_values
        : null,
      changed_by: row.changed_by,
      changed_at: row.changed_at,
      transaction_id: undefined,
      context: undefined,
    })) as CIHistoryEntry[];
  }

  /**
   * Récupère l'historique d'une relation spécifique
   */
  async getRelationHistory(relId: number, limit = 50, offset = 0): Promise<RelationHistoryEntry[]> {
    const query = `
      SELECT 
        history_id,
        rel_id,
        operation,
        old_values,
        new_values,
        changed_by,
        changed_at
      FROM cmdb.ci_rel_history
      WHERE rel_id = $1 OR (rel_id IS NULL AND (old_values->>'rel_id')::bigint = $1)
      ORDER BY changed_at DESC, history_id DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await this.pool.query(query, [relId, limit, offset]);

    return result.rows.map(row => ({
      history_id: parseInt(row.history_id),
      entity_type: HistoryEntityType.RELATION,
      entity_id: row.rel_id ? parseInt(row.rel_id) : null,
      rel_id: row.rel_id ? parseInt(row.rel_id) : null,
      operation: this.convertFromLegacyOperation(row.operation),
      old_values: row.old_values
        ? typeof row.old_values === 'string'
          ? JSON.parse(row.old_values)
          : row.old_values
        : null,
      new_values: row.new_values
        ? typeof row.new_values === 'string'
          ? JSON.parse(row.new_values)
          : row.new_values
        : null,
      changed_by: row.changed_by,
      changed_at: row.changed_at,
      transaction_id: undefined,
      context: undefined,
    })) as RelationHistoryEntry[];
  }

  /**
   * Récupère toutes les entrées d'une transaction
   * Note: Les tables legacy n'ont pas de transaction_id, donc cette méthode retourne un tableau vide
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unused-vars
  async getTransactionHistory(_transactionId: string): Promise<HistoryEntry[]> {
    // Les tables legacy n'ont pas de support pour les transaction_id
    // Cette méthode est préparée pour l'avenir quand on ajoutera ce support
    return [];
  }

  /**
   * Supprime l'historique ancien (pour maintenance)
   */
  async cleanupHistory(olderThanDays: number): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      // Supprimer de ci_history
      const ciResult = await client.query(
        `
        DELETE FROM cmdb.ci_history 
        WHERE changed_at < $1
      `,
        [cutoffDate],
      );

      // Supprimer de ci_rel_history
      const relResult = await client.query(
        `
        DELETE FROM cmdb.ci_rel_history 
        WHERE changed_at < $1
      `,
        [cutoffDate],
      );

      await client.query('COMMIT');

      return (ciResult.rowCount || 0) + (relResult.rowCount || 0);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Génère un ID de transaction unique
   */
  generateTransactionId(): string {
    return uuidv4();
  }

  /**
   * Crée un contexte d'historique à partir des informations de requête
   */
  createContext(options: {
    userId?: string;
    userName?: string;
    requestId?: string;
    sourceSystem?: string;
    apiEndpoint?: string;
    transactionId?: string;
  }): HistoryContext {
    return {
      user_id: options.userId,
      user_name: options.userName,
      request_id: options.requestId || uuidv4(),
      source_system: options.sourceSystem || 'cmdb-api',
      api_endpoint: options.apiEndpoint,
      transaction_id: options.transactionId || this.generateTransactionId(),
    };
  }
}
