/**
 * Migration de Normalisation des Types d'ID
 * 
 * Objectif: Convertir tous les ID de bigserial vers serial pour:
 * - Cohérence dans l'API (tous les ID seront retournés comme string)
 * - Performance optimisée pour les lectures
 * - Uniformité des types de base de données
 * 
 * Tables concernées:
 * - ci: ci_id (bigserial -> serial)
 * - ci_attr_val: val_id (bigserial -> serial)
 * - ci_rel: rel_id (bigserial -> serial)  
 * - ci_history: history_id (bigserial -> serial)
 * 
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = async (pgm) => {
  console.log('🔄 Début de la migration normalize-id-types');
  
  // Vérifier si cette migration est nécessaire (tables avec bigserial existent)
  try {
    const schemaExists = await pgm.sql(`
      SELECT EXISTS (
        SELECT FROM information_schema.schemata 
        WHERE schema_name = 'cmdb'
      );
    `);
    
    if (!schemaExists || !schemaExists.rows || !schemaExists.rows[0]?.exists) {
      console.log('⚠️  Schema cmdb n\'existe pas, migration non nécessaire (nouvelle installation)');
      return;
    }
    
    const ciTableExists = await pgm.sql(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'cmdb' AND table_name = 'ci'
      );
    `);
    
    if (!ciTableExists || !ciTableExists.rows || !ciTableExists.rows[0]?.exists) {
      console.log('⚠️  Table ci n\'existe pas, migration non nécessaire (nouvelle installation)');
      return;
    }
  } catch (error) {
    console.log('⚠️  Erreur lors de la vérification des tables, probablement nouvelle installation:', error.message);
    return;
  }
  
  // 1. Vérifier les valeurs maximales actuelles pour s'assurer qu'elles sont < 2^31
  console.log('🔍 Vérification des valeurs maximales existantes...');
  
  const maxChecks = [
    { table: 'ci', column: 'ci_id' },
    { table: 'ci_attr_val', column: 'val_id' },
    { table: 'ci_rel', column: 'rel_id' },
    { table: 'ci_history', column: 'history_id' }
  ];
  
  for (const { table, column } of maxChecks) {
    try {
      // Vérifier si la table existe avant de vérifier les valeurs
      const tableExistsResult = await pgm.sql(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'cmdb' AND table_name = '${table}'
        );
      `);
      
      if (!tableExistsResult.rows[0]?.exists) {
        console.log(`⚠️  Table ${table} n'existe pas encore, passage...`);
        continue;
      }
      
      // Vérifier la valeur max actuelle
      const result = await pgm.sql(`
        SELECT COALESCE(MAX(${column}), 0) as max_val 
        FROM cmdb.${table}
      `);
      
      if (!result || !result.rows || result.rows.length === 0) {
        console.log(`⚠️  Aucune donnée trouvée dans ${table}.${column}, considérant comme valeur 0`);
        continue;
      }
      
      const maxVal = parseInt(result.rows[0]?.max_val || '0');
      const intMaxVal = 2147483647; // 2^31 - 1
      
      console.log(`📊 ${table}.${column}: max=${maxVal}, limit=${intMaxVal}`);
      
      if (maxVal >= intMaxVal) {
        throw new Error(`❌ Valeur trop grande dans ${table}.${column}: ${maxVal} >= ${intMaxVal}. Migration impossible.`);
      }
    } catch (error) {
      console.log(`⚠️  Erreur lors de la vérification de ${table}.${column}: ${error.message}`);
      // Dans le contexte de test, on peut ignorer cette erreur si la table n'existe pas
      if (error.message.includes('does not exist')) {
        console.log(`⚠️  Table ${table} n'existe pas, passage...`);
        continue;
      }
      throw error;
    }
  }
  
  console.log('✅ Toutes les valeurs sont dans la plage acceptable pour integer');
  
  // 2. Convertir les colonnes de bigserial vers serial
  // Nous devons procéder table par table en gérant les contraintes
  
  console.log('🔄 Conversion ci.ci_id (bigserial -> serial)...');
  
  // Vérifier si la table ci existe avant de procéder
  const ciTableExists = await pgm.sql(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_schema = 'cmdb' AND table_name = 'ci'
    );
  `);
  
  if (!ciTableExists.rows[0]?.exists) {
    console.log('⚠️  Table ci n\'existe pas, création des tables probablement pas encore effectuée');
    return; // Sortir de la migration, les tables seront créées avec les bons types par la suite
  }
  
  // Sauvegarder la valeur actuelle de la séquence
  const ciSeqResult = await pgm.sql(`SELECT last_value FROM cmdb.ci_ci_id_seq`);
  const ciSeqValue = ciSeqResult.rows[0]?.last_value || 1;
  
  // Modifier le type de colonne
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci' }, 'ci_id', {
    type: 'integer',
    using: 'ci_id::integer'
  });
  
  // Recréer la séquence avec le bon type
  await pgm.sql(`DROP SEQUENCE cmdb.ci_ci_id_seq CASCADE`);
  await pgm.sql(`CREATE SEQUENCE cmdb.ci_ci_id_seq AS integer START WITH ${ciSeqValue + 1}`);
  await pgm.sql(`ALTER TABLE cmdb.ci ALTER COLUMN ci_id SET DEFAULT nextval('cmdb.ci_ci_id_seq')`);
  await pgm.sql(`ALTER SEQUENCE cmdb.ci_ci_id_seq OWNED BY cmdb.ci.ci_id`);
  
  console.log('🔄 Conversion ci_attr_val.val_id (bigserial -> serial)...');
  
  const valSeqResult = await pgm.sql(`SELECT last_value FROM cmdb.ci_attr_val_val_id_seq`);
  const valSeqValue = valSeqResult.rows[0]?.last_value || 1;
  
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_attr_val' }, 'val_id', {
    type: 'integer',
    using: 'val_id::integer'
  });
  
  await pgm.sql(`DROP SEQUENCE cmdb.ci_attr_val_val_id_seq CASCADE`);
  await pgm.sql(`CREATE SEQUENCE cmdb.ci_attr_val_val_id_seq AS integer START WITH ${valSeqValue + 1}`);  
  await pgm.sql(`ALTER TABLE cmdb.ci_attr_val ALTER COLUMN val_id SET DEFAULT nextval('cmdb.ci_attr_val_val_id_seq')`);
  await pgm.sql(`ALTER SEQUENCE cmdb.ci_attr_val_val_id_seq OWNED BY cmdb.ci_attr_val.val_id`);
  
  console.log('🔄 Conversion ci_rel.rel_id (bigserial -> serial)...');
  
  const relSeqResult = await pgm.sql(`SELECT last_value FROM cmdb.ci_rel_rel_id_seq`);
  const relSeqValue = relSeqResult.rows[0]?.last_value || 1;
  
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_rel' }, 'rel_id', {
    type: 'integer', 
    using: 'rel_id::integer'
  });
  
  await pgm.sql(`DROP SEQUENCE cmdb.ci_rel_rel_id_seq CASCADE`);
  await pgm.sql(`CREATE SEQUENCE cmdb.ci_rel_rel_id_seq AS integer START WITH ${relSeqValue + 1}`);
  await pgm.sql(`ALTER TABLE cmdb.ci_rel ALTER COLUMN rel_id SET DEFAULT nextval('cmdb.ci_rel_rel_id_seq')`);
  await pgm.sql(`ALTER SEQUENCE cmdb.ci_rel_rel_id_seq OWNED BY cmdb.ci_rel.rel_id`);
  
  console.log('🔄 Conversion ci_history.history_id (bigserial -> serial)...');
  
  const histSeqResult = await pgm.sql(`SELECT last_value FROM cmdb.ci_history_history_id_seq`);
  const histSeqValue = histSeqResult.rows[0]?.last_value || 1;
  
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_history' }, 'history_id', {
    type: 'integer',
    using: 'history_id::integer'
  });
  
  await pgm.sql(`DROP SEQUENCE cmdb.ci_history_history_id_seq CASCADE`);
  await pgm.sql(`CREATE SEQUENCE cmdb.ci_history_history_id_seq AS integer START WITH ${histSeqValue + 1}`);
  await pgm.sql(`ALTER TABLE cmdb.ci_history ALTER COLUMN history_id SET DEFAULT nextval('cmdb.ci_history_history_id_seq')`);
  await pgm.sql(`ALTER SEQUENCE cmdb.ci_history_history_id_seq OWNED BY cmdb.ci_history.history_id`);
  
  // 3. Mettre à jour les colonnes de références qui pointent vers les IDs convertis
  console.log('🔄 Mise à jour des colonnes de référence...');
  
  // ci_attr_val.ci_id (référence vers ci.ci_id)
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_id', {
    type: 'integer',
    using: 'ci_id::integer'
  });
  
  // ci_attr_val.val_ref_ci (référence vers ci.ci_id)
  await pgm.sql(`
    UPDATE cmdb.ci_attr_val 
    SET val_ref_ci = val_ref_ci::integer 
    WHERE val_ref_ci IS NOT NULL
  `);
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_attr_val' }, 'val_ref_ci', {
    type: 'integer'
  });
  
  // ci_rel.src_ci_id et dst_ci_id (références vers ci.ci_id)
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_rel' }, 'src_ci_id', {
    type: 'integer',
    using: 'src_ci_id::integer'
  });
  
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_rel' }, 'dst_ci_id', {
    type: 'integer', 
    using: 'dst_ci_id::integer'
  });
  
  // ci_history.ci_id (référence vers ci.ci_id - pas de FK car historique)
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_history' }, 'ci_id', {
    type: 'integer',
    using: 'ci_id::integer'
  });
  
  // 4. Recréer les contraintes de clé étrangère avec les nouveaux types
  console.log('🔗 Recréation des contraintes de clé étrangère...');
  
  // ci_attr_val -> ci
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_attr_val_ci_id_fkey', {
    foreignKeys: {
      columns: 'ci_id',
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    }
  });
  
  // ci_attr_val -> ci (val_ref_ci)
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_attr_val_val_ref_ci_fkey', {
    foreignKeys: {
      columns: 'val_ref_ci',
      references: 'cmdb.ci(ci_id)'
    }
  });
  
  // ci_rel -> ci (src_ci_id)
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_rel' }, 'ci_rel_src_ci_id_fkey', {
    foreignKeys: {
      columns: 'src_ci_id',
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    }
  });
  
  // ci_rel -> ci (dst_ci_id)  
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_rel' }, 'ci_rel_dst_ci_id_fkey', {
    foreignKeys: {
      columns: 'dst_ci_id',
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    }
  });
  
  // 5. Recréer les index avec les nouveaux types
  console.log('📊 Recréation des index optimisés...');
  
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_attr_val' }, ['ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_rel' }, ['src_ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_rel' }, ['dst_ci_id']);
  await pgm.createIndex({ schema: 'cmdb', name: 'ci_history' }, ['ci_id']);
  
  console.log('✅ Migration normalize-id-types terminée avec succès');
  console.log('📝 Tous les ID sont maintenant de type integer (serial) pour cohérence API');
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = async (pgm) => {
  console.log('🔄 Rollback de la migration normalize-id-types');
  
  // Cette migration de rollback remet les types bigserial
  // ATTENTION: Risque de perte de données si des ID > 2^31 ont été créés
  
  console.log('⚠️  ATTENTION: Le rollback peut causer des problèmes si des ID > 2^31 existent');
  
  // Reconvertir en bigserial (dans l'ordre inverse)
  
  // 1. Supprimer les contraintes FK qui vont être affectées
  await pgm.dropConstraint({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_attr_val_ci_id_fkey');
  await pgm.dropConstraint({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_attr_val_val_ref_ci_fkey');
  await pgm.dropConstraint({ schema: 'cmdb', name: 'ci_rel' }, 'ci_rel_src_ci_id_fkey');
  await pgm.dropConstraint({ schema: 'cmdb', name: 'ci_rel' }, 'ci_rel_dst_ci_id_fkey');
  
  // 2. Reconvertir les colonnes vers bigint/bigserial
  
  // ci_history.history_id
  const histSeqResult = await pgm.sql(`SELECT last_value FROM cmdb.ci_history_history_id_seq`);
  const histSeqValue = histSeqResult.rows[0]?.last_value || 1;
  
  await pgm.sql(`DROP SEQUENCE cmdb.ci_history_history_id_seq CASCADE`);
  await pgm.sql(`CREATE SEQUENCE cmdb.ci_history_history_id_seq AS bigint START WITH ${histSeqValue + 1}`);
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_history' }, 'history_id', {
    type: 'bigint',
    default: pgm.func('nextval(\'cmdb.ci_history_history_id_seq\')')
  });
  await pgm.sql(`ALTER SEQUENCE cmdb.ci_history_history_id_seq OWNED BY cmdb.ci_history.history_id`);
  
  // ci_history.ci_id
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_history' }, 'ci_id', {
    type: 'bigint'
  });
  
  // ci_rel.rel_id
  const relSeqResult = await pgm.sql(`SELECT last_value FROM cmdb.ci_rel_rel_id_seq`);
  const relSeqValue = relSeqResult.rows[0]?.last_value || 1;
  
  await pgm.sql(`DROP SEQUENCE cmdb.ci_rel_rel_id_seq CASCADE`);
  await pgm.sql(`CREATE SEQUENCE cmdb.ci_rel_rel_id_seq AS bigint START WITH ${relSeqValue + 1}`);
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_rel' }, 'rel_id', {
    type: 'bigint',
    default: pgm.func('nextval(\'cmdb.ci_rel_rel_id_seq\')')
  });
  await pgm.sql(`ALTER SEQUENCE cmdb.ci_rel_rel_id_seq OWNED BY cmdb.ci_rel.rel_id`);
  
  // ci_rel références
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_rel' }, 'src_ci_id', {
    type: 'bigint'
  });
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_rel' }, 'dst_ci_id', {
    type: 'bigint'
  });
  
  // ci_attr_val.val_id
  const valSeqResult = await pgm.sql(`SELECT last_value FROM cmdb.ci_attr_val_val_id_seq`);
  const valSeqValue = valSeqResult.rows[0]?.last_value || 1;
  
  await pgm.sql(`DROP SEQUENCE cmdb.ci_attr_val_val_id_seq CASCADE`);
  await pgm.sql(`CREATE SEQUENCE cmdb.ci_attr_val_val_id_seq AS bigint START WITH ${valSeqValue + 1}`);
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_attr_val' }, 'val_id', {
    type: 'bigint',
    default: pgm.func('nextval(\'cmdb.ci_attr_val_val_id_seq\')')
  });
  await pgm.sql(`ALTER SEQUENCE cmdb.ci_attr_val_val_id_seq OWNED BY cmdb.ci_attr_val.val_id`);
  
  // ci_attr_val références
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_id', {
    type: 'bigint'
  });
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci_attr_val' }, 'val_ref_ci', {
    type: 'bigint'
  });
  
  // ci.ci_id
  const ciSeqResult = await pgm.sql(`SELECT last_value FROM cmdb.ci_ci_id_seq`);
  const ciSeqValue = ciSeqResult.rows[0]?.last_value || 1;
  
  await pgm.sql(`DROP SEQUENCE cmdb.ci_ci_id_seq CASCADE`);
  await pgm.sql(`CREATE SEQUENCE cmdb.ci_ci_id_seq AS bigint START WITH ${ciSeqValue + 1}`);
  await pgm.alterColumn({ schema: 'cmdb', name: 'ci' }, 'ci_id', {
    type: 'bigint',
    default: pgm.func('nextval(\'cmdb.ci_ci_id_seq\')')
  });
  await pgm.sql(`ALTER SEQUENCE cmdb.ci_ci_id_seq OWNED BY cmdb.ci.ci_id`);
  
  // 3. Recréer les contraintes FK
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_attr_val_ci_id_fkey', {
    foreignKeys: {
      columns: 'ci_id',
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    }
  });
  
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_attr_val' }, 'ci_attr_val_val_ref_ci_fkey', {
    foreignKeys: {
      columns: 'val_ref_ci',
      references: 'cmdb.ci(ci_id)'
    }
  });
  
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_rel' }, 'ci_rel_src_ci_id_fkey', {
    foreignKeys: {
      columns: 'src_ci_id',
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    }
  });
  
  await pgm.addConstraint({ schema: 'cmdb', name: 'ci_rel' }, 'ci_rel_dst_ci_id_fkey', {
    foreignKeys: {
      columns: 'dst_ci_id',
      references: 'cmdb.ci(ci_id)',
      onDelete: 'CASCADE'
    }
  });
  
  console.log('✅ Rollback terminé - Types bigserial restaurés');
};