/**
 * Migration pour la table d'audit de réconciliation IRE - Sprint 5
 */

exports.up = async (pgm) => {
  // Table d'audit pour les opérations de réconciliation
  pgm.createTable({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, {
    audit_id: {
      type: 'serial',
      primaryKey: true
    },
    ci_id: {
      type: 'varchar(50)',
      notNull: true,
      comment: 'ID du CI concerné par la réconciliation'
    },
    source: {
      type: 'varchar(100)',
      notNull: true,
      comment: 'Source des données (monitoring, discovery, manual, etc.)'
    },
    user_name: {
      type: 'varchar(100)',
      comment: 'Nom de l\'utilisateur qui a initié la réconciliation'
    },
    request_id: {
      type: 'varchar(100)',
      comment: 'ID de la requête pour corrélation'
    },
    reconciliation_timestamp: {
      type: 'timestamp',
      notNull: true,
      comment: 'Timestamp de l\'opération de réconciliation'
    },
    decisions: {
      type: 'jsonb',
      notNull: true,
      comment: 'Toutes les décisions de réconciliation prises'
    },
    conflicts: {
      type: 'jsonb',
      notNull: true,
      comment: 'Conflits détectés pendant la réconciliation'
    },
    changes_applied: {
      type: 'jsonb',
      notNull: true,
      comment: 'Changements effectivement appliqués'
    },
    processing_time_ms: {
      type: 'integer',
      notNull: true,
      default: 0,
      comment: 'Temps de traitement en millisecondes'
    },
    success: {
      type: 'boolean',
      notNull: true,
      comment: 'Indique si la réconciliation a réussi'
    },
    error_message: {
      type: 'text',
      comment: 'Message d\'erreur en cas d\'échec'
    },
    context_metadata: {
      type: 'jsonb',
      default: '{}',
      comment: 'Métadonnées contextuelles additionnelles'
    },
    created_at: {
      type: 'timestamp',
      notNull: true,
      default: pgm.func('NOW()'),
      comment: 'Timestamp de création de l\'enregistrement d\'audit'
    }
  }, {
    comment: 'Audit des opérations de réconciliation IRE'
  });

  // Index pour les requêtes courantes
  pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, 'ci_id', {
    name: 'idx_ire_reconciliation_audit_ci_id'
  });

  pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, 'source', {
    name: 'idx_ire_reconciliation_audit_source'
  });

  pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, 'reconciliation_timestamp', {
    name: 'idx_ire_reconciliation_audit_timestamp'
  });

  pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, 'success', {
    name: 'idx_ire_reconciliation_audit_success'
  });

  pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, 'user_name', {
    name: 'idx_ire_reconciliation_audit_user_name'
  });

  // Index composite pour les requêtes temporelles par CI
  pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, 
    ['ci_id', 'reconciliation_timestamp'], {
    name: 'idx_ire_reconciliation_audit_ci_timestamp'
  });

  // Index GIN pour les recherches dans les champs JSON
  pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, 'decisions', {
    name: 'idx_ire_reconciliation_audit_decisions_gin',
    method: 'gin'
  });

  pgm.createIndex({ schema: 'cmdb', name: 'ire_reconciliation_audit' }, 'conflicts', {
    name: 'idx_ire_reconciliation_audit_conflicts_gin',
    method: 'gin'
  });

  // Contrainte de check pour s'assurer que les conflits sont un array JSON valide
  pgm.addConstraint({ schema: 'cmdb', name: 'ire_reconciliation_audit' },
    'chk_ire_reconciliation_audit_decisions_is_array',
    'CHECK (jsonb_typeof(decisions) = \'array\')'
  );

  pgm.addConstraint({ schema: 'cmdb', name: 'ire_reconciliation_audit' },
    'chk_ire_reconciliation_audit_conflicts_is_array',
    'CHECK (jsonb_typeof(conflicts) = \'array\')'
  );

  // Trigger pour la validation des données JSON (optionnel - pour debugging)
  pgm.sql(`
    CREATE OR REPLACE FUNCTION cmdb.validate_reconciliation_audit_data()
    RETURNS TRIGGER AS $$
    BEGIN
      -- Valider que decisions est un array de décisions valides
      IF NOT (
        SELECT jsonb_typeof(NEW.decisions) = 'array' AND
               (jsonb_array_length(NEW.decisions) = 0 OR
                (SELECT bool_and(
                  elem ? 'attribute_name' AND 
                  elem ? 'strategy' AND 
                  elem ? 'applied' AND
                  elem ? 'reason'
                ) FROM jsonb_array_elements(NEW.decisions) AS elem))
      ) THEN
        RAISE EXCEPTION 'Invalid decisions format in reconciliation audit';
      END IF;

      -- Valider que conflicts est un array de conflits valides
      IF NOT (
        SELECT jsonb_typeof(NEW.conflicts) = 'array' AND
               (jsonb_array_length(NEW.conflicts) = 0 OR
                (SELECT bool_and(
                  elem ? 'attribute_name' AND 
                  elem ? 'strategy' AND 
                  elem ? 'resolution'
                ) FROM jsonb_array_elements(NEW.conflicts) AS elem))
      ) THEN
        RAISE EXCEPTION 'Invalid conflicts format in reconciliation audit';
      END IF;

      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `);

  pgm.createTrigger({ schema: 'cmdb', name: 'ire_reconciliation_audit' },
    'trg_validate_reconciliation_audit_data',
    {
      when: 'BEFORE',
      operation: ['INSERT', 'UPDATE'],
      function: { schema: 'cmdb', name: 'validate_reconciliation_audit_data' }
    }
  );
};

exports.down = async (pgm) => {
  // Supprimer le trigger et la fonction
  pgm.dropTrigger({ schema: 'cmdb', name: 'ire_reconciliation_audit' },
    'trg_validate_reconciliation_audit_data', { ifExists: true });
  
  pgm.dropFunction({ schema: 'cmdb', name: 'validate_reconciliation_audit_data' },
    [], { ifExists: true });

  // Supprimer la table (les index seront automatiquement supprimés)
  pgm.dropTable({ schema: 'cmdb', name: 'ire_reconciliation_audit' });
};