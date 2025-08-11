import { DatabaseConnection } from '../../config/database';
import { CIClass, CIEnvironment, CIAttributeDefinition } from '../../types/ci';

/**
 * Metadata operations for Configuration Items (classes, environments, attributes)
 */
export class CIMetadataOperations {
  /**
   * Récupère toutes les classes CI
   */
  static async getClasses(): Promise<CIClass[]> {
    const db = DatabaseConnection.getInstance();
    const query = 'SELECT class_id, name, description, is_abstract, parent_class_id FROM cmdb.ci_class ORDER BY name';
    const result = await db.query(query);
    return result.rows;
  }

  /**
   * Récupère tous les environnements
   */
  static async getEnvironments(): Promise<CIEnvironment[]> {
    const db = DatabaseConnection.getInstance();
    const query = 'SELECT env_id, name, description FROM cmdb.ci_environment ORDER BY name';
    const result = await db.query(query);
    return result.rows;
  }

  /**
   * Récupère les définitions d'attributs pour une classe donnée
   */
  static async getAttributeDefinitions(classId: number): Promise<CIAttributeDefinition[]> {
    const db = DatabaseConnection.getInstance();

    const query = `
      SELECT 
        attr_id,
        class_id,
        name,
        data_type,
        is_required,
        is_multi,
        allowed_values,
        description
      FROM cmdb.ci_attr_def 
      WHERE class_id = $1 
      ORDER BY name
    `;

    const result = await db.query(query, [classId]);

    return result.rows.map((row: any) => ({
      ...row,
      allowed_values: row.allowed_values ? JSON.parse(row.allowed_values) : null,
    }));
  }
}
