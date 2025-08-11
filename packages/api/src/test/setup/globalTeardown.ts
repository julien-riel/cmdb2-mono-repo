/**
 * Jest Global Teardown
 * Exécuté une seule fois après tous les tests
 */

export default async function globalTeardown() {
  // Import dynamique pour éviter les problèmes d'alias au niveau global
  const { cleanupTestDatabase } = await import('./init');

  // Nettoyer la base de données de test
  await cleanupTestDatabase();
}
