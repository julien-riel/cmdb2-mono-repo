/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
  console.log('🔄 Correction de la contrainte de clé étrangère sur ci_rel_history...');
  
  // Supprimer l'ancienne contrainte CASCADE
  pgm.dropConstraint({ schema: 'cmdb', name: 'ci_rel_history' }, 'fk_ci_rel_history_rel_id');
  
  // Modifier la colonne rel_id pour accepter NULL
  pgm.alterColumn({ schema: 'cmdb', name: 'ci_rel_history' }, 'rel_id', {
    type: 'bigint',
    notNull: false
  });
  
  // Ajouter la nouvelle contrainte SET NULL pour préserver l'historique
  pgm.addConstraint({ schema: 'cmdb', name: 'ci_rel_history' }, 'fk_ci_rel_history_rel_id', {
    foreignKeys: {
      columns: 'rel_id',
      references: 'cmdb.ci_rel(rel_id)',
      onDelete: 'SET NULL'
    }
  });
  
  console.log('✅ Contrainte mise à jour - l\'historique sera préservé lors des suppressions');
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  console.log('🔄 Restauration de l\'ancienne contrainte CASCADE...');
  
  // Supprimer la contrainte SET NULL
  pgm.dropConstraint({ schema: 'cmdb', name: 'ci_rel_history' }, 'fk_ci_rel_history_rel_id');
  
  // Supprimer les entrées d'historique avec rel_id NULL (pour éviter les erreurs)
  pgm.sql('DELETE FROM cmdb.ci_rel_history WHERE rel_id IS NULL');
  
  // Remettre la colonne rel_id en NOT NULL
  pgm.alterColumn({ schema: 'cmdb', name: 'ci_rel_history' }, 'rel_id', {
    type: 'bigint',
    notNull: true
  });
  
  // Remettre l'ancienne contrainte CASCADE
  pgm.addConstraint({ schema: 'cmdb', name: 'ci_rel_history' }, 'fk_ci_rel_history_rel_id', {
    foreignKeys: {
      columns: 'rel_id',
      references: 'cmdb.ci_rel(rel_id)',
      onDelete: 'CASCADE'
    }
  });
};