/**
 * Modèle pour les événements IRE
 */

import { Pool } from 'pg';
import { DatabaseConnection } from '../../config/database';
import { 
  IREEvent, 
  IREEventCreateRequest, 
  IREEventFilters,
  IREEventType,
  IREEventStatus,
  IREEventStats
} from '../types/events';

export class IREEventModel {
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  /**
   * Récupère les événements selon les filtres
   */
  async findAll(filters: IREEventFilters = {}): Promise<{ events: IREEvent[]; total: number }> {
    const pool = this.db.getPool();
    
    // Construction de la requête avec filtres
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];
    let paramIndex = 1;

    if (filters.ci_id !== undefined) {
      whereClause += ` AND ci_id = $${paramIndex++}`;
      params.push(filters.ci_id);
    }

    if (filters.event_type !== undefined) {
      if (Array.isArray(filters.event_type)) {
        whereClause += ` AND event_type = ANY($${paramIndex++})`;
        params.push(filters.event_type);
      } else {
        whereClause += ` AND event_type = $${paramIndex++}`;
        params.push(filters.event_type);
      }
    }

    if (filters.status !== undefined) {
      if (Array.isArray(filters.status)) {
        whereClause += ` AND status = ANY($${paramIndex++})`;
        params.push(filters.status);
      } else {
        whereClause += ` AND status = $${paramIndex++}`;
        params.push(filters.status);
      }
    }

    if (filters.source !== undefined) {
      if (Array.isArray(filters.source)) {
        whereClause += ` AND source = ANY($${paramIndex++})`;
        params.push(filters.source);
      } else {
        whereClause += ` AND source = $${paramIndex++}`;
        params.push(filters.source);
      }
    }

    if (filters.date_from) {
      whereClause += ` AND created_at >= $${paramIndex++}`;
      params.push(filters.date_from);
    }

    if (filters.date_to) {
      whereClause += ` AND created_at <= $${paramIndex++}`;
      params.push(filters.date_to);
    }

    if (filters.processed_by) {
      whereClause += ` AND processed_by = $${paramIndex++}`;
      params.push(filters.processed_by);
    }

    if (filters.has_errors) {
      whereClause += ` AND error_details IS NOT NULL`;
    }

    if (filters.has_conflicts) {
      whereClause += ` AND jsonb_array_length(conflicts_detected) > 0`;
    }

