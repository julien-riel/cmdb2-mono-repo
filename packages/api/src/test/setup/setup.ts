/**
 * Jest setup file for API tests
 * Ce fichier est exécuté avant chaque test
 */

// Import removed as resetTestData is not used in this setup file

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.LOG_LEVEL = 'silent';
process.env.DB_NAME = 'cmdb-test';
process.env.JWT_SKIP_VALIDATION = 'true';  // Désactiver l'authentification JWT pour les tests

// Global test timeout
jest.setTimeout(90000); // Ajusté à 90s basé sur les tests réels

// Pas de nettoyage automatique des données car chaque worker a sa propre BD isolée
// Cela évite les conditions de course entre tests parallèles

/**
 * Nettoyage exécuté après chaque suite de tests pour fermer les connexions
 */
afterAll(async () => {
  // Fermer proprement les connexions de base de données
  try {
    const { closeTestApp } = await import('./init');
    await closeTestApp();
  } catch (error) {
    // Ignorer silencieusement si l'app n'est pas initialisée
  }
});
