import { DatabaseConnection } from '../config/database';
import { logger } from '../config/logger';
import {
  CIRelation,
  CIRelationType,
  CIRelationCreateRequest,
  CIRelationUpdateRequest,
  RelationQueryFilters,
  CIRelationGraph,
  RelationTypeCreateRequest,
  RelationTypeUpdateRequest,
} from '../types/relations';
import { QueryBuilder, PaginationHelper } from '../utils/query';
import { HistoryService } from '../services/HistoryService';
import { HistoryOperation, HistoryContext } from '../types/history';
import { extractRelationStateForHistory } from '../utils/history';

export class RelationModel {
  /**
   * Récupère toutes les relations avec filtres et pagination
   */
  static async findAll(filters: RelationQueryFilters = {}): Promise<{ items: CIRelation[]; total: number }> {
    const { limit = 20, offset = 0 } = filters;
    const page = Math.floor(offset / limit) + 1;
    const { page: validPage, limit: validLimit } = PaginationHelper.validatePagination(page, limit);
    const validOffset = PaginationHelper.calculateOffset(validPage, validLimit);

    const query = new QueryBuilder()
      .select([
        'r.rel_id',
        'r.rel_type_id',
        'r.src_ci_id',
        'r.dst_ci_id',
        'r.status',
        'r.valid_from',
        'r.valid_to',
        'r.discovered_by',
        'r.confidence',
        'rt.name as rel_type_name',
        'src_ci.name as src_ci_name',
        'dst_ci.name as dst_ci_name',
        'src_cls.name as src_class_name',
        'dst_cls.name as dst_class_name',
      ])
      .from('cmdb.ci_rel r')
      .leftJoin('cmdb.ci_rel_type rt', 'r.rel_type_id = rt.rel_type_id')
      .leftJoin('cmdb.ci src_ci', 'r.src_ci_id = src_ci.ci_id')
      .leftJoin('cmdb.ci dst_ci', 'r.dst_ci_id = dst_ci.ci_id')
      .leftJoin('cmdb.ci_class src_cls', 'src_ci.class_id = src_cls.class_id')
      .leftJoin('cmdb.ci_class dst_cls', 'dst_ci.class_id = dst_cls.class_id');

    // Filtres
    if (filters.rel_type_id) {
      query.where('r.rel_type_id = $' + query.addParameter(filters.rel_type_id));
    }

    if (filters.src_ci_id) {
      query.where('r.src_ci_id = $' + query.addParameter(filters.src_ci_id));
    }

    if (filters.dst_ci_id) {
      query.where('r.dst_ci_id = $' + query.addParameter(filters.dst_ci_id));
    }

    if (filters.status) {
      query.where('r.status = $' + query.addParameter(filters.status));
    }

    if (filters.src_class_id) {
      query.where('src_ci.class_id = $' + query.addParameter(filters.src_class_id));
    }

    if (filters.dst_class_id) {
      query.where('dst_ci.class_id = $' + query.addParameter(filters.dst_class_id));
    }

    // Pagination
    query.orderBy('r.rel_id', 'DESC').limit(validLimit).offset(validOffset);

    // Exécuter la requête principale
    const { query: selectQuery, parameters: selectParams } = query.build();
    const result = await DatabaseConnection.getInstance().query(selectQuery, selectParams);

    // Compter le total
    const { query: countQuery, parameters: countParams } = query.buildCount();
    const countResult = await DatabaseConnection.getInstance().query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);

