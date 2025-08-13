/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = async (pgm) => {
  console.log('🚀 Début de la migration IRE infrastructure');

  // Table des règles d'identification
  console.log('📋 Création de la table ire_identity_rule...');
  await pgm.createTable({ schema: 'cmdb', name: 'ire_identity_rule' }, {
    rule_id: { type: 'serial', primaryKey: true },
    class_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_class(class_id)',
      onDelete: 'CASCADE'
    },
    name: { type: 'text', notNull: true },
    priority: { type: 'integer', notNull: true, default: 0 },
    is_active: { type: 'boolean', notNull: true, default: true },
    attributes: { type: 'text[]', notNull: true }, // Liste des noms d'attributs
    normalizers: { type: 'jsonb', notNull: true, default: '{}' }, // Config normaliseurs par attribut
    scope: { 
      type: 'text', 
      notNull: true, 
      default: 'global',
      check: "scope IN ('global', 'environment', 'site')"
    },
    scope_value: { type: 'text' }, // Valeur du scope si nécessaire
    description: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });

  // Index sur les règles d'identification
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_identity_rule' }, ['class_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_identity_rule' }, ['priority']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_identity_rule' }, ['is_active']);
  await pgm.createConstraint({ schema: 'cmdb', name: 'ire_identity_rule' }, 'ire_identity_rule_class_name_unique', 
    'UNIQUE (class_id, name)');

  // Table des identifiants de CI
  console.log('🔑 Création de la table ci_identifier...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci_identifier' }, {
    identifier_id: { type: 'bigserial', primaryKey: true },
    ci_id: { 
      type: 'bigint', 
      notNull: true,
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    },
    rule_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ire_identity_rule(rule_id)',
      onDelete: 'CASCADE'
    },
    identifier_value: { type: 'text', notNull: true }, // Valeur composite des attributs
    normalized_value: { type: 'text', notNull: true }, // Valeur normalisée pour matching
    source_data: { type: 'jsonb', notNull: true }, // Données sources utilisées
    is_active: { type: 'boolean', notNull: true, default: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    deactivated_at: { type: 'timestamptz' }
  });

  // Index sur les identifiants
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_identifier' }, ['ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_identifier' }, ['rule_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_identifier' }, ['normalized_value']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_identifier' }, ['is_active']);
  // Contrainte unique partielle pour les identifiants actifs (syntaxe SQL directe)
  await pgm.sql(`
    CREATE UNIQUE INDEX ci_identifier_rule_normalized_unique 
    ON cmdb.ci_identifier (rule_id, normalized_value) 
    WHERE is_active = true
  `);

  // Table des politiques de réconciliation
  console.log('🔄 Création de la table ire_reconciliation_policy...');
  await pgm.createTable({ schema: 'cmdb', name: 'ire_reconciliation_policy' }, {
    policy_id: { type: 'serial', primaryKey: true },
    class_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_class(class_id)',
      onDelete: 'CASCADE'
    },
    attribute_name: { type: 'text', notNull: true },
    strategy: { 
      type: 'text', 
      notNull: true,
      check: "strategy IN ('always', 'if_null', 'if_changed', 'never', 'merge', 'latest', 'source_priority')"
    },
    source_priorities: { type: 'jsonb', default: '{}' }, // Priorités par source
    merge_config: { type: 'jsonb', default: '{}' }, // Configuration merge pour arrays/objets
    description: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });

  // Index sur les politiques de réconciliation
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_policy' }, ['class_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_policy' }, ['attribute_name']);
  await pgm.createConstraint({ schema: 'cmdb', name: 'ire_reconciliation_policy' }, 'ire_reconciliation_policy_class_attr_unique', 
    'UNIQUE (class_id, attribute_name)');

  // Table des événements IRE
  console.log('📊 Création de la table ire_event...');
  await pgm.createTable({ schema: 'cmdb', name: 'ire_event' }, {
    event_id: { type: 'bigserial', primaryKey: true },
    ci_id: { type: 'bigint' }, // Peut être NULL pour les événements globaux
    event_type: { 
      type: 'text', 
      notNull: true,
      check: "event_type IN ('identify', 'reconcile', 'upsert', 'conflict', 'error')"
    },
    status: { 
      type: 'text', 
      notNull: true,
      check: "status IN ('success', 'warning', 'error')"
    },
    source: { type: 'text', notNull: true }, // Source des données
    rules_applied: { type: 'jsonb', default: '[]' }, // Règles appliquées
    identifiers_found: { type: 'jsonb', default: '[]' }, // Identifiants trouvés
    conflicts_detected: { type: 'jsonb', default: '[]' }, // Conflits détectés
    reconciliation_decisions: { type: 'jsonb', default: '[]' }, // Décisions de réconciliation
    input_data: { type: 'jsonb' }, // Données d'entrée
    output_data: { type: 'jsonb' }, // Données de sortie
    error_details: { type: 'text' }, // Détails d'erreur
    processing_time_ms: { type: 'integer' }, // Temps de traitement
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    processed_by: { type: 'text' } // Utilisateur ou système
  });

  // Index sur les événements
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_event' }, ['ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_event' }, ['event_type']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_event' }, ['status']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_event' }, ['source']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ire_event' }, ['created_at']);

  // Trigger pour updated_at sur les règles d'identification
  console.log('⚡ Création du trigger pour ire_identity_rule.updated_at...');
  await pgm.createTrigger({ schema: 'cmdb', name: 'ire_identity_rule' }, 'trg_ire_identity_rule_upd', {
    when: 'BEFORE',
    operation: 'UPDATE',
    level: 'ROW',
    function: 'cmdb.trg_ci_set_updated_at'
  });

  // Trigger pour updated_at sur les politiques de réconciliation
  console.log('⚡ Création du trigger pour ire_reconciliation_policy.updated_at...');
  await pgm.createTrigger({ schema: 'cmdb', name: 'ire_reconciliation_policy' }, 'trg_ire_reconciliation_policy_upd', {
    when: 'BEFORE',
    operation: 'UPDATE',
    level: 'ROW',
    function: 'cmdb.trg_ci_set_updated_at'
  });

  console.log('✅ Migration IRE infrastructure terminée avec succès');
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = async (pgm) => {
  console.log('🔄 Rollback de la migration IRE infrastructure');
  
  // Supprimer dans l'ordre inverse pour respecter les contraintes de clés étrangères
  await pgm.dropTable({ schema: 'cmdb', name: 'ire_event' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ire_reconciliation_policy' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_identifier' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ire_identity_rule' });
  
  console.log('✅ Rollback IRE infrastructure terminé');
};
