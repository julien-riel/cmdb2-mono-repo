/**
 * Jest Global Setup
 * Exécuté une seule fois avant tous les tests
 */

// Configuration directe des variables d'environnement
process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.LOG_LEVEL = 'info';
process.env.DB_NAME = 'cmdb-test';

export default async function globalSetup() {
  // Import dynamique pour éviter les problèmes d'alias au niveau global
  const { setupTestDatabase } = await import('./init');

  // Initialiser la base de données de test une seule fois
  await setupTestDatabase();
}
