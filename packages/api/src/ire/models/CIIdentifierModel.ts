/**
 * Modèle pour les identifiants de CI
 */

import { Pool, PoolClient } from 'pg';
import { DatabaseConnection } from '../../config/database';
import { 
  CIIdentifier, 
  CIIdentifierCreateRequest 
} from '../types/identity';

export class CIIdentifierModel {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  /**
   * Récupère tous les identifiants d'un CI
   */
  async findByCiId(ciId: number, activeOnly: boolean = true): Promise<CIIdentifier[]> {
    const pool = this.db.getPool();
    
    let query = `
      SELECT 
        identifier_id,
        ci_id,
        rule_id,
        identifier_value,
        normalized_value,
        source_data,
        is_active,
        created_at,
        deactivated_at
      FROM cmdb.ci_identifier
      WHERE ci_id = $1
    `;
    
    const params = [ciId];

    if (activeOnly) {
      query += ' AND is_active = true';
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    return result.rows.map(this.mapRowToIdentifier);
  }

  /**
   * Récupère un identifiant par son ID
   */
  async findById(identifierId: number): Promise<CIIdentifier | null> {
    const pool = this.db.getPool();
    
    const query = `
      SELECT 
        identifier_id,
        ci_id,
        rule_id,
        identifier_value,
        normalized_value,
        source_data,
        is_active,
        created_at,
        deactivated_at
      FROM cmdb.ci_identifier
      WHERE identifier_id = $1
    `;

    const result = await pool.query(query, [identifierId]);
    return result.rows.length > 0 ? this.mapRowToIdentifier(result.rows[0]) : null;
  }

  /**
   * Cherche des CI par valeur normalisée
   */
  async findByNormalizedValue(
    ruleId: number, 
    normalizedValue: string, 
    activeOnly: boolean = true
  ): Promise<CIIdentifier[]> {
    const pool = this.db.getPool();
    
    let query = `
      SELECT 
        identifier_id,
        ci_id,
        rule_id,
        identifier_value,
        normalized_value,
        source_data,
        is_active,
        created_at,
        deactivated_at
      FROM cmdb.ci_identifier
      WHERE rule_id = $1 AND normalized_value = $2
    `;
    
    const params = [ruleId, normalizedValue];

    if (activeOnly) {
      query += ' AND is_active = true';
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    return result.rows.map(this.mapRowToIdentifier);
  }

  /**
   * Cherche des identifiants pour plusieurs règles et valeurs
   */
  async findByMultipleRulesAndValues(
    searchCriteria: Array<{ rule_id: number; normalized_value: string }>,
    activeOnly: boolean = true
  ): Promise<CIIdentifier[]> {
    if (searchCriteria.length === 0) return [];

    const pool = this.db.getPool();
    
    // Construction de la clause WHERE avec des paires (rule_id, normalized_value)
    const conditions = searchCriteria.map((_, index) => 
      `(rule_id = $${index * 2 + 1} AND normalized_value = $${index * 2 + 2})`
    ).join(' OR ');

    let query = `
      SELECT 
        identifier_id,
        ci_id,
        rule_id,
        identifier_value,
        normalized_value,
        source_data,
        is_active,
        created_at,
        deactivated_at
      FROM cmdb.ci_identifier
      WHERE (${conditions})
    `;

    if (activeOnly) {
      query += ' AND is_active = true';
    }

    query += ' ORDER BY rule_id ASC, created_at DESC';

    // Aplatissement des paramètres
    const params = searchCriteria.flatMap(criteria => [criteria.rule_id, criteria.normalized_value]);

    const result = await pool.query(query, params);
    return result.rows.map(this.mapRowToIdentifier);
  }

  /**
   * Crée un nouvel identifiant
   */
  async create(data: CIIdentifierCreateRequest): Promise<CIIdentifier> {
    const pool = this.db.getPool();
    
    const query = `
      INSERT INTO cmdb.ci_identifier (
        ci_id,
        rule_id,
        identifier_value,
        normalized_value,
        source_data,
        is_active
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING 
        identifier_id,
        ci_id,
        rule_id,
        identifier_value,
        normalized_value,
        source_data,
        is_active,
        created_at,
        deactivated_at
    `;

    const values = [
      data.ci_id,
      data.rule_id,
      data.identifier_value,
      data.normalized_value,
      JSON.stringify(data.source_data),
      data.is_active ?? true
    ];

    const result = await pool.query(query, values);
    return this.mapRowToIdentifier(result.rows[0]);
  }

  /**
   * Crée plusieurs identifiants en une transaction
   */
  async createMany(identifiers: CIIdentifierCreateRequest[]): Promise<CIIdentifier[]> {
    if (identifiers.length === 0) return [];

    const pool = this.db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const results: CIIdentifier[] = [];

      for (const data of identifiers) {
        const query = `
          INSERT INTO cmdb.ci_identifier (
            ci_id,
            rule_id,
            identifier_value,
            normalized_value,
            source_data,
            is_active
          ) VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING 
            identifier_id,
            ci_id,
            rule_id,
            identifier_value,
            normalized_value,
            source_data,
            is_active,
            created_at,
            deactivated_at
        `;

        const values = [
          data.ci_id,
          data.rule_id,
          data.identifier_value,
          data.normalized_value,
          JSON.stringify(data.source_data),
          data.is_active ?? true
        ];

        const result = await client.query(query, values);
        results.push(this.mapRowToIdentifier(result.rows[0]));
      }

      await client.query('COMMIT');
      return results;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Désactive un identifiant
   */
  async deactivate(identifierId: number): Promise<boolean> {
    const pool = this.db.getPool();
    
    const query = `
      UPDATE cmdb.ci_identifier 
      SET is_active = false, deactivated_at = NOW()
      WHERE identifier_id = $1 AND is_active = true
    `;

    const result = await pool.query(query, [identifierId]);
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Désactive tous les identifiants d'un CI pour une règle donnée
   */
  async deactivateByRuleAndCi(ruleId: number, ciId: number): Promise<number> {
    const pool = this.db.getPool();
    
    const query = `
      UPDATE cmdb.ci_identifier 
      SET is_active = false, deactivated_at = NOW()
      WHERE rule_id = $1 AND ci_id = $2 AND is_active = true
    `;

    const result = await pool.query(query, [ruleId, ciId]);
    return result.rowCount ?? 0;
  }

  /**
   * Réactive un identifiant
   */
  async reactivate(identifierId: number): Promise<boolean> {
    const pool = this.db.getPool();
    
    const query = `
      UPDATE cmdb.ci_identifier 
      SET is_active = true, deactivated_at = NULL
      WHERE identifier_id = $1 AND is_active = false
    `;

    const result = await pool.query(query, [identifierId]);
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Supprime définitivement un identifiant
   */
  async delete(identifierId: number): Promise<boolean> {
    const pool = this.db.getPool();
    
    const query = 'DELETE FROM cmdb.ci_identifier WHERE identifier_id = $1';
    const result = await pool.query(query, [identifierId]);
    
    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Supprime tous les identifiants d'un CI
   */
  async deleteByCiId(ciId: number): Promise<number> {
    const pool = this.db.getPool();
    
    const query = 'DELETE FROM cmdb.ci_identifier WHERE ci_id = $1';
    const result = await pool.query(query, [ciId]);
    
    return result.rowCount ?? 0;
  }

  /**
   * Compte les identifiants par règle
   */
  async countByRule(ruleId: number, activeOnly: boolean = true): Promise<number> {
    const pool = this.db.getPool();
    
    let query = 'SELECT COUNT(*) as count FROM cmdb.ci_identifier WHERE rule_id = $1';
    
    if (activeOnly) {
      query += ' AND is_active = true';
    }

    const result = await pool.query(query, [ruleId]);
    return parseInt(result.rows[0].count, 10);
  }

  /**
   * Récupère les statistiques d'utilisation des identifiants
   */
  async getUsageStats(): Promise<{
    total_identifiers: number;
    active_identifiers: number;
    unique_cis: number;
    unique_rules: number;
    top_rules: Array<{ rule_id: number; count: number }>;
  }> {
    const pool = this.db.getPool();
    
    const query = `
      SELECT 
        COUNT(*) as total_identifiers,
        COUNT(*) FILTER (WHERE is_active = true) as active_identifiers,
        COUNT(DISTINCT ci_id) as unique_cis,
        COUNT(DISTINCT rule_id) as unique_rules,
        jsonb_agg(
          DISTINCT jsonb_build_object(
            'rule_id', rule_id,
            'count', rule_count
          ) ORDER BY rule_count DESC
        ) FILTER (WHERE rule_count IS NOT NULL) as top_rules
      FROM cmdb.ci_identifier ci
      LEFT JOIN (
        SELECT rule_id, COUNT(*) as rule_count
        FROM cmdb.ci_identifier
        WHERE is_active = true
        GROUP BY rule_id
        ORDER BY COUNT(*) DESC
        LIMIT 10
      ) top ON ci.rule_id = top.rule_id
    `;

    const result = await pool.query(query);
    const row = result.rows[0];

    return {
      total_identifiers: parseInt(row.total_identifiers, 10),
      active_identifiers: parseInt(row.active_identifiers, 10),
      unique_cis: parseInt(row.unique_cis, 10),
      unique_rules: parseInt(row.unique_rules, 10),
      top_rules: row.top_rules || []
    };
  }

  /**
   * Trouve les doublons potentiels (même valeur normalisée, règles différentes)
   */
  async findPotentialDuplicates(limit: number = 100): Promise<Array<{
    normalized_value: string;
    identifiers: CIIdentifier[];
  }>> {
    const pool = this.db.getPool();
    
    const query = `
      SELECT 
        normalized_value,
        jsonb_agg(
          jsonb_build_object(
            'identifier_id', identifier_id,
            'ci_id', ci_id,
            'rule_id', rule_id,
            'identifier_value', identifier_value,
            'is_active', is_active
          ) ORDER BY created_at DESC
        ) as identifiers
      FROM cmdb.ci_identifier
      WHERE is_active = true
      GROUP BY normalized_value
      HAVING COUNT(DISTINCT ci_id) > 1
      ORDER BY COUNT(DISTINCT ci_id) DESC
      LIMIT $1
    `;

    const result = await pool.query(query, [limit]);
    
    return result.rows.map(row => ({
      normalized_value: row.normalized_value,
      identifiers: row.identifiers
    }));
  }

  /**
   * Mappe une ligne de base de données vers un objet CIIdentifier
   */
  private mapRowToIdentifier(row: any): CIIdentifier {
    return {
      identifier_id: row.identifier_id,
      ci_id: row.ci_id,
      rule_id: row.rule_id,
      identifier_value: row.identifier_value,
      normalized_value: row.normalized_value,
      source_data: row.source_data,
      is_active: row.is_active,
      created_at: row.created_at,
      deactivated_at: row.deactivated_at
    };
  }
}