import { readFileSync } from 'fs';
import { join, resolve } from 'path';
import { DatabaseConnection } from '../../config/database';

/**
 * Charge les données de test nécessaires pour les tests unitaires et d'intégration.
 * Cette fonction doit être appelée après l'initialisation du schéma de base de données.
 */
export async function loadTestData(): Promise<void> {
  const db = DatabaseConnection.getInstance();

  // Vérifier si les données de test sont déjà chargées
  const result = await db.query(`
    SELECT COUNT(*) as count 
    FROM cmdb.ci_class 
    WHERE name IN ('Organization', 'Server', 'ApplicationService')
  `);

  if (parseInt(result.rows[0].count) >= 3) {
    return;
  }

  // Résoudre le chemin vers les fichiers SQL depuis la racine du projet
  const dataDir = resolve(__dirname, '../../../src/test/data');

  // 1. Charger les classes CI
  const classesSQL = readFileSync(join(dataDir, 'classes.sql'), 'utf8');
  await db.query(classesSQL);

  // 2. Charger les définitions d'attributs
  const attributesSQL = readFileSync(join(dataDir, 'attributes.sql'), 'utf8');
  await db.query(attributesSQL);

  // 3. Établir la hiérarchie des classes
  const hierarchySQL = readFileSync(join(dataDir, 'hierarchy.sql'), 'utf8');
  await db.query(hierarchySQL);

  // 4. Charger les types de relations
  const relationsSQL = readFileSync(join(dataDir, 'relations.sql'), 'utf8');
  await db.query(relationsSQL);

  // 5. Nettoyer la fonction helper après utilisation
  await db.query('DROP FUNCTION IF EXISTS cmdb._cls(text)');
}

/**
 * Nettoie toutes les données de test de la base de données.
 * Utile pour les tests qui nécessitent une base de données propre.
 */
export async function cleanTestData(): Promise<void> {
  const db = DatabaseConnection.getInstance();

  // Supprimer dans l'ordre pour respecter les contraintes de clés étrangères
  await db.query('DELETE FROM cmdb.ci_rel');
  await db.query('DELETE FROM cmdb.ci_attr_val');
  await db.query('DELETE FROM cmdb.ci_history');
  await db.query('DELETE FROM cmdb.ci');
  await db.query('DELETE FROM cmdb.ci_rel_type');
  await db.query('DELETE FROM cmdb.ci_attr_def');
  await db.query("DELETE FROM cmdb.ci_class WHERE name != 'ConfigurationItem'");

  // Garder la classe racine mais la réinitialiser
  await db.query(`
    UPDATE cmdb.ci_class 
    SET description = 'Racine de tous les CI (classe abstraite)', 
        is_abstract = TRUE 
    WHERE name = 'ConfigurationItem'
  `);
}
