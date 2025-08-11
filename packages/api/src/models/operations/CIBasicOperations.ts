import { DatabaseConnection } from '../../config/database';
import { logger } from '../../config/logger';
import { ConfigurationItem, CICreateRequest, CIUpdateRequest } from '../../types/ci';
import { EAVHelper } from '../../utils/eav';
import { HistoryService } from '../../services/HistoryService';
import { HistoryOperation, HistoryContext } from '../../types/history';
// Removed import for non-existent function

/**
 * Basic CRUD operations for Configuration Items
 */
export class CIBasicOperations {
  /**
   * Valide et sauvegarde les attributs d'un CI
   */
  private static async validateAndSaveAttributes(
    client: any,
    ciId: number,
    classId: number,
    attributes: Record<string, any>,
  ): Promise<void> {
    // Récupérer les définitions d'attributs pour la classe et toutes ses classes parentes (héritage)
    const attrDefsQuery = `
      WITH RECURSIVE class_hierarchy AS (
        -- Base case: start with the given class
        SELECT class_id, parent_class_id FROM cmdb.ci_class WHERE class_id = $1
        UNION
        -- Recursive case: get parent classes
        SELECT c.class_id, c.parent_class_id 
        FROM cmdb.ci_class c
        INNER JOIN class_hierarchy ch ON c.class_id = ch.parent_class_id
      )
      SELECT DISTINCT attr_id, name, data_type, is_multi, is_required 
      FROM cmdb.ci_attr_def cad
      INNER JOIN class_hierarchy ch ON cad.class_id = ch.class_id
    `;
    const attrDefs = await client.query(attrDefsQuery, [classId]);
    const attrDefMap = new Map(attrDefs.rows.map((def: any) => [def.name, def] as [string, any]));

    // Valider les attributs requis
    const missingRequired: string[] = [];
    for (const [name, attrDef] of attrDefMap.entries()) {
      const nameStr = name as string;
      if (
        (attrDef as any).is_required &&
        (!attributes[nameStr] || attributes[nameStr] === null || attributes[nameStr] === '')
      ) {
        missingRequired.push(nameStr);
      }
    }

    if (missingRequired.length > 0) {
      throw new Error(`Attributs requis manquants: ${missingRequired.join(', ')}`);
    }

    // Sauvegarder les attributs
    await this.saveAttributes(client, ciId, classId, attributes, attrDefMap as Map<string, any>);
  }

