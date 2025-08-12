/**
 * Initialisation des tests
 * Responsable de créer l'application et d'initialiser la BD de test
 */

import { CMDBApp } from '../../app';
import { DatabaseConnection } from '../../config/database';
import { logger } from '../../config/logger';
import { initializeTestDatabase } from '../../utils/initialization';
import { loadTestData, cleanTestData } from '../data/loadTestData';

/**
 * Instance de l'application pour les tests
 */
let testApp: CMDBApp | null = null;
let testDatabase: DatabaseConnection | null = null;

// Registre global pour nettoyer les bases de données à la fin
const registeredDatabases = new Set<string>();
let cleanupRegistered = false;

/**
 * Nettoie toutes les bases de données enregistrées
 */
const cleanupAllDatabases = async (): Promise<void> => {
  for (const dbName of registeredDatabases) {
    try {
      await dropSuiteDatabase(dbName);
    } catch (_error) {
      // Ignore errors when dropping test databases during cleanup
    }
  }

  registeredDatabases.clear();
};

/**
 * Génère un nom de BD unique pour la suite de tests
 */
const getSuiteDatabaseName = (suiteName?: string): string => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  const suiteId = suiteName ? suiteName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase() : 'suite';
  return `cmdb_test_${suiteId}_${timestamp}_${random}`;
};

/**
 * Configuration de la base de données de test pour une suite spécifique
 */
export const setupTestSuite = async (suiteName: string): Promise<string> => {
  const suiteDbName = getSuiteDatabaseName(suiteName);

  // Mettre à jour le nom de la BD pour cette suite
  process.env.DB_NAME = suiteDbName;

  // Désactiver le rate limiting et l'authentification JWT pour les tests
  process.env.SKIP_RATE_LIMIT = 'true';
  process.env.JWT_SKIP_VALIDATION = 'true';
  process.env.NODE_ENV = 'test';

  // Utiliser la fonction commune d'initialisation
  await initializeTestDatabase();

  // Charger les données de test après l'initialisation du schéma
  await loadTestData();

  return suiteDbName;
};

/**
 * Configuration de la base de données de test (legacy pour compatibilité)
 */
export const setupTestDatabase = async (): Promise<void> => {
  await setupTestSuite('legacy');
};

/**
 * Nettoyage de la base de données de test pour une suite spécifique
 */
export const cleanupTestSuite = async (): Promise<void> => {
  // Ne fait rien - le nettoyage se fait automatiquement à la fin
  // La BD est déjà enregistrée pour nettoyage différé
};

/**
 * Nettoyage de la base de données de test (legacy pour compatibilité)
 */
export const cleanupTestDatabase = async (): Promise<void> => {
  await cleanupTestSuite();
};

/**
 * Ferme proprement l'application de test
 */
export const closeTestApp = async (): Promise<void> => {
  try {
    if (testDatabase) {
      await testDatabase.close();
      testDatabase = null;
    }

    testApp = null;

    logger.info('🔌 Application de test fermée');
  } catch (error) {
    logger.error("❌ Erreur lors de la fermeture de l'application de test:", error);
  }
};

/**
 * Supprime la base de données d'une suite de tests
 */
const dropSuiteDatabase = async (dbName: string): Promise<void> => {
  // Import dynamique pour éviter les erreurs de linting avec require
  const pg = await import('pg');
  const { Client } = pg;

  // Ne pas supprimer la BD par défaut ou de production
  if (dbName === 'cmdb-test' || dbName === 'cmdb' || !dbName.startsWith('cmdb_test_')) {
    return;
  }

  const adminClient = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: 'postgres',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
  });

  try {
    await adminClient.connect();

    // Terminer toutes les connexions à la BD
    await adminClient.query(
      `
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = $1 AND pid <> pg_backend_pid()
    `,
      [dbName],
    );

    // Supprimer la BD
    await adminClient.query(`DROP DATABASE IF EXISTS "${dbName}"`);
  } catch (_error) {
    // Ignore errors when dropping database - it may not exist
  } finally {
    await adminClient.end();
  }
};

/**
 * Création de l'application de test pour une suite spécifique
 */
export const createTestSuite = async (
  suiteName: string,
): Promise<{ app: CMDBApp; dbName: string; db: DatabaseConnection }> => {
  // Réinitialiser l'état pour cette suite (sans fermer les connexions)
  testApp = null;
  testDatabase = null;

  // Configurer la base de données pour cette suite
  const dbName = await setupTestSuite(suiteName);

  // Créer l'instance de l'application
  testApp = new CMDBApp();

  // Utiliser l'instance existante qui utilise maintenant la bonne BD
  // (pas besoin de resetInstance car la BD a été changée via process.env.DB_NAME)
  const { DatabaseConnection } = await import('../../config/database');
  testDatabase = DatabaseConnection.getInstance();

  // Enregistrer la BD pour nettoyage différé
  registeredDatabases.add(dbName);

  // Enregistrer le nettoyage global une seule fois
  if (!cleanupRegistered) {
    cleanupRegistered = true;
    process.on('exit', cleanupAllDatabases);
    process.on('SIGINT', cleanupAllDatabases);
    process.on('SIGTERM', cleanupAllDatabases);
  }

  return { app: testApp, dbName, db: testDatabase };
};

/**
 * Création de l'application de test (legacy pour compatibilité)
 */
export const createTestApp = async (): Promise<CMDBApp> => {
  const { app } = await createTestSuite('legacy');
  return app;
};

/**
 * Obtenir l'instance Express pour les tests
 */
export const getTestApp = () => {
  if (!testApp) {
    throw new Error("L'application de test n'a pas été initialisée. Appelez createTestApp() d'abord.");
  }
  return testApp.getApp();
};

/**
 * Obtenir l'instance de la base de données de test
 */
export const getTestDatabase = () => {
  if (!testDatabase) {
    throw new Error("La base de données de test n'a pas été initialisée.");
  }
  return testDatabase;
};

/**
 * Réinitialiser les données de test
 * Utile pour nettoyer entre les tests
 */
export const resetTestData = async (): Promise<void> => {
  try {
    if (!testDatabase) {
      logger.warn('⚠️ Base de données de test non initialisée, skip du nettoyage');
      return;
    }

    // Nettoyer toutes les données et recharger les données de test
    await cleanTestData();
    await loadTestData();

    logger.info('🔄 Données de test réinitialisées');
  } catch (error) {
    logger.error('❌ Erreur lors de la réinitialisation des données de test:', error);
    // Ne pas re-lancer l'erreur pour éviter de faire échouer les tests
  }
};

/**
 * Hook global de setup pour Jest
 */
export const globalSetup = async (): Promise<void> => {
  await setupTestDatabase();
};

/**
 * Hook global de teardown pour Jest
 */
export const globalTeardown = async (): Promise<void> => {
  await closeTestApp();
  await cleanupTestDatabase();

  // Fermer le logger pour éviter les handles ouverts
  try {
    const { logger } = await import('../../config/logger');
    // Fermer tous les transports Winston
    logger.transports.forEach((transport: any) => {
      if (transport.close) {
        transport.close();
      }
    });
    logger.clear?.();
  } catch (_error) {
    // Ignorer silencieusement si le logger n'est pas initialisé
  }
};
