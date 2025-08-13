/**
 * Modèle pour les règles d'identification IRE
 */

import { Pool, PoolClient } from 'pg';
import { DatabaseConnection } from '../../config/database';
import { 
  IREIdentityRule, 
  IREIdentityRuleCreateRequest, 
  IREIdentityRuleUpdateRequest,
  IdentityScope,
  NormalizersConfig
} from '../types/identity';

export class IREIdentityRuleModel {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  /**
   * Récupère toutes les règles d'identification
   */
  async findAll(filters: {
    class_id?: number;
    is_active?: boolean;
    scope?: IdentityScope;
  } = {}): Promise<IREIdentityRule[]> {
    const pool = this.db.getPool();
    
    let query = `
      SELECT 
        rule_id,
        class_id,
        name,
        priority,
        is_active,
        attributes,
        normalizers,
        scope,
        scope_value,
        description,
        created_at,
        updated_at
      FROM cmdb.ire_identity_rule
      WHERE 1=1
    `;
    
    const params: any[] = [];
    let paramIndex = 1;

    if (filters.class_id !== undefined) {
      query += ` AND class_id = $${paramIndex++}`;
      params.push(filters.class_id);
    }

    if (filters.is_active !== undefined) {
      query += ` AND is_active = $${paramIndex++}`;
      params.push(filters.is_active);
    }

    if (filters.scope) {
      query += ` AND scope = $${paramIndex++}`;
      params.push(filters.scope);
    }

    query += ` ORDER BY priority ASC, rule_id ASC`;

    const result = await pool.query(query, params);
    return result.rows.map(this.mapRowToRule);
  }

  /**
   * Récupère une règle par son ID
   */
  async findById(ruleId: number): Promise<IREIdentityRule | null> {
    const pool = this.db.getPool();
    
    const query = `
      SELECT 
        rule_id,
        class_id,
        name,
        priority,
        is_active,
        attributes,
        normalizers,
        scope,
        scope_value,
        description,
        created_at,
        updated_at
      FROM cmdb.ire_identity_rule
      WHERE rule_id = $1
    `;

    const result = await pool.query(query, [ruleId]);
    return result.rows.length > 0 ? this.mapRowToRule(result.rows[0]) : null;
  }

  /**
   * Récupère les règles actives pour une classe de CI, triées par priorité
   */
  async findActiveRulesForClass(
    classId: number, 
    scope?: IdentityScope, 
    scopeValue?: string
  ): Promise<IREIdentityRule[]> {
    const pool = this.db.getPool();
    
    let query = `
      SELECT 
        rule_id,
        class_id,
        name,
        priority,
        is_active,
        attributes,
        normalizers,
        scope,
        scope_value,
        description,
        created_at,
        updated_at
      FROM cmdb.ire_identity_rule
      WHERE class_id = $1 
        AND is_active = true
    `;
    
    const params: any[] = [classId];
    let paramIndex = 2;

    if (scope) {
      query += ` AND (scope = 'global' OR scope = $${paramIndex++})`;
      params.push(scope);

      if (scopeValue && scope !== 'global') {
        query += ` AND (scope_value IS NULL OR scope_value = $${paramIndex++})`;
        params.push(scopeValue);
      }
    }

    query += ` ORDER BY priority ASC, rule_id ASC`;

    const result = await pool.query(query, params);
    return result.rows.map(this.mapRowToRule);
  }

  /**
   * Crée une nouvelle règle d'identification
   */
  async create(data: IREIdentityRuleCreateRequest): Promise<IREIdentityRule> {
    const pool = this.db.getPool();
    
    const query = `
      INSERT INTO cmdb.ire_identity_rule (
        class_id,
        name,
        priority,
        is_active,
        attributes,
        normalizers,
        scope,
        scope_value,
        description
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING 
        rule_id,
        class_id,
        name,
        priority,
        is_active,
        attributes,
        normalizers,
        scope,
        scope_value,
        description,
        created_at,
        updated_at
    `;

    const values = [
      data.class_id,
      data.name,
      data.priority ?? 0,
      data.is_active ?? true,
      data.attributes,
      JSON.stringify(data.normalizers ?? {}),
      data.scope ?? 'global',
      data.scope_value,
      data.description
    ];

    const result = await pool.query(query, values);
    return this.mapRowToRule(result.rows[0]);
  }