  /**
   * Sauvegarde les attributs d'un CI
   */
  private static async saveAttributes(
    client: any,
    ciId: number,
    classId: number,
    attributes: Record<string, any>,
    attrDefMap?: Map<string, any>,
  ): Promise<void> {
    // Si pas de map fournie, la récupérer
    if (!attrDefMap) {
      // Récupérer les définitions d'attributs pour la classe et toutes ses classes parentes (héritage)
      const attrDefsQuery = `
        WITH RECURSIVE class_hierarchy AS (
          -- Base case: start with the given class
          SELECT class_id, parent_class_id FROM cmdb.ci_class WHERE class_id = $1
          UNION
          -- Recursive case: get parent classes
          SELECT c.class_id, c.parent_class_id 
          FROM cmdb.ci_class c
          INNER JOIN class_hierarchy ch ON c.class_id = ch.parent_class_id
        )
        SELECT DISTINCT attr_id, name, data_type, is_multi 
        FROM cmdb.ci_attr_def cad
        INNER JOIN class_hierarchy ch ON cad.class_id = ch.class_id
      `;
      const attrDefs = await client.query(attrDefsQuery, [classId]);
      attrDefMap = new Map(attrDefs.rows.map((def: any) => [def.name, def] as [string, any]));
    }

    for (const [attrName, value] of Object.entries(attributes)) {
      const attrDef = attrDefMap.get(attrName);
      if (!attrDef) {
        continue; // Ignorer les attributs non définis
      }

      const values = (attrDef as any).is_multi ? (Array.isArray(value) ? value : [value]) : [value];

      for (const val of values) {
        if (val !== null && val !== undefined) {
          const preparedValue = EAVHelper.prepareValueForInsert(val, (attrDef as any).data_type);

          const insertQuery = `
            INSERT INTO cmdb.ci_attr_val (ci_id, attr_id, val_string, val_number, val_bool, val_date, val_ts, val_json, val_ref_ci, val_inet, val_cidr)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          `;

          await client.query(insertQuery, [
            ciId,
            (attrDef as any).attr_id,
            (preparedValue as any).val_string || null,
            (preparedValue as any).val_number || null,
            (preparedValue as any).val_bool || null,
            (preparedValue as any).val_date || null,
            (preparedValue as any).val_ts || null,
            (preparedValue as any).val_json || null,
            (preparedValue as any).val_ref_ci || null,
            (preparedValue as any).val_inet || null,
            (preparedValue as any).val_cidr || null,
          ]);
        }
      }
    }
  }
  /**
   * Crée un nouveau CI avec ses attributs
   */
  static async create(data: CICreateRequest, historyContext?: HistoryContext): Promise<ConfigurationItem> {
    const db = DatabaseConnection.getInstance();
    const pool = db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Valider que la classe existe
      const classQuery = 'SELECT class_id, name FROM cmdb.ci_class WHERE class_id = $1';
      const classResult = await client.query(classQuery, [data.class_id]);

      if (classResult.rows.length === 0) {
        throw new Error(`Classe CI avec l'ID ${data.class_id} non trouvée`);
      }

      // Validation de l'external_key unique si fourni
      if (data.external_key) {
        const existingQuery = 'SELECT ci_id FROM cmdb.ci WHERE external_key = $1';
        const existingResult = await client.query(existingQuery, [data.external_key]);

        if (existingResult.rows.length > 0) {
          throw new Error(`Un CI avec l'external_key '${data.external_key}' existe déjà`);
        }
      }

      // Insertion du CI
      const insertCIQuery = `
        INSERT INTO cmdb.ci (class_id, name, external_key, status, env_id, org_id, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        RETURNING ci_id, class_id, name, external_key, status, env_id, org_id, created_at, updated_at
      `;

      const ciParams = [
        data.class_id,
        data.name,
        data.external_key || null,
        data.status || 'active',
        data.env_id || null,
        data.org_id || null,
      ];

      const ciResult = await client.query(insertCIQuery, ciParams);
      const newCI = ciResult.rows[0];

      // Validation et insertion des attributs
      await this.validateAndSaveAttributes(client, Number(newCI.ci_id), Number(data.class_id), data.attributes || {});

      // Historisation (always record history with default context if none provided)
      const defaultHistoryContext: HistoryContext = historyContext || { user_name: 'system' };
      const historyService = new HistoryService(db);

      // Convert input attributes to the expected format for history
      const formattedAttributes = data.attributes ? this.formatAttributesForHistory(data.attributes) : {};

      const ciState = this.extractCIStateForHistory(newCI, formattedAttributes);
      await historyService.recordCIHistory(
        newCI.ci_id,
        HistoryOperation.CREATE,
        null, // Pas d'anciennes valeurs pour une création
        ciState,
        defaultHistoryContext,
      );

      await client.query('COMMIT');

      logger.info(`CI créé avec succès: ${newCI.name} (ID: ${newCI.ci_id})`);

      // Récupérer le CI complet avec ses attributs
      const { CIQueryOperations } = await import('./CIQueryOperations');
      const fullCI = await CIQueryOperations.findById(newCI.ci_id);
      return fullCI!;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Erreur lors de la création du CI:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Met à jour un CI existant
   */
  static async update(
    ciId: number,
    data: CIUpdateRequest,
    historyContext?: HistoryContext,
  ): Promise<ConfigurationItem> {
    const db = DatabaseConnection.getInstance();
    const pool = db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Vérifier que le CI existe et récupérer l'état actuel pour l'historique
      const { CIQueryOperations } = await import('./CIQueryOperations');
      const existingCI = await CIQueryOperations.findById(Number(ciId));
      if (!existingCI) {
        throw new Error('CI non trouvé');
      }

      const oldState = this.extractCIStateForHistory(existingCI, existingCI.attributes || {});

      // Validation de l'external_key unique si fourni et différent
      if (data.external_key && data.external_key !== existingCI.external_key) {
        const existingQuery = 'SELECT ci_id FROM cmdb.ci WHERE external_key = $1 AND ci_id != $2';
        const existingResult = await client.query(existingQuery, [data.external_key, ciId]);

        if (existingResult.rows.length > 0) {
          throw new Error(`Un CI avec l'external_key '${data.external_key}' existe déjà`);
        }
      }

      // Construire la requête de mise à jour dynamiquement
      const updates: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      if (data.name !== undefined) {
        updates.push(`name = $${paramIndex++}`);
        params.push(data.name);
      }

      if (data.external_key !== undefined) {
        updates.push(`external_key = $${paramIndex++}`);
        params.push(data.external_key);
      }

      if (data.status !== undefined) {
        updates.push(`status = $${paramIndex++}`);
        params.push(data.status);
      }

      if (data.env_id !== undefined) {
        updates.push(`env_id = $${paramIndex++}`);
        params.push(data.env_id);
      }

      if (data.org_id !== undefined) {
        updates.push(`org_id = $${paramIndex++}`);
        params.push(data.org_id);
      }

      // Toujours mettre à jour updated_at
      updates.push(`updated_at = NOW()`);

      if (updates.length > 1) {
        // Il y a des champs à mettre à jour (plus que updated_at)
        const updateQuery = `
          UPDATE cmdb.ci 
          SET ${updates.join(', ')}
          WHERE ci_id = $${paramIndex}
          RETURNING ci_id, class_id, name, external_key, status, env_id, org_id, created_at, updated_at
        `;

        params.push(ciId);
        await client.query(updateQuery, params);
      }

      // Mise à jour des attributs si fournis
      if (data.attributes && Object.keys(data.attributes).length > 0) {
        // Supprimer les anciens attributs
        await client.query('DELETE FROM cmdb.ci_attr_val WHERE ci_id = $1', [ciId]);

        // Insérer les nouveaux attributs
        await this.saveAttributes(client, Number(ciId), Number(existingCI.class_id), data.attributes);
      }

      // Historisation (always record history with default context if none provided)
      const defaultHistoryContext: HistoryContext = historyContext || { user_name: 'system' };

      // Create new state by merging the existing CI with updates
      const newState = {
        ci_id: ciId,
        class_id: existingCI.class_id,
        name: data.name !== undefined ? data.name : existingCI.name,
        external_key: data.external_key !== undefined ? data.external_key : existingCI.external_key,
        status: data.status !== undefined ? data.status : existingCI.status,
        env_id: data.env_id !== undefined ? data.env_id : existingCI.env_id,
        org_id: data.org_id !== undefined ? data.org_id : existingCI.org_id,
        attributes: data.attributes ? this.formatAttributesForHistory(data.attributes) : existingCI.attributes || {},
      };

      const historyService = new HistoryService(db);

      // Only record history if there are actual changes
      if (this.hasSignificantChanges(oldState, newState)) {
        await historyService.recordCIHistory(ciId, HistoryOperation.UPDATE, oldState, newState, defaultHistoryContext);
      }

      await client.query('COMMIT');

      logger.info(`CI mis à jour avec succès: ID ${ciId}`);

      // Récupérer le CI complet mis à jour
      const updatedCI = await CIQueryOperations.findById(ciId);
      return updatedCI!;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Erreur lors de la mise à jour du CI:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Supprime un CI et ses attributs
   */
  static async delete(ciId: number, historyContext?: HistoryContext): Promise<boolean> {
    const db = DatabaseConnection.getInstance();
    const pool = db.getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Vérifier que le CI existe et récupérer l'état actuel pour l'historique
      const { CIQueryOperations } = await import('./CIQueryOperations');
      const existingCI = await CIQueryOperations.findById(Number(ciId));
      if (!existingCI) {
        // CI n'existe pas, retourner false sans lever d'erreur
        await client.query('ROLLBACK');
        return false;
      }

      const oldState = this.extractCIStateForHistory(existingCI);

      // Vérifier s'il y a des relations qui empêchent la suppression
      const relationsQuery = `
        SELECT COUNT(*) as count 
        FROM cmdb.ci_rel 
        WHERE src_ci_id = $1 OR dst_ci_id = $1
      `;
      const relationsResult = await client.query(relationsQuery, [ciId]);
      const relationCount = parseInt(relationsResult.rows[0].count);

      if (relationCount > 0) {
        throw new Error(
          `Impossible de supprimer le CI: il est référencé dans ${relationCount} relation(s). Supprimez d'abord les relations.`,
        );
      }

      // Historisation avant suppression (always record history with default context if none provided)
      const defaultHistoryContext: HistoryContext = historyContext || { user_name: 'system' };
      const historyService = new HistoryService(db);
      await historyService.recordCIHistory(ciId, HistoryOperation.DELETE, oldState, null, defaultHistoryContext);

      // Supprimer les attributs
      await client.query('DELETE FROM cmdb.ci_attr_val WHERE ci_id = $1', [ciId]);

      // Supprimer le CI
      const deleteQuery = 'DELETE FROM cmdb.ci WHERE ci_id = $1';
      const result = await client.query(deleteQuery, [ciId]);

      await client.query('COMMIT');

      logger.info(`CI supprimé avec succès: ID ${ciId}`);

      return (result.rowCount || 0) > 0;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Erreur lors de la suppression du CI:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Extrait l'état d'un CI pour l'historisation
   */
  private static extractCIStateForHistory(ci: any, fallbackAttributes?: Record<string, any>): any {
    // Use the CI's attributes if available, otherwise fallback to provided attributes
    let attributesToUse = ci.attributes || fallbackAttributes || {};

    // If attributes are in array format (from findById), convert to object format for history
    if (Array.isArray(ci.attributes)) {
      const attrObj: Record<string, any> = {};
      for (const attr of ci.attributes) {
        attrObj[attr.name] = { value: attr.value };
      }
      attributesToUse = attrObj;
    } else if (ci.attributes && !this.areAttributesFormatted(ci.attributes)) {
      // If attributes are from findById (direct values), format them for history
      attributesToUse = this.formatAttributesForHistory(ci.attributes);
    }

    return {
      ci_id: ci.ci_id,
      class_id: ci.class_id,
      name: ci.name,
      external_key: ci.external_key,
      status: ci.status,
      env_id: ci.env_id,
      org_id: ci.org_id,
      attributes: attributesToUse,
    };
  }

  /**
   * Formate les attributs pour l'historisation
   */
  private static formatAttributesForHistory(attributes: Record<string, any>): Record<string, any> {
    const formatted: Record<string, any> = {};
    for (const [key, value] of Object.entries(attributes)) {
      formatted[key] = { value };
    }
    return formatted;
  }

  /**
   * Vérifie s'il y a des changements significatifs entre deux états
   */
  private static hasSignificantChanges(oldState: any, newState: any): boolean {
    // Compare basic fields
    const fieldsToCompare = ['name', 'external_key', 'status', 'env_id', 'org_id'];

    for (const field of fieldsToCompare) {
      if (oldState[field] !== newState[field]) {
        return true;
      }
    }

    // Normalize attributes for comparison
    const normalizeAttributes = (attrs: any) => {
      if (
        !attrs ||
        (Array.isArray(attrs) && attrs.length === 0) ||
        (typeof attrs === 'object' && Object.keys(attrs).length === 0)
      ) {
        return {};
      }
      return attrs;
    };

    // Compare attributes with normalization
    const oldAttrs = JSON.stringify(normalizeAttributes(oldState.attributes));
    const newAttrs = JSON.stringify(normalizeAttributes(newState.attributes));

    return oldAttrs !== newAttrs;
  }

  /**
   * Vérifie si les attributs sont déjà formatés pour l'historisation
   */
  private static areAttributesFormatted(attributes: Record<string, any>): boolean {
    // Check if any attribute has the { value: ... } format
    for (const [, value] of Object.entries(attributes)) {
      if (typeof value === 'object' && value !== null && 'value' in value) {
        return true;
      }
    }
    return false;
  }
}
