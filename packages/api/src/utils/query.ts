/**
 * Utilitaires pour la construction de requêtes SQL
 */

export class QueryBuilder {
  private selectFields: string[] = [];
  private fromClause: string = '';
  private joinClauses: string[] = [];
  private whereConditions: string[] = [];
  private orderByFields: string[] = [];
  private limitCount?: number;
  private offsetCount?: number;
  private parameters: any[] = [];

  constructor() {
    // Constructor is intentionally empty - all initialization is done via property declarations
  }

  select(fields: string | string[]): this {
    if (Array.isArray(fields)) {
      this.selectFields.push(...fields);
    } else {
      this.selectFields.push(fields);
    }
    return this;
  }

  from(table: string): this {
    this.fromClause = table;
    return this;
  }

  join(table: string, condition: string): this {
    this.joinClauses.push(`JOIN ${table} ON ${condition}`);
    return this;
  }

  leftJoin(table: string, condition: string): this {
    this.joinClauses.push(`LEFT JOIN ${table} ON ${condition}`);
    return this;
  }

  where(condition: string, value?: any): this {
    this.whereConditions.push(condition);
    if (value !== undefined) {
      this.parameters.push(value);
    }
    return this;
  }

  whereIn(field: string, values: any[]): this {
    if (values.length === 0) {
      return this;
    }

    const placeholders = values.map(() => `$${this.parameters.length + 1}`).join(', ');
    this.whereConditions.push(`${field} IN (${placeholders})`);
    this.parameters.push(...values);
    return this;
  }

  whereLike(field: string, value: string): this {
    this.whereConditions.push(`${field} ILIKE $${this.parameters.length + 1}`);
    this.parameters.push(`%${value}%`);
    return this;
  }

  orderBy(field: string, direction: 'ASC' | 'DESC' = 'ASC'): this {
    this.orderByFields.push(`${field} ${direction}`);
    return this;
  }

  limit(count: number): this {
    this.limitCount = count;
    return this;
  }

  offset(count: number): this {
    this.offsetCount = count;
    return this;
  }

  addParameter(value: any): number {
    this.parameters.push(value);
    return this.parameters.length;
  }

  build(): { query: string; parameters: any[] } {
    let query = '';

    // SELECT
    if (this.selectFields.length > 0) {
      query += `SELECT ${this.selectFields.join(', ')}`;
    } else {
      query += 'SELECT *';
    }

    // FROM
    if (this.fromClause) {
      query += ` FROM ${this.fromClause}`;
    }

    // JOIN
    if (this.joinClauses.length > 0) {
      query += ` ${this.joinClauses.join(' ')}`;
    }

    // WHERE
    if (this.whereConditions.length > 0) {
      query += ` WHERE ${this.whereConditions.join(' AND ')}`;
    }

    // ORDER BY
    if (this.orderByFields.length > 0) {
      query += ` ORDER BY ${this.orderByFields.join(', ')}`;
    }

    // LIMIT
    if (this.limitCount !== undefined) {
      query += ` LIMIT ${this.limitCount}`;
    }

    // OFFSET
    if (this.offsetCount !== undefined) {
      query += ` OFFSET ${this.offsetCount}`;
    }

    return {
      query,
      parameters: this.parameters,
    };
  }

  buildCount(): { query: string; parameters: any[] } {
    let query = 'SELECT COUNT(*) as total';

    // FROM
    if (this.fromClause) {
      query += ` FROM ${this.fromClause}`;
    }

    // JOIN
    if (this.joinClauses.length > 0) {
      query += ` ${this.joinClauses.join(' ')}`;
    }

    // WHERE
    if (this.whereConditions.length > 0) {
      query += ` WHERE ${this.whereConditions.join(' AND ')}`;
    }

    return {
      query,
      parameters: this.parameters,
    };
  }

  clone(): QueryBuilder {
    const cloned = new QueryBuilder();
    cloned.selectFields = [...this.selectFields];
    cloned.fromClause = this.fromClause;
    cloned.joinClauses = [...this.joinClauses];
    cloned.whereConditions = [...this.whereConditions];
    cloned.orderByFields = [...this.orderByFields];
    cloned.limitCount = this.limitCount;
    cloned.offsetCount = this.offsetCount;
    cloned.parameters = [...this.parameters];
    return cloned;
  }

  clearOrderBy(): this {
    this.orderByFields = [];
    return this;
  }

  getParameters(): any[] {
    return this.parameters;
  }
}

export class PaginationHelper {
  static calculateOffset(page: number, limit: number): number {
    return (page - 1) * limit;
  }

  static calculateTotalPages(total: number, limit: number): number {
    return Math.ceil(total / limit);
  }

  static validatePagination(page?: number, limit?: number): { page: number; limit: number } {
    const validatedPage = Math.max(1, page || 1);
    const validatedLimit = Math.min(100, Math.max(1, limit || 20));

    return { page: validatedPage, limit: validatedLimit };
  }
}

export class FilterHelper {
  static buildDateFilter(field: string, value: any): { condition: string; params: any[] } {
    if (typeof value === 'string') {
      return {
        condition: `${field} = $1`,
        params: [value],
      };
    }

    if (typeof value === 'object' && value !== null) {
      const conditions: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      if (value.from) {
        conditions.push(`${field} >= $${paramIndex}`);
        params.push(value.from);
        paramIndex++;
      }

      if (value.to) {
        conditions.push(`${field} <= $${paramIndex}`);
        params.push(value.to);
        paramIndex++;
      }

      return {
        condition: conditions.join(' AND '),
        params,
      };
    }

    return { condition: '', params: [] };
  }

  static buildNumericFilter(field: string, value: any): { condition: string; params: any[] } {
    if (typeof value === 'number') {
      return {
        condition: `${field} = $1`,
        params: [value],
      };
    }

    if (typeof value === 'object' && value !== null) {
      const conditions: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      if (value.min !== undefined) {
        conditions.push(`${field} >= $${paramIndex}`);
        params.push(value.min);
        paramIndex++;
      }

      if (value.max !== undefined) {
        conditions.push(`${field} <= $${paramIndex}`);
        params.push(value.max);
        paramIndex++;
      }

      return {
        condition: conditions.join(' AND '),
        params,
      };
    }

    return { condition: '', params: [] };
  }
}
