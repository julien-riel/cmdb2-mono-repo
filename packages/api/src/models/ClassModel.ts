import { DatabaseConnection } from '../config/database';
import { CIClass, CIAttributeDefinition, AttributeDataType } from '../types/ci';
import { validateStringId } from '../utils/validation';

export interface ClassCreateRequest {
  name: string;
  description?: string;
  is_abstract?: boolean;
  parent_class_id?: string;
}

export interface ClassUpdateRequest {
  name?: string;
  description?: string;
  is_abstract?: boolean;
  parent_class_id?: string;
}

export interface AttributeCreateRequest {
  name: string;
  data_type: AttributeDataType;
  is_required?: boolean;
  is_multi?: boolean;
  allowed_values?: string[];
  units?: string;
  description?: string;
}

export interface AttributeUpdateRequest {
  name?: string;
  data_type?: AttributeDataType;
  is_required?: boolean;
  is_multi?: boolean;
  allowed_values?: string[];
  units?: string;
  description?: string;
}

export class ClassModel {
  /**
   * Récupère toutes les classes CI
   */
  static async findAll(): Promise<CIClass[]> {
    const query = `
      SELECT class_id, parent_class_id, name, description, is_abstract
      FROM cmdb.ci_class 
      ORDER BY name
    `;

    const result = await DatabaseConnection.getInstance().query(query);
    return result.rows;
  }

