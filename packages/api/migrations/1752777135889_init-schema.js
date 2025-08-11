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
  console.log('🚀 Début de la migration init-schema');
  
  // Créer le schéma CMDB
  console.log('📁 Création du schéma cmdb...');
  await pgm.createSchema('cmdb', { ifNotExists: true });
  
  // Activer l'extension pg_trgm pour les index GIN sur les chaînes (dans public schema)
  console.log('🔧 Activation de l\'extension pg_trgm...');
  await pgm.createExtension('pg_trgm', { ifNotExists: true, schema: 'public' });
  
  // Créer l'énumération ci_status
  console.log('📋 Création de l\'énumération ci_status...');
  await pgm.createType({ schema: 'cmdb', name: 'ci_status' }, [
    'identified', 'planned', 'approved', 'in_build', 'in_test',
    'in_production', 'in_maintenance', 'retired', 'archived'
  ]);
  
  // Table des environnements
  console.log('🌍 Création de la table ci_environment...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci_environment' }, {
    env_id: { type: 'serial', primaryKey: true },
    name: { 
      type: 'text', 
      unique: true, 
      notNull: true,
      check: "name ~ '^[A-Za-z0-9_-]+$'"
    },
    description: { type: 'text' }
  });
  
  // Table des classes de CI
  console.log('📦 Création de la table ci_class...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci_class' }, {
    class_id: { type: 'serial', primaryKey: true },
    parent_class_id: { type: 'integer' },
    name: { type: 'text', unique: true, notNull: true },
    description: { type: 'text' },
    is_abstract: { type: 'boolean', notNull: true, default: false }
  });
  
  
  // Ajouter la contrainte de clé étrangère auto-référentielle après la création de la table
  console.log('🔗 Ajout de la contrainte auto-référentielle sur ci_class...');
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_class' }, 'ci_class_parent_fk', {
    foreignKeys: {
      columns: 'parent_class_id',
      references: 'cmdb.ci_class(class_id)',
      onDelete: 'SET NULL'
    }
  });
  
  // Table des définitions d'attributs
  console.log('🏷️  Création de la table ci_attr_def...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci_attr_def' }, {
    attr_id: { type: 'serial', primaryKey: true },
    class_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_class(class_id)',
      onDelete: 'CASCADE'
    },
    name: { type: 'text', notNull: true },
    data_type: { 
      type: 'text', 
      notNull: true,
      check: "data_type IN ('string','text','int','numeric','bool','date','timestamp','json','ref','inet','cidr')"
    },
    is_required: { type: 'boolean', notNull: true, default: false },
    is_multi: { type: 'boolean', notNull: true, default: false },
    allowed_values: { type: 'text[]' },
    units: { type: 'text' },
    description: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });
  
  console.log('🔗 Ajout de la contrainte de clé étrangère sur ci_attr_def...');
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_attr_def' }, 'ci_attr_def_class_fk', {
    foreignKeys: {
      columns: 'class_id',
      references: 'cmdb.ci_class(class_id)',
      onDelete: 'CASCADE'
    }
  });
  
  console.log('🔗 Ajout de la contrainte unique sur ci_attr_def...');
  await pgm.createConstraint({ schema: 'cmdb', name: 'ci_attr_def' }, 'ci_attr_def_class_name_unique', 
    'UNIQUE (class_id, name)');
  
  // Table des Configuration Items
  console.log('💾 Création de la table ci...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci' }, {
    ci_id: { type: 'bigserial', primaryKey: true },
    class_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_class(class_id)'
    },
    name: { type: 'text', notNull: true },
    external_key: { type: 'text' },
    status: { type: 'cmdb.ci_status', notNull: true, default: 'identified' },
    env_id: { 
      type: 'integer',
      references: 'cmdb.ci_environment(env_id)'
    },
    org_id: { type: 'bigint' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });
  
  // Fonction et trigger pour updated_at
  console.log('⚡ Création de la fonction trigger pour updated_at...');
  await pgm.createFunction('cmdb.trg_ci_set_updated_at', [], {
    returns: 'trigger',
    language: 'plpgsql',
    replace: true
  }, 'BEGIN NEW.updated_at := now(); RETURN NEW; END;');
  
  console.log('🔔 Création du trigger pour updated_at...');
  await pgm.createTrigger({ schema: 'cmdb', name: 'ci' }, 'trg_ci_upd', {
    when: 'BEFORE',
    operation: 'UPDATE',
    level: 'ROW',
    function: 'cmdb.trg_ci_set_updated_at'
  });
  
  // Table des valeurs d'attributs (EAV)
  console.log('📊 Création de la table ci_attr_val (EAV)...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci_attr_val' }, {
    val_id: { type: 'bigserial', primaryKey: true },
    ci_id: { 
      type: 'bigint', 
      notNull: true,
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    },
    attr_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_attr_def(attr_id)',
      onDelete: 'CASCADE'
    },
    val_string: { type: 'text' },
    val_number: { type: 'numeric' },
    val_bool: { type: 'boolean' },
    val_date: { type: 'date' },
    val_ts: { type: 'timestamptz' },
    val_json: { type: 'jsonb' },
    val_ref_ci: { 
      type: 'bigint',
      references: 'cmdb.ci(ci_id)'
    },
    val_inet: { type: 'inet' },
    val_cidr: { type: 'cidr' }
  });
  
  console.log('🔗 Ajout de contraintes sur ci_attr_val...');
  // Index unique pour éviter les doublons (ci_id, attr_id) avec contrainte CHECK pour s'assurer qu'une seule valeur est définie
  await pgm.createConstraint({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_attr_val_unique', 
    'UNIQUE (ci_id, attr_id)');
  
  // Contrainte CHECK pour s'assurer qu'exactement une valeur est définie
  await pgm.createConstraint({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_attr_val_single_value', `
    CHECK (
      (val_string IS NOT NULL)::int + 
      (val_number IS NOT NULL)::int + 
      (val_bool IS NOT NULL)::int + 
      (val_date IS NOT NULL)::int + 
      (val_ts IS NOT NULL)::int + 
      (val_json IS NOT NULL)::int + 
      (val_ref_ci IS NOT NULL)::int + 
      (val_inet IS NOT NULL)::int + 
      (val_cidr IS NOT NULL)::int = 1
    )
  `);
  
  // Table des types de relations
  console.log('🔗 Création de la table ci_rel_type...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci_rel_type' }, {
    rel_type_id: { type: 'serial', primaryKey: true },
    name: { type: 'text', unique: true, notNull: true },
    src_class_id: { 
      type: 'integer',
      references: 'cmdb.ci_class(class_id)'
    },
    dst_class_id: { 
      type: 'integer',
      references: 'cmdb.ci_class(class_id)'
    },
    cardinality: { 
      type: 'text',
      check: "cardinality IN ('1:1','1:N','N:M')"
    },
    is_directional: { type: 'boolean', notNull: true, default: true },
    description: { type: 'text' }
  });
  
  // Table des relations
  console.log('🔄 Création de la table ci_rel...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci_rel' }, {
    rel_id: { type: 'bigserial', primaryKey: true },
    rel_type_id: { 
      type: 'integer', 
      notNull: true,
      references: 'cmdb.ci_rel_type(rel_type_id)'
    },
    src_ci_id: { 
      type: 'bigint', 
      notNull: true,
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    },
    dst_ci_id: { 
      type: 'bigint', 
      notNull: true,
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    },
    status: { type: 'cmdb.ci_status', notNull: true, default: 'identified' },
    valid_from: { type: 'timestamptz' },
    valid_to: { type: 'timestamptz' },
    discovered_by: { type: 'text' },
    confidence: { type: 'numeric' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') }
  });
  
  // Table d'historique
  console.log('📜 Création de la table ci_history...');
  await pgm.createTable({ schema: 'cmdb', name: 'ci_history' }, {
    history_id: { type: 'bigserial', primaryKey: true },
    ci_id: { type: 'bigint', notNull: true },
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
  
  console.log('🔗 Ajout de la contrainte de clé étrangère sur ci_history...');
  // Index pour les performances
  await pgm.createIndex({ schema: 'cmdb', name: 'ci' }, ['class_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci' }, ['status']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci' }, ['env_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci' }, ['external_key']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_attr_val' }, ['ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_attr_val' }, ['attr_id']);
  await pgm.sql('CREATE INDEX ci_attr_val_val_string_gin_index ON cmdb.ci_attr_val USING gin (val_string gin_trgm_ops);');
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_rel' }, ['src_ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_rel' }, ['dst_ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_rel' }, ['rel_type_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_history' }, ['ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_history' }, ['changed_at']);
  console.log('🔗 Ajout des environnements de base...');
  // Insérer les environnements de base
  await pgm.sql(`
    INSERT INTO cmdb.ci_environment (name, description)
    VALUES 
      ('development', 'Environnement de développement'),
      ('testing', 'Environnement de test'),
      ('staging', 'Environnement de pré-production'),
      ('production', 'Environnement de production')
  `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = async (pgm) => {
  // Supprimer dans l'ordre inverse
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_history' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_rel' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_rel_type' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_attr_val' });
  await pgm.dropFunction('cmdb.trg_ci_set_updated_at', []);
  await pgm.dropTable({ schema: 'cmdb', name: 'ci' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_attr_def' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_class' });
  await pgm.dropTable({ schema: 'cmdb', name: 'ci_environment' });
  await pgm.dropType('cmdb.ci_status');
  await pgm.dropSchema('cmdb');
  await pgm.dropExtension('pg_trgm');
};