    // Requête de comptage
    const countQuery = `SELECT COUNT(*) as total FROM cmdb.ire_event ${whereClause}`;
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].total, 10);

    // Requête principale avec pagination
    let mainQuery = `
      SELECT 
        event_id,
        ci_id,
        event_type,
        status,
        source,
        rules_applied,
        identifiers_found,
        conflicts_detected,
        reconciliation_decisions,
        input_data,
        output_data,
        error_details,
        processing_time_ms,
        created_at,
        processed_by
      FROM cmdb.ire_event 
      ${whereClause}
      ORDER BY created_at DESC
    `;

    if (filters.limit) {
      mainQuery += ` LIMIT $${paramIndex++}`;
      params.push(filters.limit);
    }

    if (filters.offset) {
      mainQuery += ` OFFSET $${paramIndex++}`;
      params.push(filters.offset);
    }

    const result = await pool.query(mainQuery, params);
    const events = result.rows.map(this.mapRowToEvent);

    return { events, total };
  }

  /**
   * Récupère un événement par son ID
   */
  async findById(eventId: number): Promise<IREEvent | null> {
    const pool = this.db.getPool();
    
    const query = `
      SELECT 
        event_id,
        ci_id,
        event_type,
        status,
        source,
        rules_applied,
        identifiers_found,
        conflicts_detected,
        reconciliation_decisions,
        input_data,
        output_data,
        error_details,
        processing_time_ms,
        created_at,
        processed_by
      FROM cmdb.ire_event
      WHERE event_id = $1
    `;

    const result = await pool.query(query, [eventId]);
    return result.rows.length > 0 ? this.mapRowToEvent(result.rows[0]) : null;
  }

  /**
   * Crée un nouvel événement IRE
   */
  async create(data: IREEventCreateRequest): Promise<IREEvent> {
    const pool = this.db.getPool();
    
    const query = `
      INSERT INTO cmdb.ire_event (
        ci_id,
        event_type,
        status,
        source,
        rules_applied,
        identifiers_found,
        conflicts_detected,
        reconciliation_decisions,
        input_data,
        output_data,
        error_details,
        processing_time_ms,
        processed_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING 
        event_id,
        ci_id,
        event_type,
        status,
        source,
        rules_applied,
        identifiers_found,
        conflicts_detected,
        reconciliation_decisions,
        input_data,
        output_data,
        error_details,
        processing_time_ms,
        created_at,
        processed_by
    `;

    const values = [
      data.ci_id,
      data.event_type,
      data.status,
      data.source,
      JSON.stringify(data.rules_applied || []),
      JSON.stringify(data.identifiers_found || []),
      JSON.stringify(data.conflicts_detected || []),
      JSON.stringify(data.reconciliation_decisions || []),
      data.input_data ? JSON.stringify(data.input_data) : null,
      data.output_data ? JSON.stringify(data.output_data) : null,
      data.error_details,
      data.processing_time_ms,
      data.processed_by
    ];

    const result = await pool.query(query, values);
    return this.mapRowToEvent(result.rows[0]);
  }

  /**
   * Crée plusieurs événements en lot
   */
  async createBatch(events: IREEventCreateRequest[]): Promise<IREEvent[]> {
    if (events.length === 0) return [];

    const pool = this.db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const results: IREEvent[] = [];

      for (const data of events) {
        const query = `
          INSERT INTO cmdb.ire_event (
            ci_id,
            event_type,
            status,
            source,
            rules_applied,
            identifiers_found,
            conflicts_detected,
            reconciliation_decisions,
            input_data,
            output_data,
            error_details,
            processing_time_ms,
            processed_by
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          RETURNING 
            event_id,
            ci_id,
            event_type,
            status,
            source,
            rules_applied,
            identifiers_found,
            conflicts_detected,
            reconciliation_decisions,
            input_data,
            output_data,
            error_details,
            processing_time_ms,
            created_at,
            processed_by
        `;

        const values = [
          data.ci_id,
          data.event_type,
          data.status,
          data.source,
          JSON.stringify(data.rules_applied || []),
          JSON.stringify(data.identifiers_found || []),
          JSON.stringify(data.conflicts_detected || []),
          JSON.stringify(data.reconciliation_decisions || []),
          data.input_data ? JSON.stringify(data.input_data) : null,
          data.output_data ? JSON.stringify(data.output_data) : null,
          data.error_details,
          data.processing_time_ms,
          data.processed_by
        ];

        const result = await client.query(query, values);
        results.push(this.mapRowToEvent(result.rows[0]));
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
   * Récupère les statistiques des événements
   */
  async getStats(dateFrom?: Date, dateTo?: Date): Promise<IREEventStats> {
    const pool = this.db.getPool();
    
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];
    let paramIndex = 1;

    if (dateFrom) {
      whereClause += ` AND created_at >= $${paramIndex++}`;
      params.push(dateFrom);
    }

    if (dateTo) {
      whereClause += ` AND created_at <= $${paramIndex++}`;
      params.push(dateTo);
    }

    const query = `
      WITH stats AS (
        SELECT 
          COUNT(*) as total_events,
          COUNT(*) FILTER (WHERE event_type = 'identify') as identify_events,
          COUNT(*) FILTER (WHERE event_type = 'reconcile') as reconcile_events,
          COUNT(*) FILTER (WHERE event_type = 'upsert') as upsert_events,
          COUNT(*) FILTER (WHERE event_type = 'conflict') as conflict_events,
          COUNT(*) FILTER (WHERE event_type = 'error') as error_events,
          COUNT(*) FILTER (WHERE status = 'success') as success_events,
          COUNT(*) FILTER (WHERE status = 'warning') as warning_events,
          COUNT(*) FILTER (WHERE status = 'error') as error_status_events,
          AVG(processing_time_ms) as avg_processing_time,
          COUNT(DISTINCT source) as unique_sources
        FROM cmdb.ire_event 
        ${whereClause}
      ),
      source_stats AS (
        SELECT 
          source,
          COUNT(*) as count,
          COUNT(*) FILTER (WHERE status = 'success') * 100.0 / COUNT(*) as success_rate
        FROM cmdb.ire_event 
        ${whereClause}
        GROUP BY source
        ORDER BY count DESC
        LIMIT 10
      ),
      recent_errors AS (
        SELECT 
          event_id,
          ci_id,
          event_type,
          status,
          source,
          error_details,
          created_at,
          processed_by
        FROM cmdb.ire_event 
        WHERE ${whereClause.replace('WHERE 1=1', '1=1')} AND status = 'error'
        ORDER BY created_at DESC
        LIMIT 5
      )
      SELECT 
        s.*,
        jsonb_agg(DISTINCT ss.*) as source_stats,
        jsonb_agg(DISTINCT re.*) as recent_errors
      FROM stats s
      CROSS JOIN source_stats ss
      CROSS JOIN recent_errors re
      GROUP BY s.total_events, s.identify_events, s.reconcile_events, 
               s.upsert_events, s.conflict_events, s.error_events,
               s.success_events, s.warning_events, s.error_status_events,
               s.avg_processing_time, s.unique_sources
    `;

    const result = await pool.query(query, params);
    const row = result.rows[0];

    if (!row || row.total_events === 0) {
      return {
        total_events: 0,
        events_by_type: {
          identify: 0,
          reconcile: 0,
          upsert: 0,
          conflict: 0,
          error: 0
        },
        events_by_status: {
          success: 0,
          warning: 0,
          error: 0
        },
        events_by_source: {},
        success_rate: 0,
        average_processing_time_ms: 0,
        most_active_sources: [],
        recent_errors: []
      };
    }

    const totalEvents = parseInt(row.total_events, 10);
    
    return {
      total_events: totalEvents,
      events_by_type: {
        identify: parseInt(row.identify_events, 10),
        reconcile: parseInt(row.reconcile_events, 10),
        upsert: parseInt(row.upsert_events, 10),
        conflict: parseInt(row.conflict_events, 10),
        error: parseInt(row.error_events, 10)
      },
      events_by_status: {
        success: parseInt(row.success_events, 10),
        warning: parseInt(row.warning_events, 10),
        error: parseInt(row.error_status_events, 10)
      },
      events_by_source: row.source_stats?.reduce((acc: any, stat: any) => {
        acc[stat.source] = stat.count;
        return acc;
      }, {}) || {},
      success_rate: totalEvents > 0 ? (parseInt(row.success_events, 10) / totalEvents) * 100 : 0,
      average_processing_time_ms: parseFloat(row.avg_processing_time) || 0,
      most_active_sources: row.source_stats?.map((stat: any) => ({
        source: stat.source,
        count: stat.count,
        success_rate: parseFloat(stat.success_rate) || 0
      })) || [],
      recent_errors: row.recent_errors?.map(this.mapRowToEvent) || []
    };
  }

  /**
   * Supprime les anciens événements
   */
  async cleanup(olderThanDays: number): Promise<number> {
    const pool = this.db.getPool();
    
    const query = `
      DELETE FROM cmdb.ire_event 
      WHERE created_at < NOW() - INTERVAL '${olderThanDays} days'
    `;

    const result = await pool.query(query);
    return result.rowCount ?? 0;
  }

  /**
   * Archive les événements anciens vers une table d'archive
   */
  async archive(olderThanDays: number): Promise<{ archived: number; deleted: number }> {
    const pool = this.db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Créer la table d'archive si elle n'existe pas
      await client.query(`
        CREATE TABLE IF NOT EXISTS cmdb.ire_event_archive (
          LIKE cmdb.ire_event INCLUDING ALL
        )
      `);

      // Copier vers l'archive
      const archiveQuery = `
        INSERT INTO cmdb.ire_event_archive 
        SELECT * FROM cmdb.ire_event 
        WHERE created_at < NOW() - INTERVAL '${olderThanDays} days'
      `;
      const archiveResult = await client.query(archiveQuery);

      // Supprimer les originaux
      const deleteQuery = `
        DELETE FROM cmdb.ire_event 
        WHERE created_at < NOW() - INTERVAL '${olderThanDays} days'
      `;
      const deleteResult = await client.query(deleteQuery);

      await client.query('COMMIT');

      return {
        archived: archiveResult.rowCount ?? 0,
        deleted: deleteResult.rowCount ?? 0
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Mappe une ligne de base de données vers un objet IREEvent
   */
  private mapRowToEvent(row: any): IREEvent {
    return {
      event_id: row.event_id,
      ci_id: row.ci_id,
      event_type: row.event_type,
      status: row.status,
      source: row.source,
      rules_applied: row.rules_applied || [],
      identifiers_found: row.identifiers_found || [],
      conflicts_detected: row.conflicts_detected || [],
      reconciliation_decisions: row.reconciliation_decisions || [],
      input_data: row.input_data,
      output_data: row.output_data,
      error_details: row.error_details,
      processing_time_ms: row.processing_time_ms,
      created_at: row.created_at,
      processed_by: row.processed_by
    };
  }
}