/**
 * Tests pour ReconciliationAuditService - Sprint 5
 */

import { Pool } from 'pg';
import { ReconciliationAuditService } from '../../../ire/services/ReconciliationAuditService';
import { ReconciliationResult, ReconciliationContext, ReconciliationStrategy } from '../../../ire/types/reconciliation';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';
import { DatabaseConnection } from '../../../config/database';

describe('ReconciliationAuditService', () => {
  let pool: Pool;
  let auditService: ReconciliationAuditService;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const suite = await createTestSuite('reconciliation_audit_service');
    db = suite.db;
    pool = db.getPool();
    auditService = new ReconciliationAuditService(pool);
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  beforeEach(async () => {
    // Nettoyer les données de test
    await pool.query('DELETE FROM cmdb.ire_reconciliation_audit WHERE ci_id LIKE \'test_%\'');
  });

  describe('recordReconciliationAudit', () => {
    test('should record successful reconciliation audit', async () => {
      // Setup
      const result: ReconciliationResult = {
        success: true,
        ci_id: 'test_ci_1',
        decisions: [
          {
            attribute_name: 'name',
            old_value: 'Old Name',
            new_value: 'New Name',
            source: 'monitoring',
            strategy: 'always',
            applied: true,
            reason: 'Always replace strategy applied',
            metadata: { confidence: 1.0, timestamp: new Date() }
          }
        ],
        conflicts: [],
        changes_applied: { name: 'New Name' },
        processing_time_ms: 25
      };

      const context: ReconciliationContext = {
        ci_id: 'test_ci_1',
        class_id: 1,
        source: 'monitoring',
        user: 'test_user',
        request_id: 'req_123',
        timestamp: new Date(),
        dry_run: false,
        policies: []
      };

      // Test
      const auditId = await auditService.recordReconciliationAudit(result, context);

      // Verify
      expect(auditId).toBeGreaterThan(0);

      // Vérifier en base
      const auditEntry = await pool.query(
        'SELECT * FROM cmdb.ire_reconciliation_audit WHERE audit_id = $1',
        [auditId]
      );

      expect(auditEntry.rows).toHaveLength(1);
      const entry = auditEntry.rows[0];
      expect(entry.ci_id).toBe('test_ci_1');
      expect(entry.source).toBe('monitoring');
      expect(entry.user_name).toBe('test_user');
      expect(entry.request_id).toBe('req_123');
      expect(entry.success).toBe(true);
      expect(entry.processing_time_ms).toBe(25);
      
      const decisions = entry.decisions;
      expect(decisions).toHaveLength(1);
      expect(decisions[0].attribute_name).toBe('name');
      expect(decisions[0].applied).toBe(true);
    });

    test('should record failed reconciliation audit', async () => {
      // Setup
      const result: ReconciliationResult = {
        success: false,
        ci_id: 'test_ci_2',
        decisions: [],
        conflicts: [],
        changes_applied: {},
        error: 'CI not found',
        processing_time_ms: 5
      };

      const context: ReconciliationContext = {
        ci_id: 'test_ci_2',
        class_id: 0,
        source: 'manual',
        timestamp: new Date(),
        dry_run: true,
        policies: []
      };

      // Test
      const auditId = await auditService.recordReconciliationAudit(result, context);

      // Verify
      expect(auditId).toBeGreaterThan(0);

      const auditEntry = await pool.query(
        'SELECT * FROM cmdb.ire_reconciliation_audit WHERE audit_id = $1',
        [auditId]
      );

      const entry = auditEntry.rows[0];
      expect(entry.success).toBe(false);
      expect(entry.error_message).toBe('CI not found');
      expect(entry.user_name).toBeNull();
    });

    test('should record reconciliation with conflicts', async () => {
      // Setup
      const result: ReconciliationResult = {
        success: true,
        ci_id: 'test_ci_3',
        decisions: [
          {
            attribute_name: 'protected',
            old_value: 'original',
            new_value: 'attempted_change',
            source: 'discovery',
            strategy: 'never',
            applied: false,
            reason: 'Protected attribute (never strategy)'
          }
        ],
        conflicts: [
          {
            attribute_name: 'protected',
            current_value: 'original',
            new_value: 'attempted_change',
            source: 'discovery',
            strategy: 'never',
            resolution: 'target',
            details: 'Protected attribute cannot be changed'
          }
        ],
        changes_applied: {},
        processing_time_ms: 15
      };

      const context: ReconciliationContext = {
        ci_id: 'test_ci_3',
        class_id: 1,
        source: 'discovery',
        timestamp: new Date(),
        dry_run: false,
        policies: [
          {
            policy_id: 1,
            class_id: 1,
            attribute_name: 'protected',
            strategy: 'never',
            source_priorities: {},
            merge_config: {},
            created_at: new Date(),
            updated_at: new Date()
          }
        ]
      };

      // Test
      const auditId = await auditService.recordReconciliationAudit(result, context);

      // Verify
      expect(auditId).toBeGreaterThan(0);

      const auditEntry = await pool.query(
        'SELECT * FROM cmdb.ire_reconciliation_audit WHERE audit_id = $1',
        [auditId]
      );

      const entry = auditEntry.rows[0];
      const conflicts = entry.conflicts;
      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].attribute_name).toBe('protected');
      expect(conflicts[0].strategy).toBe('never');

      const contextMetadata = entry.context_metadata;
      expect(contextMetadata.policies_count).toBe(1);
    });
  });

  describe('getReconciliationAuditHistory', () => {
    beforeEach(async () => {
      // Créer des données de test
      await createTestAuditEntries();
    });

    test('should retrieve audit history for specific CI', async () => {
      const result = await auditService.getReconciliationAuditHistory({
        ci_id: 'test_ci_history_1',
        limit: 10,
        offset: 0
      });

      expect(result.entries).toHaveLength(2);
      expect(result.total_count).toBe(2);

      const entries = result.entries;
      expect(entries[0].ci_id).toBe('test_ci_history_1'); // Most recent first
      expect(entries[1].ci_id).toBe('test_ci_history_1');
    });

    test('should filter by source', async () => {
      const result = await auditService.getReconciliationAuditHistory({
        source: 'monitoring',
        limit: 10,
        offset: 0
      });

      expect(result.entries.length).toBeGreaterThan(0);
      result.entries.forEach(entry => {
        expect(entry.source).toBe('monitoring');
      });
    });

    test('should filter by success status', async () => {
      const successResult = await auditService.getReconciliationAuditHistory({
        success: true,
        limit: 10,
        offset: 0
      });

      const failureResult = await auditService.getReconciliationAuditHistory({
        success: false,
        limit: 10,
        offset: 0
      });

      expect(successResult.entries.length).toBeGreaterThan(0);
      successResult.entries.forEach(entry => {
        expect(entry.success).toBe(true);
      });

      expect(failureResult.entries.length).toBeGreaterThan(0);
      failureResult.entries.forEach(entry => {
        expect(entry.success).toBe(false);
      });
    });

    test('should filter by date range', async () => {
      const fromDate = new Date();
      fromDate.setHours(fromDate.getHours() - 1); // 1 hour ago

      const toDate = new Date();
      toDate.setHours(toDate.getHours() + 1); // 1 hour from now

      const result = await auditService.getReconciliationAuditHistory({
        from_date: fromDate,
        to_date: toDate,
        limit: 50
      });

      expect(result.entries.length).toBeGreaterThan(0);
      result.entries.forEach(entry => {
        expect(entry.reconciliation_timestamp >= fromDate).toBe(true);
        expect(entry.reconciliation_timestamp <= toDate).toBe(true);
      });
    });

    test('should paginate results', async () => {
      const page1 = await auditService.getReconciliationAuditHistory({
        limit: 2,
        offset: 0
      });

      const page2 = await auditService.getReconciliationAuditHistory({
        limit: 2,
        offset: 2
      });

      expect(page1.entries).toHaveLength(2);
      expect(page2.entries).toHaveLength(2);
      expect(page1.entries[0].audit_id).not.toBe(page2.entries[0].audit_id);
    });
  });

  describe('getReconciliationAuditStats', () => {
    beforeEach(async () => {
      await createTestAuditEntries();
    });

    test('should calculate audit statistics', async () => {
      const stats = await auditService.getReconciliationAuditStats();

      expect(stats.total_reconciliations).toBeGreaterThan(0);
      expect(stats.successful_reconciliations).toBeGreaterThan(0);
      expect(stats.failed_reconciliations).toBeGreaterThan(0);
      expect(stats.avg_processing_time_ms).toBeGreaterThan(0);
      expect(stats.most_active_sources).toBeInstanceOf(Array);
      expect(stats.most_reconciled_attributes).toBeInstanceOf(Array);
      expect(typeof stats.strategy_usage).toBe('object');

      // Vérifier que les totaux correspondent
      expect(stats.total_reconciliations).toBe(
        stats.successful_reconciliations + stats.failed_reconciliations
      );
    });

    test('should calculate statistics with date range', async () => {
      const fromDate = new Date();
      fromDate.setHours(fromDate.getHours() - 1);

      const stats = await auditService.getReconciliationAuditStats(fromDate);

      expect(stats.total_reconciliations).toBeGreaterThan(0);
    });

    test('should include strategy usage breakdown', async () => {
      const stats = await auditService.getReconciliationAuditStats();

      expect(Object.keys(stats.strategy_usage).length).toBeGreaterThan(0);
      
      // Vérifier que les stratégies courantes sont présentes
      const strategies = Object.keys(stats.strategy_usage);
      expect(strategies).toEqual(
        expect.arrayContaining(['always', 'never', 'if_null'])
      );
    });
  });

  describe('cleanupOldAuditEntries', () => {
    test('should clean up old audit entries', async () => {
      // Créer une ancienne entrée
      await pool.query(`
        INSERT INTO cmdb.ire_reconciliation_audit (
          ci_id, source, reconciliation_timestamp, decisions, conflicts, 
          changes_applied, processing_time_ms, success, created_at
        ) VALUES (
          'test_old', 'cleanup_test', $1, '[]', '[]', '{}', 10, true, $1
        )
      `, [new Date('2023-01-01')]);

      // Nettoyer les entrées de plus de 30 jours
      const deletedCount = await auditService.cleanupOldAuditEntries(30);

      expect(deletedCount).toBeGreaterThan(0);

      // Vérifier que l'ancienne entrée a été supprimée
      const result = await pool.query(
        'SELECT COUNT(*) as count FROM cmdb.ire_reconciliation_audit WHERE ci_id = \'test_old\''
      );
      expect(parseInt(result.rows[0].count)).toBe(0);
    });
  });

  // Helper function to create test audit entries
  async function createTestAuditEntries() {
    const now = new Date();
    const entries = [
      {
        ci_id: 'test_ci_history_1',
        source: 'monitoring',
        success: true,
        timestamp: new Date(now.getTime() - 1000) // 1 second ago
      },
      {
        ci_id: 'test_ci_history_1',
        source: 'discovery',
        success: true,
        timestamp: new Date(now.getTime() - 2000) // 2 seconds ago
      },
      {
        ci_id: 'test_ci_history_2',
        source: 'monitoring',
        success: false,
        timestamp: new Date(now.getTime() - 3000) // 3 seconds ago
      },
      {
        ci_id: 'test_ci_history_3',
        source: 'manual',
        success: true,
        timestamp: new Date(now.getTime() - 4000) // 4 seconds ago
      }
    ];

    for (const entry of entries) {
      await pool.query(`
        INSERT INTO cmdb.ire_reconciliation_audit (
          ci_id, source, user_name, reconciliation_timestamp, decisions, conflicts,
          changes_applied, processing_time_ms, success, error_message, context_metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      `, [
        entry.ci_id,
        entry.source,
        'test_user',
        entry.timestamp,
        JSON.stringify([{
          attribute_name: 'name',
          old_value: 'old',
          new_value: 'new',
          source: entry.source,
          strategy: entry.source === 'monitoring' ? 'always' : (entry.source === 'manual' ? 'if_null' : 'never'),
          applied: entry.success,
          reason: entry.success ? 'Applied successfully' : 'Failed to apply'
        }]),
        JSON.stringify(entry.success ? [] : [{
          attribute_name: 'name',
          current_value: 'old',
          new_value: 'new',
          source: entry.source,
          strategy: 'never',
          resolution: 'target'
        }]),
        JSON.stringify(entry.success ? { name: 'new' } : {}),
        Math.floor(Math.random() * 50) + 5, // 5-55ms
        entry.success,
        entry.success ? null : 'Test error',
        JSON.stringify({ class_id: 1, dry_run: false })
      ]);
    }
  }
});