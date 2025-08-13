/**
 * Modèle d'accès aux données pour les politiques de réconciliation IRE
 */

import { Pool, PoolClient } from 'pg';
import { 
  IREReconciliationPolicy, 
  IREReconciliationPolicyCreateRequest, 
  IREReconciliationPolicyUpdateRequest,
  ReconciliationStrategy,
  MergeConfig
} from '../types/reconciliation';

export class IREReconciliationPolicyModel {
  constructor(private pool: Pool) {}

  /**
   * Crée une nouvelle politique de réconciliation
   */
  async create(
    request: IREReconciliationPolicyCreateRequest,
    client?: PoolClient
  ): Promise<IREReconciliationPolicy> {
    const query = `
      INSERT INTO cmdb.ire_reconciliation_policy (
        class_id, attribute_name, strategy, source_priorities, merge_config, description
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING policy_id, class_id, attribute_name, strategy, source_priorities, merge_config, description, created_at, updated_at
    `;

    const values = [
      request.class_id,
      request.attribute_name,
      request.strategy,
      JSON.stringify(request.source_priorities || {}),
      JSON.stringify(request.merge_config || {}),
      request.description
    ];

    const dbClient = client || this.pool;
    const result = await dbClient.query(query, values);
    return this.mapRowToPolicy(result.rows[0]);
  }

  /**
   * Récupère une politique par ID
   */
  async findById(policyId: number, client?: PoolClient): Promise<IREReconciliationPolicy | null> {
    const query = `
      SELECT policy_id, class_id, attribute_name, strategy, source_priorities, merge_config, description, created_at, updated_at
      FROM cmdb.ire_reconciliation_policy 
      WHERE policy_id = $1
    `;

    const dbClient = client || this.pool;
    const result = await dbClient.query(query, [policyId]);
    
    return result.rows.length > 0 ? this.mapRowToPolicy(result.rows[0]) : null;
  }

  /**
   * Récupère toutes les politiques pour une classe
   */
  async findByClassId(classId: number, client?: PoolClient): Promise<IREReconciliationPolicy[]> {
    const query = `
      SELECT policy_id, class_id, attribute_name, strategy, source_priorities, merge_config, description, created_at, updated_at
      FROM cmdb.ire_reconciliation_policy 
      WHERE class_id = $1
      ORDER BY attribute_name
    `;

    const dbClient = client || this.pool;
    const result = await dbClient.query(query, [classId]);
    
    return result.rows.map(row => this.mapRowToPolicy(row));
  }

  /**
   * Récupère une politique pour une classe et un attribut spécifique
   */
  async findByClassAndAttribute(
    classId: number, 
    attributeName: string,
    client?: PoolClient
  ): Promise<IREReconciliationPolicy | null> {
    const query = `
      SELECT policy_id, class_id, attribute_name, strategy, source_priorities, merge_config, description, created_at, updated_at
      FROM cmdb.ire_reconciliation_policy 
      WHERE class_id = $1 AND attribute_name = $2
    `;

    const dbClient = client || this.pool;
    const result = await dbClient.query(query, [classId, attributeName]);
    
    return result.rows.length > 0 ? this.mapRowToPolicy(result.rows[0]) : null;
  }

  /**
   * Met à jour une politique de réconciliation
   */
  async update(
    policyId: number, 
    request: IREReconciliationPolicyUpdateRequest,
    client?: PoolClient
  ): Promise<IREReconciliationPolicy | null> {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (request.strategy !== undefined) {
      fields.push(`strategy = $${paramIndex++}`);
      values.push(request.strategy);
    }

    if (request.source_priorities !== undefined) {
      fields.push(`source_priorities = $${paramIndex++}`);
      values.push(JSON.stringify(request.source_priorities));
    }

    if (request.merge_config !== undefined) {
      fields.push(`merge_config = $${paramIndex++}`);
      values.push(JSON.stringify(request.merge_config));
    }

    if (request.description !== undefined) {
      fields.push(`description = $${paramIndex++}`);
      values.push(request.description);
    }

    if (fields.length === 0) {
      return this.findById(policyId, client);
    }

    fields.push(`updated_at = NOW()`);
    values.push(policyId);

    const query = `
      UPDATE cmdb.ire_reconciliation_policy 
      SET ${fields.join(', ')}
      WHERE policy_id = $${paramIndex}
      RETURNING policy_id, class_id, attribute_name, strategy, source_priorities, merge_config, description, created_at, updated_at
    `;

    const dbClient = client || this.pool;
    const result = await dbClient.query(query, values);
    
    return result.rows.length > 0 ? this.mapRowToPolicy(result.rows[0]) : null;
  }

  /**
   * Supprime une politique de réconciliation
   */
  async delete(policyId: number, client?: PoolClient): Promise<boolean> {
    const query = `DELETE FROM cmdb.ire_reconciliation_policy WHERE policy_id = $1`;
    
    const dbClient = client || this.pool;
    const result = await dbClient.query(query, [policyId]);
    
    return result.rowCount! > 0;
  }

  /**
   * Récupère toutes les politiques
   */
  async findAll(client?: PoolClient): Promise<IREReconciliationPolicy[]> {
    const query = `
      SELECT policy_id, class_id, attribute_name, strategy, source_priorities, merge_config, description, created_at, updated_at
      FROM cmdb.ire_reconciliation_policy 
      ORDER BY class_id, attribute_name
    `;

    const dbClient = client || this.pool;
    const result = await dbClient.query(query);
    
    return result.rows.map(row => this.mapRowToPolicy(row));
  }

  /**
   * Supprime toutes les politiques pour une classe
   */
  async deleteByClassId(classId: number, client?: PoolClient): Promise<number> {
    const query = `DELETE FROM cmdb.ire_reconciliation_policy WHERE class_id = $1`;
    
    const dbClient = client || this.pool;
    const result = await dbClient.query(query, [classId]);
    
    return result.rowCount || 0;
  }

  /**
   * Vérifie si une politique existe
   */
  async exists(classId: number, attributeName: string, client?: PoolClient): Promise<boolean> {
    const query = `
      SELECT 1 FROM cmdb.ire_reconciliation_policy 
      WHERE class_id = $1 AND attribute_name = $2
    `;

    const dbClient = client || this.pool;
    const result = await dbClient.query(query, [classId, attributeName]);
    
    return result.rows.length > 0;
  }

  /**
   * Compte les politiques par stratégie
   */
  async countByStrategy(client?: PoolClient): Promise<Record<ReconciliationStrategy, number>> {
    const query = `
      SELECT strategy, COUNT(*) as count 
      FROM cmdb.ire_reconciliation_policy 
      GROUP BY strategy
    `;

    const dbClient = client || this.pool;
    const result = await dbClient.query(query);
    
    const counts: Record<string, number> = {};
    result.rows.forEach(row => {
      counts[row.strategy] = parseInt(row.count);
    });

    return counts as Record<ReconciliationStrategy, number>;
  }

  /**
   * Mappe une ligne de base de données vers un objet IREReconciliationPolicy
   */
  private mapRowToPolicy(row: any): IREReconciliationPolicy {
    return {
      policy_id: row.policy_id,
      class_id: row.class_id,
      attribute_name: row.attribute_name,
      strategy: row.strategy as ReconciliationStrategy,
      source_priorities: typeof row.source_priorities === 'string' 
        ? JSON.parse(row.source_priorities) 
        : row.source_priorities,
      merge_config: typeof row.merge_config === 'string' 
        ? JSON.parse(row.merge_config) 
        : row.merge_config,
      description: row.description,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }
}