  /**
   * Met à jour une règle d'identification
   */
  async update(ruleId: number, data: IREIdentityRuleUpdateRequest): Promise<IREIdentityRule | null> {
    const pool = this.db.getPool();
    
    // Construction dynamique de la requête UPDATE
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(data.name);
    }

    if (data.priority !== undefined) {
      updates.push(`priority = $${paramIndex++}`);
      values.push(data.priority);
    }

    if (data.is_active !== undefined) {
      updates.push(`is_active = $${paramIndex++}`);
      values.push(data.is_active);
    }

    if (data.attributes !== undefined) {
      updates.push(`attributes = $${paramIndex++}`);
      values.push(data.attributes);
    }

    if (data.normalizers !== undefined) {
      updates.push(`normalizers = $${paramIndex++}`);
      values.push(JSON.stringify(data.normalizers));
    }

    if (data.scope !== undefined) {
      updates.push(`scope = $${paramIndex++}`);
      values.push(data.scope);
    }

    if (data.scope_value !== undefined) {
      updates.push(`scope_value = $${paramIndex++}`);
      values.push(data.scope_value);
    }

    if (data.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(data.description);
    }

    if (updates.length === 0) {
      // Aucune modification
      return this.findById(ruleId);
    }

    values.push(ruleId); // Ajouter l'ID pour la clause WHERE

    const query = `
      UPDATE cmdb.ire_identity_rule 
      SET ${updates.join(', ')}
      WHERE rule_id = $${paramIndex}
      RETURNING 
        rule_id,
        class_id,
        name,
        priority,
        is_active,
        attributes,
        normalizers,
        scope,
        scope_value,
        description,
        created_at,
        updated_at
    `;

    const result = await pool.query(query, values);
    return result.rows.length > 0 ? this.mapRowToRule(result.rows[0]) : null;
  }

  /**
   * Supprime une règle d'identification
   */
  async delete(ruleId: number): Promise<boolean> {
    const pool = this.db.getPool();
    
    const query = 'DELETE FROM cmdb.ire_identity_rule WHERE rule_id = $1';
    const result = await pool.query(query, [ruleId]);
    
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Vérifie si une règle avec le même nom existe pour la classe
   */
  async existsByName(classId: number, name: string, excludeRuleId?: number): Promise<boolean> {
    const pool = this.db.getPool();
    
    let query = `
      SELECT 1 FROM cmdb.ire_identity_rule 
      WHERE class_id = $1 AND name = $2
    `;
    const params = [classId, name];

    if (excludeRuleId) {
      query += ' AND rule_id != $3';
      params.push(excludeRuleId);
    }

    const result = await pool.query(query, params);
    return result.rows.length > 0;
  }

  /**
   * Récupère les priorités utilisées pour une classe
   */
  async getUsedPriorities(classId: number): Promise<number[]> {
    const pool = this.db.getPool();
    
    const query = `
      SELECT DISTINCT priority 
      FROM cmdb.ire_identity_rule 
      WHERE class_id = $1 
      ORDER BY priority ASC
    `;

    const result = await pool.query(query, [classId]);
    return result.rows.map(row => row.priority);
  }

  /**
   * Met à jour les priorités des règles en bloc
   */
  async updatePriorities(updates: Array<{ rule_id: number; priority: number }>): Promise<void> {
    if (updates.length === 0) return;

    const pool = this.db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      for (const update of updates) {
        await client.query(
          'UPDATE cmdb.ire_identity_rule SET priority = $1 WHERE rule_id = $2',
          [update.priority, update.rule_id]
        );
      }

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Mappe une ligne de base de données vers un objet IREIdentityRule
   */
  private mapRowToRule(row: any): IREIdentityRule {
    return {
      rule_id: row.rule_id,
      class_id: row.class_id,
      name: row.name,
      priority: row.priority,
      is_active: row.is_active,
      attributes: row.attributes,
      normalizers: row.normalizers,
      scope: row.scope,
      scope_value: row.scope_value,
      description: row.description,
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  }
}