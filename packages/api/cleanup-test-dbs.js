// Script pour nettoyer les bases de données de test
const { Client } = require('pg');

async function cleanupTestDatabases() {
  const adminClient = new Client({
    host: 'localhost',
    port: 5432,
    database: 'postgres',
    user: 'postgres',
    password: 'password',
  });

  try {
    await adminClient.connect();
    console.log('🧹 Nettoyage des bases de données de test...');

    // Lister toutes les BD de test
    const result = await adminClient.query(`
      SELECT datname FROM pg_database 
      WHERE datname LIKE 'cmdb_test_%' OR datname LIKE 'cmdb-test_%'
    `);

    console.log(`Trouvé ${result.rows.length} bases de données de test`);

    for (const db of result.rows) {
      const dbName = db.datname;
      try {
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
        console.log(`🗑️ ${dbName} supprimée`);
      } catch (error) {
        console.warn(`⚠️ Erreur lors de la suppression de ${dbName}:`, error.message);
      }
    }

    console.log('✅ Nettoyage terminé');
  } catch (error) {
    console.error('❌ Erreur:', error.message);
  } finally {
    await adminClient.end();
  }
}

cleanupTestDatabases();
