import { DatabaseConnection } from '../../config/database';
import { logger } from '../../config/logger';
import { ConfigurationItem, CIQueryFilters } from '../../types/ci';
import { QueryBuilder, PaginationHelper } from '../../utils/query';

/**
 * Operations for querying and searching Configuration Items
 */
export class CIQueryOperations {
  /**
   * Récupère tous les CI avec filtres et pagination
   */
  static async findAll(filters: CIQueryFilters = {}): Promise<{ items: ConfigurationItem[]; total: number }> {
    const { limit = 20, offset = 0 } = filters;
    const page = Math.floor(offset / limit) + 1;
    const { page: validPage, limit: validLimit } = PaginationHelper.validatePagination(page, limit);
    const validOffset = PaginationHelper.calculateOffset(validPage, validLimit);

    const query = new QueryBuilder()
      .select([
        'ci.ci_id',
        'ci.class_id',
        'ci.name',
        'ci.external_key',
        'ci.status',
        'ci.env_id',
        'ci.org_id',
        'ci.created_at',
        'ci.updated_at',
        'cls.name as class_name',
        'env.name as environment',
      ])
      .from('cmdb.ci')
      .leftJoin('cmdb.ci_class cls', 'ci.class_id = cls.class_id')
      .leftJoin('cmdb.ci_environment env', 'ci.env_id = env.env_id');

    // Filtres
    if (filters.class_id) {
      query.where('ci.class_id = $' + query.addParameter(filters.class_id));
    }

    if (filters.class_name) {
      query.where('LOWER(cls.name) LIKE LOWER($' + query.addParameter(`%${filters.class_name}%`) + ')');
    }

    if (filters.status) {
      query.where('ci.status = $' + query.addParameter(filters.status));
    }

    if (filters.env_id) {
      query.where('ci.env_id = $' + query.addParameter(filters.env_id));
    }

    if (filters.name) {
      query.where('LOWER(ci.name) LIKE LOWER($' + query.addParameter(`%${filters.name}%`) + ')');
    }

    if (filters.external_key) {
      query.where('ci.external_key = $' + query.addParameter(filters.external_key));
    }

    if (filters.search) {
      const searchTerm = `%${filters.search}%`;
      query.where(`(
        LOWER(ci.name) LIKE LOWER($${query.addParameter(searchTerm)}) OR
        LOWER(cls.name) LIKE LOWER($${query.addParameter(searchTerm)}) OR
        LOWER(env.name) LIKE LOWER($${query.addParameter(searchTerm)}) OR
        ci.external_key LIKE $${query.addParameter(searchTerm)}
      )`);
    }

    // Count query
    const countQuery = query.clone().clearOrderBy();
    const db = DatabaseConnection.getInstance();
    const countResult = await db.query(countQuery.buildCount().query, countQuery.getParameters());
    const total = parseInt(countResult.rows[0].total);

    // Main query with pagination
    query.orderBy('ci.updated_at', 'DESC').limit(validLimit).offset(validOffset);

    const builtQuery = query.build();
    logger.debug('CIQueryOperations.findAll - Requête SQL:', builtQuery.query);
    logger.debug('CIQueryOperations.findAll - Paramètres:', builtQuery.parameters);

    const result = await db.query(builtQuery.query, builtQuery.parameters);

    return {
      items: result.rows,
      total,
    };
  }

  /**
   * Récupère un CI par son ID avec ses attributs
   */
  static async findById(ciId: number): Promise<ConfigurationItem | null> {
    const db = DatabaseConnection.getInstance();

    // Requête pour récupérer le CI de base
    const ciQuery = `
      SELECT 
        ci.ci_id,
        ci.class_id,
        ci.name,
        ci.external_key,
        ci.status,
        ci.env_id,
        ci.org_id,
        ci.created_at,
        ci.updated_at,
        cls.name as class_name,
        env.name as environment
      FROM cmdb.ci 
      LEFT JOIN cmdb.ci_class cls ON ci.class_id = cls.class_id
      LEFT JOIN cmdb.ci_environment env ON ci.env_id = env.env_id
      WHERE ci.ci_id = $1
    `;

    const ciResult = await db.query(ciQuery, [ciId]);

    if (ciResult.rows.length === 0) {
      return null;
    }

    const ci = ciResult.rows[0];

    // Requête pour récupérer les attributs
    const attributesQuery = `
      SELECT 
        cad.attr_id,
        cad.name as attr_name,
        cad.data_type,
        cad.is_multi,
        cav.val_string,
        cav.val_number,
        cav.val_bool,
        cav.val_date,
        cav.val_ts,
        cav.val_json,
        cav.val_ref_ci,
        cav.val_inet,
        cav.val_cidr
      FROM cmdb.ci_attr_val cav
      JOIN cmdb.ci_attr_def cad ON cav.attr_id = cad.attr_id
      WHERE cav.ci_id = $1
      ORDER BY cad.name
    `;

    const attributesResult = await db.query(attributesQuery, [ciId]);

    // Organiser les attributs en format array pour l'API
    const attributesMap: Record<string, any> = {};
    for (const row of attributesResult.rows) {
      const attrName = row.attr_name;
      let value: any = null;

      // Déterminer la valeur selon le type
      switch (row.data_type) {
        case 'string':
        case 'text':
          value = row.val_string;
          break;
        case 'int':
          value = row.val_number ? parseInt(row.val_number) : row.val_number;
          break;
        case 'numeric':
          value = row.val_number ? parseFloat(row.val_number) : row.val_number;
          break;
        case 'bool':
          value = row.val_bool;
          break;
        case 'date':
          value = row.val_date;
          break;
        case 'timestamp':
          value = row.val_ts;
          break;
        case 'json':
          value = row.val_json;
          break;
        case 'ref':
          value = row.val_ref_ci;
          break;
        case 'inet':
          value = row.val_inet;
          break;
        case 'cidr':
          value = row.val_cidr;
          break;
        default:
          value = row.val_string;
      }

      if (row.is_multi) {
        if (!attributesMap[attrName]) {
          attributesMap[attrName] = [];
        }
        attributesMap[attrName].push(value);
      } else {
        attributesMap[attrName] = value;
      }
    }

    // Convert attributes map to array format expected by API
    const attributes = Object.entries(attributesMap).map(([name, value]) => ({
      name,
      value,
    }));

    return {
      ...ci,
      attributes,
    };
  }
}
