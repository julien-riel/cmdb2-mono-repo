import { logger, migrationManager } from '../config';
import { TestMigrationManager } from '../config/testConfig';

/**
 * Interface pour les options d'initialisation
 */
export interface InitializationOptions {
  isTest?: boolean;
  skipMigrations?: boolean;
}

/**
 * Initialise la base de données et exécute les migrations
 * Code commun utilisé par le serveur et les tests
 */
export async function initializeDatabase(options: InitializationOptions = {}): Promise<void> {
  const { isTest = false, skipMigrations = false } = options;

  try {
    logger.info(`🔧 Initialisation de la base de données${isTest ? ' (test)' : ''}...`);

    // Obtenir l'instance DB (le système détectera automatiquement le changement de DB_NAME)
    const { DatabaseConnection } = await import('../config/database');
    const db = DatabaseConnection.getInstance();

    // Log des paramètres de connexion pour debug
    logger.info(
      `🔍 Tentative de connexion à: ${process.env.DB_NAME} sur ${process.env.DB_HOST}:${process.env.DB_PORT}`,
    );

    // Tester la connexion à la base de données avec timeout
    const connectionPromise = db.testConnection();
    const timeoutPromise = new Promise<boolean>((_, reject) => {
      setTimeout(() => reject(new Error('Database connection test timeout after 20 seconds')), 20000);
    });

    const dbConnected = await Promise.race([connectionPromise, timeoutPromise]);
    if (!dbConnected) {
      logger.error(`❌ Connexion échouée avec DB_NAME=${process.env.DB_NAME}`);
      throw new Error('Impossible de se connecter à la base de données');
    }
    logger.info('✅ Connexion à la base de données établie');

    // Exécuter les migrations si demandé
    if (!skipMigrations) {
      const manager = isTest ? new TestMigrationManager() : migrationManager;
      logger.info('🔄 Démarrage des migrations...');
      await manager.runMigrations();
      logger.info('✅ Migrations de base de données terminées');
    }

    logger.info(`✅ Base de données${isTest ? ' de test' : ''} initialisée avec succès`);
  } catch (error) {
    logger.error("❌ Erreur lors de l'initialisation de la base de données:", error);
    throw error;
  }
}

/**
 * Ferme proprement les connexions à la base de données
 */
export async function closeDatabase(): Promise<void> {
  try {
    const { DatabaseConnection } = await import('../config/database');
    const db = DatabaseConnection.getInstance();
    await db.close();
    logger.info('✅ Connexions à la base de données fermées');
  } catch (error) {
    logger.error('❌ Erreur lors de la fermeture de la base de données:', error);
    throw error;
  }
}

/**
 * Initialise la base de données pour les tests
 * Inclut la création de la base de données de test si nécessaire
 */
export async function initializeTestDatabase(): Promise<void> {
  // Configuration des variables d'environnement pour les tests
  process.env.NODE_ENV = 'test';
  if (!process.env.DB_NAME || process.env.DB_NAME === 'cmdb-test') {
    // Utiliser le nom de BD par défaut seulement si pas déjà défini par un worker
    process.env.DB_NAME = 'cmdb-test';
  }
  process.env.LOG_LEVEL = 'error';

  try {
    // Créer la base de données de test si elle n'existe pas
    await createTestDatabase();

    // Initialiser avec les migrations de test
    await initializeDatabase({ isTest: true });
  } catch (error) {
    logger.error("❌ Erreur lors de l'initialisation de la BD de test:", error);
    throw error;
  }
}

/**
 * Crée la base de données de test si elle n'existe pas
 */
async function createTestDatabase(): Promise<void> {
  // Import dynamique pour éviter les erreurs de linting avec require
  const pg = await import('pg');
  const { Client } = pg;

  const testDbName = process.env.DB_NAME || 'cmdb-test';

  // Connexion à la base postgres pour créer la DB de test avec timeout
  const adminClient = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: 'postgres', // Connexion à postgres pour créer la DB
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    connectionTimeoutMillis: 10000,
  });

  try {
    // Ajouter un timeout pour la connexion
    const connectPromise = adminClient.connect();
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Database connection timeout after 15 seconds')), 15000);
    });

    await Promise.race([connectPromise, timeoutPromise]);

    // Vérifier si la base de données existe
    const result = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [testDbName]);

    if (result.rows.length === 0) {
      logger.info(`🔨 Création de la base de données ${testDbName}...`);
      // Utiliser quote_ident pour protéger le nom de la BD
      await adminClient.query(`CREATE DATABASE "${testDbName}"`);
      logger.info(`✅ Base de données ${testDbName} créée`);
    } else {
      logger.info(`🔍 Base de données ${testDbName} existe déjà`);
    }
  } catch (error) {
    logger.error(`❌ Erreur lors de la création de la BD de test ${testDbName}:`, error);
    throw error;
  } finally {
    try {
      await adminClient.end();
    } catch (error) {
      // Ignorer les erreurs de fermeture
    }
  }
}
