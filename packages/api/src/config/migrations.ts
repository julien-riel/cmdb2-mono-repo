import { logger } from './logger';
import path from 'path';
import { spawn } from 'child_process';
import { loadEnvironmentConfig } from './environment';

export interface MigrationConfig {
  databaseUrl: string;
  migrationsTable: string;
  migrationsSchema: string;
  migrationsDirectory: string;
}

export class MigrationManager {
  protected config: MigrationConfig;

  constructor() {
    const env = loadEnvironmentConfig();

    this.config = {
      databaseUrl: `postgres://${env.DB_USER}:${env.DB_PASSWORD}@${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`,
      migrationsTable: 'pgmigrations',
      migrationsSchema: 'public',
      migrationsDirectory: path.join(process.cwd(), 'migrations'),
    };
  }

  /**
   * Exécute une commande node-pg-migrate via CLI
   */
  private async runMigrationCommand(args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
      const env = {
        ...process.env,
        DATABASE_URL: this.config.databaseUrl,
        MIGRATIONS_DIR: this.config.migrationsDirectory,
        MIGRATIONS_TABLE: this.config.migrationsTable,
        MIGRATIONS_SCHEMA: this.config.migrationsSchema,
      };

      const child = spawn('npx', ['node-pg-migrate', ...args], {
        env,
        cwd: process.cwd(),
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';

      // Timeout pour éviter que les migrations restent bloquées
      const timeout = setTimeout(() => {
        child.kill('SIGTERM');
        reject(new Error('Migration timeout after 75 seconds'));
      }, 75000);

      child.stdout?.on('data', data => {
        stdout += data.toString();
      });

      child.stderr?.on('data', data => {
        stderr += data.toString();
      });

      child.on('close', code => {
        clearTimeout(timeout);
        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(`Migration failed with code ${code}: ${stderr}`));
        }
      });

      child.on('error', error => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  }

  async runMigrations(): Promise<void> {
    try {
      logger.info('Démarrage des migrations de base de données...');

      const output = await this.runMigrationCommand(['up']);

      if (output.includes('No migrations to run')) {
        logger.info('Aucune migration à exécuter - base de données à jour');
      } else {
        logger.info('Migrations exécutées avec succès');
        logger.info(output);
      }
    } catch (error) {
      logger.error("Erreur lors de l'exécution des migrations:", error);
      throw error;
    }
  }

  async rollbackMigrations(count: number = 1): Promise<void> {
    try {
      logger.info(`Rollback de ${count} migration(s)...`);

      const output = await this.runMigrationCommand(['down', '--count', count.toString()]);

      logger.info('Rollback exécuté avec succès');
      logger.info(output);
    } catch (error) {
      logger.error('Erreur lors du rollback des migrations:', error);
      throw error;
    }
  }

  async getMigrationStatus(): Promise<any[]> {
    try {
      const output = await this.runMigrationCommand(['up', '--dry-run']);

      // Parser la sortie pour extraire les informations des migrations
      const lines = output.split('\n').filter(line => line.trim());
      return lines.map(line => ({ name: line.trim() }));
    } catch (error) {
      logger.error('Erreur lors de la vérification du statut des migrations:', error);
      throw error;
    }
  }
}

export const migrationManager = new MigrationManager();
