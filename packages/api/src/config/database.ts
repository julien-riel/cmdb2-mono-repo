import { Pool, PoolConfig } from 'pg';
import { logger } from './logger';
import { loadEnvironmentConfig } from './environment';

export class DatabaseConnection {
  private static instance: DatabaseConnection | null = null;
  private static currentDbName: string;
  private pool: Pool;

  private constructor() {
    const env = loadEnvironmentConfig();
    const config: PoolConfig = {
      host: env.DB_HOST,
      port: env.DB_PORT,
      database: env.DB_NAME,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    };

    this.pool = new Pool(config);
    DatabaseConnection.currentDbName = config.database!;

    this.pool.on('error', err => {
      logger.error('Erreur de connexion à la base de données:', err);
    });

    this.pool.on('connect', () => {
      logger.info('Nouvelle connexion à la base de données établie');
    });
  }

  public static getInstance(): DatabaseConnection {
    const env = loadEnvironmentConfig();
    const requestedDbName = env.DB_NAME;

    // Si l'instance existe mais pour une BD différente, reset l'instance
    if (DatabaseConnection.instance && DatabaseConnection.currentDbName !== requestedDbName) {
      logger.info(`🔄 Changement de BD détecté: ${DatabaseConnection.currentDbName} → ${requestedDbName}`);
      DatabaseConnection.instance.pool.end();
      DatabaseConnection.instance = null;
    }

    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }
    return DatabaseConnection.instance;
  }

  public static async resetInstance(): Promise<void> {
    if (DatabaseConnection.instance) {
      await DatabaseConnection.instance.pool.end();
      DatabaseConnection.instance = null;
      DatabaseConnection.currentDbName = '';
    }
  }

  public getPool(): Pool {
    return this.pool;
  }

  public async query(text: string, params?: any[]): Promise<any> {
    const client = await this.pool.connect();
    try {
      // Configurer le search_path pour utiliser le schéma cmdb
      await client.query('SET search_path TO cmdb, public');
      const result = await client.query(text, params);
      return result;
    } finally {
      client.release();
    }
  }

  public async transaction<T>(callback: (client: any) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET search_path TO cmdb, public');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  public async testConnection(): Promise<boolean> {
    try {
      logger.info(`🔍 Test de connexion à la BD: ${DatabaseConnection.currentDbName}`);
      await this.query('SELECT NOW()');
      logger.info('Connexion à la base de données réussie');
      return true;
    } catch (error) {
      logger.error(`Erreur lors du test de connexion à ${DatabaseConnection.currentDbName}:`, error);
      return false;
    }
  }

  public async close(): Promise<void> {
    await this.pool.end();
    logger.info('Connexions à la base de données fermées');
  }
}

// Export d'une fonction qui retourne toujours l'instance actuelle
export const getDb = () => DatabaseConnection.getInstance();

// Pour compatibilité ascendante, mais déprécié
export const db = DatabaseConnection.getInstance();