  /**
   * Récupère une classe par son ID
   */
  static async findById(classId: number): Promise<CIClass | null> {
    const query = `
      SELECT class_id, parent_class_id, name, description, is_abstract      FROM cmdb.ci_class 
      WHERE class_id = $1
    `;

    const result = await DatabaseConnection.getInstance().query(query, [classId]);
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Récupère une classe par son nom
   */
  static async findByName(name: string): Promise<CIClass | null> {
    const query = `
      SELECT class_id, parent_class_id, name, description, is_abstract      FROM cmdb.ci_class 
      WHERE name = $1
    `;

    const result = await DatabaseConnection.getInstance().query(query, [name]);
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Crée une nouvelle classe CI
   */
  static async create(data: ClassCreateRequest): Promise<CIClass> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Vérifier que le nom n'existe pas déjà
      const existingClass = await this.findByName(data.name);
      if (existingClass) {
        throw new Error(`Une classe avec le nom "${data.name}" existe déjà`);
      }

      // Vérifier que la classe parente existe si spécifiée
      if (data.parent_class_id) {
        const numericParentClassId = validateStringId(data.parent_class_id, 'Parent Class ID');
        const parentClass = await this.findById(numericParentClassId);
        if (!parentClass) {
          throw new Error(`La classe parente avec l'ID ${data.parent_class_id} n'existe pas`);
        }
      }

      const query = `
        INSERT INTO cmdb.ci_class (name, description, is_abstract, parent_class_id)
        VALUES ($1, $2, $3, $4)
        RETURNING class_id, parent_class_id, name, description, is_abstract      `;

      const params = [
        data.name,
        data.description || null,
        data.is_abstract || false,
        data.parent_class_id ? validateStringId(data.parent_class_id, 'Parent Class ID') : null,
      ];

      const result = await client.query(query, params);
      return result.rows[0];
    });
  }

  /**
   * Met à jour une classe existante
   */
  static async update(classId: number, data: ClassUpdateRequest): Promise<CIClass | null> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Vérifier que la classe existe
      const existingClass = await this.findById(classId);
      if (!existingClass) {
        return null;
      }

      // Vérifier unicité du nom si modifié
      if (data.name && data.name !== existingClass.name) {
        const duplicateClass = await this.findByName(data.name);
        if (duplicateClass) {
          throw new Error(`Une classe avec le nom "${data.name}" existe déjà`);
        }
      }

      // Vérifier que la classe parente existe si spécifiée
      if (data.parent_class_id !== undefined && data.parent_class_id !== null) {
        const numericParentClassId = validateStringId(data.parent_class_id, 'Parent Class ID');
        const parentClass = await this.findById(numericParentClassId);
        if (!parentClass) {
          throw new Error(`La classe parente avec l'ID ${data.parent_class_id} n'existe pas`);
        }

        // Éviter les références circulaires
        if (numericParentClassId === classId) {
          throw new Error('Une classe ne peut pas être sa propre parente');
        }
      }

      // Construire la requête de mise à jour
      const updateFields: string[] = [];
      const updateParams: any[] = [];
      let paramIndex = 1;

      if (data.name !== undefined) {
        updateFields.push(`name = $${paramIndex++}`);
        updateParams.push(data.name);
      }

      if (data.description !== undefined) {
        updateFields.push(`description = $${paramIndex++}`);
        updateParams.push(data.description);
      }

      if (data.is_abstract !== undefined) {
        updateFields.push(`is_abstract = $${paramIndex++}`);
        updateParams.push(data.is_abstract);
      }

      if (data.parent_class_id !== undefined) {
        updateFields.push(`parent_class_id = $${paramIndex++}`);
        updateParams.push(data.parent_class_id ? validateStringId(data.parent_class_id, 'Parent Class ID') : null);
      }

      if (updateFields.length === 0) {
        return existingClass; // Aucune modification
      }

      const updateQuery = `
        UPDATE cmdb.ci_class 
        SET ${updateFields.join(', ')}
        WHERE class_id = $${paramIndex}
        RETURNING class_id, parent_class_id, name, description, is_abstract      `;

      updateParams.push(classId);
      const result = await client.query(updateQuery, updateParams);
      return result.rows[0];
    });
  }

  /**
   * Supprime une classe
   */
  static async delete(classId: number): Promise<boolean> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Vérifier que la classe existe
      const existingClass = await this.findById(classId);
      if (!existingClass) {
        return false;
      }

      // Vérifier qu'aucune classe n'hérite de celle-ci
      const childrenQuery = `
        SELECT COUNT(*) as count 
        FROM cmdb.ci_class 
        WHERE parent_class_id = $1
      `;
      const childrenResult = await client.query(childrenQuery, [classId]);

      if (parseInt(childrenResult.rows[0].count) > 0) {
        throw new Error('Impossible de supprimer une classe qui a des classes enfants');
      }

      // Vérifier qu'aucun CI n'utilise cette classe
      const ciQuery = `
        SELECT COUNT(*) as count 
        FROM cmdb.ci 
        WHERE class_id = $1
      `;
      const ciResult = await client.query(ciQuery, [classId]);

      if (parseInt(ciResult.rows[0].count) > 0) {
        throw new Error('Impossible de supprimer une classe qui contient des CI');
      }

      // Supprimer la classe
      const deleteQuery = 'DELETE FROM cmdb.ci_class WHERE class_id = $1';
      const result = await client.query(deleteQuery, [classId]);

      return result.rowCount > 0;
    });
  }

  /**
   * Récupère les attributs d'une classe (uniquement les attributs directs)
   */
  static async getAttributes(classId: number): Promise<CIAttributeDefinition[]> {
    const query = `
      SELECT attr_id, class_id, name, data_type, is_required, is_multi, 
             allowed_values, units, description
      FROM cmdb.ci_attr_def 
      WHERE class_id = $1
      ORDER BY name
    `;

    const result = await DatabaseConnection.getInstance().query(query, [classId]);
    return result.rows;
  }

  /**
   * Récupère tous les attributs d'une classe avec héritage (attributs de la classe et de ses parents)
   */
  static async getAttributesWithInheritance(classId: number): Promise<CIAttributeDefinition[]> {
    const query = `
      WITH RECURSIVE class_hierarchy AS (
        -- Classe de base
        SELECT class_id, parent_class_id, name, 0 as level
        FROM cmdb.ci_class 
        WHERE class_id = $1
        
        UNION ALL
        
        -- Classes parentes récursivement
        SELECT c.class_id, c.parent_class_id, c.name, ch.level + 1
        FROM cmdb.ci_class c
        INNER JOIN class_hierarchy ch ON c.class_id = ch.parent_class_id
      )
      SELECT DISTINCT 
        ad.attr_id, 
        ad.class_id, 
        ad.name, 
        ad.data_type, 
        ad.is_required, 
        ad.is_multi, 
        ad.allowed_values, 
        ad.units, 
        ad.description,
        ch.level,
        c.name as class_name
      FROM class_hierarchy ch
      INNER JOIN cmdb.ci_attr_def ad ON ad.class_id = ch.class_id
      INNER JOIN cmdb.ci_class c ON c.class_id = ad.class_id
      ORDER BY ch.level DESC, ad.name
    `;

    const result = await DatabaseConnection.getInstance().query(query, [classId]);
    return result.rows;
  }

  /**
   * Ajoute un attribut à une classe
   */
  static async addAttribute(classId: number, data: AttributeCreateRequest): Promise<CIAttributeDefinition> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Vérifier que la classe existe
      const existingClass = await this.findById(classId);
      if (!existingClass) {
        throw new Error(`La classe avec l'ID ${classId} n'existe pas`);
      }

      // Vérifier que l'attribut n'existe pas déjà pour cette classe
      const existingAttrQuery = `
        SELECT COUNT(*) as count 
        FROM cmdb.ci_attr_def 
        WHERE class_id = $1 AND name = $2
      `;
      const existingResult = await client.query(existingAttrQuery, [classId, data.name]);

      if (parseInt(existingResult.rows[0].count) > 0) {
        throw new Error(`Un attribut nommé "${data.name}" existe déjà pour cette classe`);
      }

      const query = `
        INSERT INTO cmdb.ci_attr_def (class_id, name, data_type, is_required, is_multi, allowed_values, units, description)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING attr_id, class_id, name, data_type, is_required, is_multi, allowed_values, units, description      `;

      const params = [
        classId,
        data.name,
        data.data_type,
        data.is_required || false,
        data.is_multi || false,
        data.allowed_values || null,
        data.units || null,
        data.description || null,
      ];

      const result = await client.query(query, params);
      return result.rows[0];
    });
  }

  /**
   * Met à jour un attribut d'une classe
   */
  static async updateAttribute(attrId: number, data: AttributeUpdateRequest): Promise<CIAttributeDefinition | null> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Vérifier que l'attribut existe
      const existingAttrQuery = `
        SELECT * FROM cmdb.ci_attr_def WHERE attr_id = $1
      `;
      const existingResult = await client.query(existingAttrQuery, [attrId]);

      if (existingResult.rows.length === 0) {
        return null;
      }

      const existingAttr = existingResult.rows[0];

      // Vérifier unicité du nom si modifié
      if (data.name && data.name !== existingAttr.name) {
        const duplicateQuery = `
          SELECT COUNT(*) as count 
          FROM cmdb.ci_attr_def 
          WHERE class_id = $1 AND name = $2 AND attr_id != $3
        `;
        const duplicateResult = await client.query(duplicateQuery, [existingAttr.class_id, data.name, attrId]);

        if (parseInt(duplicateResult.rows[0].count) > 0) {
          throw new Error(`Un attribut nommé "${data.name}" existe déjà pour cette classe`);
        }
      }

      // Construire la requête de mise à jour
      const updateFields: string[] = [];
      const updateParams: any[] = [];
      let paramIndex = 1;

      if (data.name !== undefined) {
        updateFields.push(`name = $${paramIndex++}`);
        updateParams.push(data.name);
      }

      if (data.data_type !== undefined) {
        updateFields.push(`data_type = $${paramIndex++}`);
        updateParams.push(data.data_type);
      }

      if (data.is_required !== undefined) {
        updateFields.push(`is_required = $${paramIndex++}`);
        updateParams.push(data.is_required);
      }

      if (data.is_multi !== undefined) {
        updateFields.push(`is_multi = $${paramIndex++}`);
        updateParams.push(data.is_multi);
      }

      if (data.allowed_values !== undefined) {
        updateFields.push(`allowed_values = $${paramIndex++}`);
        updateParams.push(data.allowed_values || null);
      }

      if (data.units !== undefined) {
        updateFields.push(`units = $${paramIndex++}`);
        updateParams.push(data.units);
      }

      if (data.description !== undefined) {
        updateFields.push(`description = $${paramIndex++}`);
        updateParams.push(data.description);
      }

      if (updateFields.length === 0) {
        return existingAttr; // Aucune modification
      }

      const updateQuery = `
        UPDATE cmdb.ci_attr_def 
        SET ${updateFields.join(', ')}
        WHERE attr_id = $${paramIndex}
        RETURNING attr_id, class_id, name, data_type, is_required, is_multi, allowed_values, units, description      `;

      updateParams.push(attrId);
      const result = await client.query(updateQuery, updateParams);
      return result.rows[0];
    });
  }

  /**
   * Supprime un attribut d'une classe
   */
  static async deleteAttribute(attrId: number): Promise<boolean> {
    return await DatabaseConnection.getInstance().transaction(async client => {
      // Vérifier que l'attribut existe
      const existingAttrQuery = `
        SELECT * FROM cmdb.ci_attr_def WHERE attr_id = $1
      `;
      const existingResult = await client.query(existingAttrQuery, [attrId]);

      if (existingResult.rows.length === 0) {
        return false;
      }

      // Vérifier qu'aucune valeur d'attribut n'utilise cet attribut
      const valuesQuery = `
        SELECT COUNT(*) as count 
        FROM cmdb.ci_attr_val 
        WHERE attr_id = $1
      `;
      const valuesResult = await client.query(valuesQuery, [attrId]);

      if (parseInt(valuesResult.rows[0].count) > 0) {
        throw new Error('Impossible de supprimer un attribut qui contient des valeurs');
      }

      // Supprimer l'attribut
      const deleteQuery = 'DELETE FROM cmdb.ci_attr_def WHERE attr_id = $1';
      const result = await client.query(deleteQuery, [attrId]);

      return result.rowCount > 0;
    });
  }

  /**
   * Récupère la hiérarchie des classes (arbre)
   */
  static async getHierarchy(): Promise<any[]> {
    const query = `
      WITH RECURSIVE class_tree AS (
        -- Classes racines (sans parent)
        SELECT 
          class_id, 
          parent_class_id, 
          name, 
          description, 
          is_abstract,
          0 as level,
          ARRAY[class_id] as path
        FROM cmdb.ci_class 
        WHERE parent_class_id IS NULL
        
        UNION ALL
        
        -- Classes enfants
        SELECT 
          c.class_id,
          c.parent_class_id,
          c.name,
          c.description,
          c.is_abstract,
          ct.level + 1,
          ct.path || c.class_id
        FROM cmdb.ci_class c
        JOIN class_tree ct ON c.parent_class_id = ct.class_id
      )
      SELECT * FROM class_tree
      ORDER BY level, name
    `;

    const result = await DatabaseConnection.getInstance().query(query);
    return result.rows;
  }
}
