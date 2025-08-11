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
  console.log('📜 Création de la table ci_rel_history...');
  pgm.createTable({ schema: 'cmdb', name: 'ci_rel_history' }, {
    history_id: { type: 'bigserial', primaryKey: true },
    rel_id: { type: 'bigint', notNull: true },
    operation: { 
      type: 'text', 
      notNull: true,
      check: "operation IN ('INSERT','UPDATE','DELETE')"
    },
    old_values: { type: 'jsonb' },
    new_values: { type: 'jsonb' },
    changed_by: { type: 'text' },
    changed_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });

  console.log('🔗 Ajout de la contrainte de clé étrangère sur ci_rel_history...');
  pgm.addConstraint({ schema: 'cmdb', name: 'ci_rel_history' }, 'fk_ci_rel_history_rel_id', {
    foreignKeys: {
      columns: 'rel_id',
      references: 'cmdb.ci_rel(rel_id)',
      onDelete: 'CASCADE'
    }
  });

  console.log('📊 Création des index sur ci_rel_history...');
  pgm.createIndex({ schema: 'cmdb', name: 'ci_rel_history' }, ['rel_id']);
  pgm.createIndex({ schema: 'cmdb', name: 'ci_rel_history' }, ['changed_at']);
  pgm.createIndex({ schema: 'cmdb', name: 'ci_rel_history' }, ['operation']);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  console.log('🗑️ Suppression de la table ci_rel_history...');
  pgm.dropTable({ schema: 'cmdb', name: 'ci_rel_history' });
};