    return {
      items: result.rows,
      total,
    };
  }

  /**
   * Récupère une relation par son ID
   */
  static async findById(relId: number): Promise<CIRelation | null> {
    const query = `
      SELECT 
        r.rel_id,
        r.rel_type_id,
        r.src_ci_id,
        r.dst_ci_id,
        r.status,
        r.valid_from,
        r.valid_to,
        r.discovered_by,
        r.confidence,
        rt.name as rel_type_name,
        src_ci.name as src_ci_name,
        dst_ci.name as dst_ci_name,
        src_cls.name as src_class_name,
        dst_cls.name as dst_class_name
      FROM cmdb.ci_rel r
      LEFT JOIN cmdb.ci_rel_type rt ON r.rel_type_id = rt.rel_type_id
      LEFT JOIN cmdb.ci src_ci ON r.src_ci_id = src_ci.ci_id
      LEFT JOIN cmdb.ci dst_ci ON r.dst_ci_id = dst_ci.ci_id
      LEFT JOIN cmdb.ci_class src_cls ON src_ci.class_id = src_cls.class_id
      LEFT JOIN cmdb.ci_class dst_cls ON dst_ci.class_id = dst_cls.class_id
      WHERE r.rel_id = $1
    `;

    const result = await DatabaseConnection.getInstance().query(query, [relId]);
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Récupère les relations d'un CI spécifique
   */
  static async findByCIId(ciId: number): Promise<CIRelationGraph> {
    // Récupérer les informations du CI
    const ciQuery = `
      SELECT ci.ci_id, ci.name as ci_name, cls.name as class_name
      FROM cmdb.ci
      JOIN cmdb.ci_class cls ON ci.class_id = cls.class_id
      WHERE ci.ci_id = $1
    `;
    const ciResult = await DatabaseConnection.getInstance().query(ciQuery, [ciId]);

    if (ciResult.rows.length === 0) {
      throw new Error('CI non trouvé');
    }

    const ci = ciResult.rows[0];

    // Récupérer les relations sortantes
    const outgoingQuery = `
      SELECT 
        r.rel_id,
        r.rel_type_id,
        r.src_ci_id,
        r.dst_ci_id,
        r.status,
        r.valid_from,
        r.valid_to,
        r.discovered_by,
        r.confidence,
        rt.name as rel_type_name,
        dst_ci.name as dst_ci_name,
        dst_cls.name as dst_class_name
      FROM cmdb.ci_rel r
      JOIN cmdb.ci_rel_type rt ON r.rel_type_id = rt.rel_type_id
      JOIN cmdb.ci dst_ci ON r.dst_ci_id = dst_ci.ci_id
      JOIN cmdb.ci_class dst_cls ON dst_ci.class_id = dst_cls.class_id
      WHERE r.src_ci_id = $1
      ORDER BY rt.name, dst_ci.name
    `;

    // Récupérer les relations entrantes
    const incomingQuery = `
      SELECT 
        r.rel_id,
        r.rel_type_id,
        r.src_ci_id,
        r.dst_ci_id,
        r.status,
        r.valid_from,
        r.valid_to,
        r.discovered_by,
        r.confidence,
        rt.name as rel_type_name,
        src_ci.name as src_ci_name,
        src_cls.name as src_class_name
      FROM cmdb.ci_rel r
      JOIN cmdb.ci_rel_type rt ON r.rel_type_id = rt.rel_type_id
      JOIN cmdb.ci src_ci ON r.src_ci_id = src_ci.ci_id
      JOIN cmdb.ci_class src_cls ON src_ci.class_id = src_cls.class_id
      WHERE r.dst_ci_id = $1
      ORDER BY rt.name, src_ci.name
    `;

    const [outgoingResult, incomingResult] = await Promise.all([
      DatabaseConnection.getInstance().query(outgoingQuery, [ciId]),
      DatabaseConnection.getInstance().query(incomingQuery, [ciId]),
    ]);

    return {
      ci_id: ci.ci_id,
      ci_name: ci.ci_name,
      class_name: ci.class_name,
      outgoing_relations: outgoingResult.rows,
      incoming_relations: incomingResult.rows,
    };
  }

  /**
   * Crée une nouvelle relation entre deux CI
   */
  static async create(data: CIRelationCreateRequest, historyContext?: HistoryContext): Promise<CIRelation> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Vérifier que les CI existent
      const ciCheckQuery = 'SELECT ci_id FROM cmdb.ci WHERE ci_id IN ($1, $2)';
      const ciCheckResult = await client.query(ciCheckQuery, [data.src_ci_id, data.dst_ci_id]);

      if (ciCheckResult.rows.length !== 2) {
        throw new Error("Un ou plusieurs CI n'existent pas");
      }

      // Vérifier que le type de relation existe
      const relTypeQuery = 'SELECT rel_type_id FROM cmdb.ci_rel_type WHERE rel_type_id = $1';
      const relTypeResult = await client.query(relTypeQuery, [data.rel_type_id]);

      if (relTypeResult.rows.length === 0) {
        throw new Error('Type de relation non trouvé');
      }

      // Vérifier qu'une relation similaire n'existe pas déjà
      const existingRelQuery = `
        SELECT rel_id FROM cmdb.ci_rel 
        WHERE rel_type_id = $1 AND src_ci_id = $2 AND dst_ci_id = $3
      `;
      const existingRelResult = await client.query(existingRelQuery, [
        data.rel_type_id,
        data.src_ci_id,
        data.dst_ci_id,
      ]);

      if (existingRelResult.rows.length > 0) {
        throw new Error('Une relation similaire existe déjà');
      }

      // Créer la relation
      const insertQuery = `
        INSERT INTO cmdb.ci_rel (rel_type_id, src_ci_id, dst_ci_id, status, valid_from, valid_to, discovered_by, confidence)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING rel_id
      `;

      const insertParams = [
        data.rel_type_id,
        data.src_ci_id,
        data.dst_ci_id,
        data.status || 'identified',
        data.valid_from || null,
        data.valid_to || null,
        data.discovered_by || null,
        data.confidence || null,
      ];

      const result = await client.query(insertQuery, insertParams);
      const relId = result.rows[0].rel_id;

      // Créer l'objet relation créé
      const createdRelation = {
        rel_id: relId,
        rel_type_id: data.rel_type_id,
        src_ci_id: data.src_ci_id,
        dst_ci_id: data.dst_ci_id,
        status: data.status || 'identified',
        valid_from: data.valid_from || null,
        valid_to: data.valid_to || null,
        discovered_by: data.discovered_by || null,
        confidence: data.confidence || null,
        created_at: new Date(),
      } as CIRelation;

      // Historiser la création
      try {
        const historyService = new HistoryService(DatabaseConnection.getInstance());
        const historyState = extractRelationStateForHistory(createdRelation);

        await historyService.recordRelationHistory(
          relId,
          HistoryOperation.CREATE,
          null, // pas d'anciennes valeurs pour une création
          historyState,
          historyContext, // utiliser le contexte fourni
          client,
        );
      } catch (historyError) {
        // Log l'erreur mais ne fait pas échouer la création
        logger.error("Erreur lors de l'historisation de la création de la relation:", historyError);
      }

      return createdRelation;
    });
  }

  /**
   * Met à jour une relation existante
   */
  static async update(relId: number, data: CIRelationUpdateRequest): Promise<CIRelation | null> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Vérifier que la relation existe et capturer l'état avant modification
      const existingRelation = await this.findById(relId);
      if (!existingRelation) {
        return null;
      }

      const updateFields: string[] = [];
      const updateParams: any[] = [];
      let paramIndex = 1;

      if (data.status !== undefined) {
        updateFields.push(`status = $${paramIndex++}`);
        updateParams.push(data.status);
      }

      if (data.valid_from !== undefined) {
        updateFields.push(`valid_from = $${paramIndex++}`);
        updateParams.push(data.valid_from);
      }

      if (data.valid_to !== undefined) {
        updateFields.push(`valid_to = $${paramIndex++}`);
        updateParams.push(data.valid_to);
      }

      if (data.discovered_by !== undefined) {
        updateFields.push(`discovered_by = $${paramIndex++}`);
        updateParams.push(data.discovered_by);
      }

      if (data.confidence !== undefined) {
        updateFields.push(`confidence = $${paramIndex++}`);
        updateParams.push(data.confidence);
      }

      if (updateFields.length === 0) {
        return existingRelation;
      }

      const updateQuery = `
        UPDATE cmdb.ci_rel 
        SET ${updateFields.join(', ')}
        WHERE rel_id = $${paramIndex}
      `;
      updateParams.push(relId);

      const result = await client.query(updateQuery, updateParams);

      if (result.rowCount === 0) {
        return null;
      }

      // Récupérer la relation mise à jour dans la même transaction
      const selectQuery = `
        SELECT 
          r.rel_id,
          r.rel_type_id,
          r.src_ci_id,
          r.dst_ci_id,
          r.status,
          r.valid_from,
          r.valid_to,
          r.discovered_by,
          r.confidence,
          rt.name as rel_type_name,
          src_ci.name as src_ci_name,
          dst_ci.name as dst_ci_name,
          src_cls.name as src_class_name,
          dst_cls.name as dst_class_name
        FROM cmdb.ci_rel r
        LEFT JOIN cmdb.ci_rel_type rt ON r.rel_type_id = rt.rel_type_id
        LEFT JOIN cmdb.ci src_ci ON r.src_ci_id = src_ci.ci_id
        LEFT JOIN cmdb.ci dst_ci ON r.dst_ci_id = dst_ci.ci_id
        LEFT JOIN cmdb.ci_class src_cls ON src_ci.class_id = src_cls.class_id
        LEFT JOIN cmdb.ci_class dst_cls ON dst_ci.class_id = dst_cls.class_id
        WHERE r.rel_id = $1
      `;

      const updatedResult = await client.query(selectQuery, [relId]);
      if (updatedResult.rows.length === 0) {
        return null;
      }

      const updatedRelation = updatedResult.rows[0];

      // Historiser la modification si il y a eu des changements
      try {
        const historyService = new HistoryService(DatabaseConnection.getInstance());

        // Comparer les états pour déterminer s'il y a eu des changements significatifs
        const oldState = extractRelationStateForHistory(existingRelation);
        const newState = extractRelationStateForHistory(updatedRelation);

        // Vérifier s'il y a eu vraiment des changements
        const { computeDiff, isSignificantChange } = await import('../utils/history');
        const diff = computeDiff(oldState, newState);

        if (isSignificantChange(diff.changed_fields)) {
          await historyService.recordRelationHistory(
            relId,
            HistoryOperation.UPDATE,
            oldState,
            newState,
            undefined, // pas de contexte utilisateur pour l'instant
            client,
          );
        }
      } catch (historyError) {
        // Log l'erreur mais ne fait pas échouer la mise à jour
        logger.error("Erreur lors de l'historisation de la mise à jour de la relation:", historyError);
      }

      return updatedRelation;
    });
  }

  /**
   * Supprime une relation
   */
  static async delete(relId: number): Promise<boolean> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Capturer l'état avant suppression pour l'historique
      const existingRelation = await this.findById(relId);
      if (!existingRelation) {
        return false; // Relation n'existe pas
      }

      // Historiser la suppression AVANT de supprimer
      try {
        const historyService = new HistoryService(DatabaseConnection.getInstance());
        const beforeDeleteState = extractRelationStateForHistory(existingRelation);

        await historyService.recordRelationHistory(
          relId,
          HistoryOperation.DELETE,
          beforeDeleteState,
          null, // pas de nouvelles valeurs pour une suppression
          undefined, // pas de contexte utilisateur pour l'instant
          client,
        );
      } catch (historyError) {
        // Log l'erreur mais ne fait pas échouer la suppression
        logger.error("Erreur lors de l'historisation de la suppression de la relation:", historyError);
      }

      // Procéder à la suppression
      const deleteQuery = 'DELETE FROM cmdb.ci_rel WHERE rel_id = $1';
      const result = await client.query(deleteQuery, [relId]);

      return result.rowCount > 0;
    });
  }

  /**
   * Récupère tous les types de relations
   */
  static async getRelationTypes(): Promise<CIRelationType[]> {
    const query = `
      SELECT 
        rt.rel_type_id,
        rt.name,
        rt.src_class_id,
        rt.dst_class_id,
        rt.cardinality,
        rt.is_directional,
        rt.description,
        src_cls.name as src_class_name,
        dst_cls.name as dst_class_name
      FROM cmdb.ci_rel_type rt
      LEFT JOIN cmdb.ci_class src_cls ON rt.src_class_id = src_cls.class_id
      LEFT JOIN cmdb.ci_class dst_cls ON rt.dst_class_id = dst_cls.class_id
      ORDER BY rt.name
    `;

    const result = await DatabaseConnection.getInstance().query(query);
    return result.rows;
  }

  /**
   * Récupère un type de relation par son ID
   */
  static async getRelationTypeById(relTypeId: number): Promise<CIRelationType | null> {
    const query = `
      SELECT 
        rt.rel_type_id,
        rt.name,
        rt.src_class_id,
        rt.dst_class_id,
        rt.cardinality,
        rt.is_directional,
        rt.description,
        src_cls.name as src_class_name,
        dst_cls.name as dst_class_name
      FROM cmdb.ci_rel_type rt
      LEFT JOIN cmdb.ci_class src_cls ON rt.src_class_id = src_cls.class_id
      LEFT JOIN cmdb.ci_class dst_cls ON rt.dst_class_id = dst_cls.class_id
      WHERE rt.rel_type_id = $1
    `;

    const result = await DatabaseConnection.getInstance().query(query, [relTypeId]);
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Crée un nouveau type de relation
   */
  static async createRelationType(data: RelationTypeCreateRequest): Promise<CIRelationType> {
    const insertQuery = `
      INSERT INTO cmdb.ci_rel_type (name, src_class_id, dst_class_id, cardinality, is_directional, description)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING rel_type_id
    `;

    const insertParams = [
      data.name,
      data.src_class_id || null,
      data.dst_class_id || null,
      data.cardinality || null,
      data.is_directional,
      data.description || null,
    ];

    const result = await DatabaseConnection.getInstance().query(insertQuery, insertParams);
    const relTypeId = result.rows[0].rel_type_id;

    const createdRelationType = await this.getRelationTypeById(relTypeId);
    if (!createdRelationType) {
      throw new Error('Erreur lors de la création du type de relation');
    }
    return createdRelationType;
  }

  /**
   * Met à jour un type de relation existant
   */
  static async updateRelationType(relTypeId: number, data: RelationTypeUpdateRequest): Promise<CIRelationType | null> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Construire la requête de mise à jour dynamiquement
      const updateFields: string[] = [];
      const updateParams: any[] = [];
      let paramIndex = 1;

      if (data.name !== undefined) {
        updateFields.push(`name = $${paramIndex++}`);
        updateParams.push(data.name);
      }

      if (data.src_class_id !== undefined) {
        updateFields.push(`src_class_id = $${paramIndex++}`);
        updateParams.push(data.src_class_id);
      }

      if (data.dst_class_id !== undefined) {
        updateFields.push(`dst_class_id = $${paramIndex++}`);
        updateParams.push(data.dst_class_id);
      }

      if (data.cardinality !== undefined) {
        updateFields.push(`cardinality = $${paramIndex++}`);
        updateParams.push(data.cardinality);
      }

      if (data.is_directional !== undefined) {
        updateFields.push(`is_directional = $${paramIndex++}`);
        updateParams.push(data.is_directional);
      }

      if (data.description !== undefined) {
        updateFields.push(`description = $${paramIndex++}`);
        updateParams.push(data.description);
      }

      if (updateFields.length === 0) {
        // Aucune modification, retourner le type existant
        return await this.getRelationTypeById(relTypeId);
      }

      const updateQuery = `
        UPDATE cmdb.ci_rel_type 
        SET ${updateFields.join(', ')}
        WHERE rel_type_id = $${paramIndex}
        RETURNING rel_type_id, name, src_class_id, dst_class_id, cardinality, is_directional, description
      `;
      updateParams.push(relTypeId);

      const result = await client.query(updateQuery, updateParams);

      if (result.rowCount === 0) {
        return null;
      }

      return result.rows[0];
    });
  }

  /**
   * Supprime un type de relation
   */
  static async deleteRelationType(relTypeId: number): Promise<boolean> {
    const query = 'DELETE FROM cmdb.ci_rel_type WHERE rel_type_id = $1';
    const result = await DatabaseConnection.getInstance().query(query, [relTypeId]);
    return result.rowCount > 0;
  }
}
