/**
 * Configuration spécifique aux tests
 * Note: Ce fichier contient la configuration, pas les tests
 */

import { MigrationManager, MigrationConfig } from './migrations';
import { DatabaseConnection } from './database';
import { logger } from './logger';
import path from 'path';

/**
 * Gestionnaire de migrations pour les tests
 * Utilise une base de données séparée 'cmdb-test'
 */
export class TestMigrationManager extends MigrationManager {
  protected config: MigrationConfig;

  constructor() {
    super();

    const dbHost = process.env.DB_HOST || 'localhost';
    const dbPort = process.env.DB_PORT || '5432';
    const dbName = process.env.DB_NAME || 'cmdb-test'; // BD de test par défaut
    const dbUser = process.env.DB_USER || 'postgres';
    const dbPassword = process.env.DB_PASSWORD || 'password';

    this.config = {
      databaseUrl: `postgres://${dbUser}:${dbPassword}@${dbHost}:${dbPort}/${dbName}`,
      migrationsTable: 'pgmigrations_test',
      migrationsSchema: 'public',
      migrationsDirectory: path.join(process.cwd(), 'migrations'),
    };
  }

  /**
   * Supprime toutes les tables du schéma cmdb pour les tests
   */
  async dropAllTables(): Promise<void> {
    try {
      const db = DatabaseConnection.getInstance();

      logger.info('🗑️ Suppression de toutes les tables de test...');

      await db.transaction(async client => {
        // Supprimer le schéma cmdb et toutes ses tables
        await client.query('DROP SCHEMA IF EXISTS cmdb CASCADE');

        // Supprimer la table des migrations de test
        await client.query(`DROP TABLE IF EXISTS ${this.config.migrationsSchema}.${this.config.migrationsTable}`);
      });

      logger.info('✅ Tables de test supprimées');
    } catch (error) {
      logger.error('❌ Erreur lors de la suppression des tables de test:', error);
      throw error;
    }
  }

  /**
   * Réinitialise complètement la base de données de test
   */
  async resetTestDatabase(): Promise<void> {
    try {
      logger.info('🔄 Réinitialisation complète de la BD de test...');

      // Supprimer toutes les tables
      await this.dropAllTables();

      // Re-exécuter toutes les migrations
      await this.runMigrations();

      logger.info('✅ Base de données de test réinitialisée');
    } catch (error) {
      logger.error('❌ Erreur lors de la réinitialisation de la BD de test:', error);
      throw error;
    }
  }
}

/**
 * Instance du gestionnaire de migrations pour les tests
 */
export const testMigrationManager = new TestMigrationManager();
