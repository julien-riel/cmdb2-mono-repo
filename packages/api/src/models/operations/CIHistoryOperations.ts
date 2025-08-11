import { DatabaseConnection } from '../../config/database';
import { CIHistory } from '../../types/ci';

/**
 * History-related operations for Configuration Items
 */
export class CIHistoryOperations {
  /**
   * Récupère l'historique d'un CI
   */
  static async getHistory(ciId: number, limit: number = 50): Promise<CIHistory[]> {
    const db = DatabaseConnection.getInstance();

    const query = `
      SELECT 
        history_id,
        ci_id,
        operation,
        old_values,
        new_values,
        changed_at,
        changed_by
      FROM cmdb.ci_history 
      WHERE ci_id = $1 
      ORDER BY changed_at DESC 
      LIMIT $2
    `;

    const result = await db.query(query, [ciId, limit]);

    return result.rows.map((row: any) => ({
      ...row,
      old_values: row.old_values || null,
      new_values: row.new_values || null,
      user_name: row.changed_by, // Map changed_by to user_name for API compatibility
    }));
  }
}
