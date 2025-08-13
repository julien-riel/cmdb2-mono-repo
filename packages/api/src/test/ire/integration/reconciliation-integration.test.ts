/**
 * Tests d'intégration pour le système de réconciliation complet - Sprint 5
 * Démontre le fonctionnement end-to-end du moteur de réconciliation avec audit
 */

import { Pool } from 'pg';
import { ReconciliationService } from '../../../ire/services/ReconciliationService';
import { ReconciliationAuditService } from '../../../ire/services/ReconciliationAuditService';
import { IREReconciliationPolicyModel } from '../../../ire/models/IREReconciliationPolicyModel';
import { CIModel } from '../../../models/CIModel';
import { CIStatus } from '../../../types/ci';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';
import { DatabaseConnection } from '../../../config/database';

describe('Reconciliation System Integration', () => {
  let pool: Pool;
  let reconciliationService: ReconciliationService;
  let auditService: ReconciliationAuditService;
  let policyModel: IREReconciliationPolicyModel;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const suite = await createTestSuite('reconciliation_integration');
    db = suite.db;
    pool = db.getPool();
    
    reconciliationService = new ReconciliationService(pool);
    auditService = new ReconciliationAuditService(pool);
    policyModel = new IREReconciliationPolicyModel(pool);
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  beforeEach(async () => {
    // Nettoyer les données de test
    await pool.query('DELETE FROM cmdb.ire_reconciliation_audit WHERE ci_id LIKE \'integration_%\'');
    await pool.query('DELETE FROM cmdb.ire_reconciliation_policy WHERE description LIKE \'Integration test %\'');
    await pool.query('DELETE FROM cmdb.ci_attr_val WHERE ci_id > 9000');
    await pool.query('DELETE FROM cmdb.ci WHERE ci_id > 9000');
  });

  describe('Complete Reconciliation Workflow', () => {
    test('should handle complete reconciliation workflow with audit', async () => {
      // 1. Setup - Get valid class ID and create CI
      const classId = await getValidClassId();
      
      // Add attribute definitions for testing
      await pool.query(`
        INSERT INTO cmdb.ci_attr_def (class_id, name, data_type, is_required, is_multi, description)
        VALUES 
          ($1, 'hostname', 'string', false, false, 'Integration test hostname'),
          ($1, 'cpu_cores', 'int', false, false, 'Integration test CPU cores'),
          ($1, 'tags', 'json', false, false, 'Integration test tags'),
          ($1, 'protected_field', 'string', false, false, 'Integration test protected field')
        ON CONFLICT (class_id, name) DO NOTHING
      `, [classId]);

      // Create test CI
      const ci = await CIModel.create({
        class_id: classId.toString(),
        name: 'Integration Test Server',
        status: CIStatus.IN_PRODUCTION,
        attributes: {
          hostname: 'original-server.local',
          cpu_cores: 4,
          tags: ['production', 'web'],
          protected_field: 'critical-value'
        }
      });

      // 2. Setup policies for different strategies
      const policies = [
        {
          class_id: classId,
          attribute_name: 'hostname',
          strategy: 'always' as const,
          description: 'Integration test - always replace hostname'
        },
        {
          class_id: classId,
          attribute_name: 'cpu_cores',
          strategy: 'if_changed' as const,
          description: 'Integration test - update CPU if changed'
        },
        {
          class_id: classId,
          attribute_name: 'tags',
          strategy: 'merge' as const,
          merge_config: {
            array_strategy: 'union' as const,
            deduplicate: true
          },
          description: 'Integration test - merge tags'
        },
        {
          class_id: classId,
          attribute_name: 'protected_field',
          strategy: 'never' as const,
          description: 'Integration test - protect critical field'
        }
      ];

      const createdPolicies = await Promise.all(
        policies.map(policy => policyModel.create(policy))
      );

      expect(createdPolicies).toHaveLength(4);

      // 3. Test reconciliation with mixed strategies
      const reconcileRequest = {
        ci_id: ci.ci_id,
        source: 'monitoring-system',
        new_data: {
          hostname: 'updated-server.local',
          cpu_cores: 8, // Changed
          tags: ['production', 'api', 'monitoring'], // Added api and monitoring
          protected_field: 'attempted-change' // Should be rejected
        },
        dry_run: false
      };

      const result = await reconciliationService.reconcile(reconcileRequest);

      // 4. Verify reconciliation results
      expect(result.success).toBe(true);
      expect(result.decisions).toHaveLength(4);
      expect(result.processing_time_ms).toBeLessThan(50);

      // Verify individual decisions
      const hostnameDecision = result.decisions.find(d => d.attribute_name === 'hostname');
      expect(hostnameDecision?.applied).toBe(true);
      expect(hostnameDecision?.strategy).toBe('always');
      expect(hostnameDecision?.new_value).toBe('updated-server.local');

      const cpuDecision = result.decisions.find(d => d.attribute_name === 'cpu_cores');
      expect(cpuDecision?.applied).toBe(true);
      expect(cpuDecision?.strategy).toBe('if_changed');
      expect(cpuDecision?.new_value).toBe(8);

      const tagsDecision = result.decisions.find(d => d.attribute_name === 'tags');
      expect(tagsDecision?.applied).toBe(true);
      expect(tagsDecision?.strategy).toBe('merge');
      expect(tagsDecision?.new_value).toEqual(['production', 'web', 'api', 'monitoring']);

      const protectedDecision = result.decisions.find(d => d.attribute_name === 'protected_field');
      expect(protectedDecision?.applied).toBe(false);
      expect(protectedDecision?.strategy).toBe('never');
      expect(protectedDecision?.reason).toBe('Protected attribute (never strategy)');

      // Verify conflicts detected
      expect(result.conflicts).toHaveLength(1);
      const conflict = result.conflicts[0];
      expect(conflict.attribute_name).toBe('protected_field');
      expect(conflict.strategy).toBe('never');
      expect(conflict.resolution).toBe('target');

      // Verify changes applied
      expect(Object.keys(result.changes_applied)).toHaveLength(3);
      expect(result.changes_applied.hostname).toBe('updated-server.local');
      expect(result.changes_applied.cpu_cores).toBe(8);
      expect(result.changes_applied.tags).toEqual(['production', 'web', 'api', 'monitoring']);

      // 5. Verify database changes
      const updatedCI = await CIModel.findById(parseInt(ci.ci_id));
      expect(updatedCI).toBeTruthy();

      const hostnameAttr = updatedCI?.attributes?.find(attr => attr.name === 'hostname');
      expect(hostnameAttr?.value).toBe('updated-server.local');

      const cpuAttr = updatedCI?.attributes?.find(attr => attr.name === 'cpu_cores');
      expect(cpuAttr?.value).toBe(8);

      const tagsAttr = updatedCI?.attributes?.find(attr => attr.name === 'tags');
      expect(tagsAttr?.value).toEqual(['production', 'web', 'api', 'monitoring']);

      const protectedAttr = updatedCI?.attributes?.find(attr => attr.name === 'protected_field');
      expect(protectedAttr?.value).toBe('critical-value'); // Unchanged

      // 6. Verify audit was recorded
      const auditHistory = await auditService.getReconciliationAuditHistory({
        ci_id: ci.ci_id,
        limit: 10
      });

      expect(auditHistory.total_count).toBe(1);
      expect(auditHistory.entries).toHaveLength(1);

      const auditEntry = auditHistory.entries[0];
      expect(auditEntry.success).toBe(true);
      expect(auditEntry.source).toBe('monitoring-system');
      expect(auditEntry.decisions).toHaveLength(4);
      expect(auditEntry.conflicts).toHaveLength(1);
      expect(Object.keys(auditEntry.changes_applied)).toHaveLength(3);

      // 7. Verify audit statistics
      const auditStats = await auditService.getReconciliationAuditStats();
      expect(auditStats.total_reconciliations).toBeGreaterThan(0);
      expect(auditStats.successful_reconciliations).toBeGreaterThan(0);
      expect(auditStats.total_conflicts).toBeGreaterThan(0);
      expect(auditStats.strategy_usage.always).toBeGreaterThan(0);
      expect(auditStats.strategy_usage.never).toBeGreaterThan(0);
      expect(auditStats.strategy_usage.merge).toBeGreaterThan(0);
    });

    test('should handle batch reconciliation with mixed results', async () => {
      const classId = await getValidClassId();
      
      // Setup CI and policies
      await pool.query(`
        INSERT INTO cmdb.ci_attr_def (class_id, name, data_type, is_required, is_multi, description)
        VALUES ($1, 'status', 'string', false, false, 'Integration batch test status')
        ON CONFLICT (class_id, name) DO NOTHING
      `, [classId]);

      const ci1 = await CIModel.create({
        class_id: classId.toString(),
        name: 'Batch Test Server 1',
        status: CIStatus.IN_PRODUCTION,
        attributes: { status: 'running' }
      });

      const ci2 = await CIModel.create({
        class_id: classId.toString(),
        name: 'Batch Test Server 2',
        status: CIStatus.IN_PRODUCTION,
        attributes: { status: 'stopped' }
      });

      // Create policy
      await policyModel.create({
        class_id: classId,
        attribute_name: 'status',
        strategy: 'always',
        description: 'Integration batch test - always update status'
      });

      // Test batch reconciliation
      const batchRequests = [
        {
          ci_id: ci1.ci_id,
          source: 'batch-monitoring',
          new_data: { status: 'healthy' },
          dry_run: false
        },
        {
          ci_id: ci2.ci_id,
          source: 'batch-monitoring',
          new_data: { status: 'maintenance' },
          dry_run: false
        },
        {
          ci_id: '999999', // Non-existent CI
          source: 'batch-monitoring',
          new_data: { status: 'error' },
          dry_run: false
        }
      ];

      const batchResult = await reconciliationService.reconcileBatch(
        batchRequests,
        { continue_on_error: true, max_concurrent: 2 }
      );

      // Verify batch results
      expect(batchResult.results).toHaveLength(3);
      expect(batchResult.summary.total).toBe(3);
      expect(batchResult.summary.successful).toBe(2);
      expect(batchResult.summary.failed).toBe(1);
      expect(batchResult.summary.total_changes).toBe(2);

      // Verify individual results
      const result1 = batchResult.results.find(r => r.ci_id === ci1.ci_id);
      expect(result1?.success).toBe(true);
      expect(result1?.changes_applied.status).toBe('healthy');

      const result2 = batchResult.results.find(r => r.ci_id === ci2.ci_id);
      expect(result2?.success).toBe(true);
      expect(result2?.changes_applied.status).toBe('maintenance');

      const result3 = batchResult.results.find(r => r.ci_id === '999999');
      expect(result3?.success).toBe(false);
      expect(result3?.error).toContain('not found');

      // Verify audit recorded for all attempts
      const auditHistory = await auditService.getReconciliationAuditHistory({
        source: 'batch-monitoring',
        limit: 10
      });

      expect(auditHistory.total_count).toBe(3); // Including the failed one
    });

    test('should handle policy validation and error scenarios', async () => {
      // Test policy validation
      const validationResult1 = reconciliationService.validateReconciliationPolicy({
        strategy: 'source_priority',
        source_priorities: { monitoring: 10, discovery: 5 }
      });
      expect(validationResult1.valid).toBe(true);
      expect(validationResult1.errors).toHaveLength(0);

      const validationResult2 = reconciliationService.validateReconciliationPolicy({
        strategy: 'source_priority' // Missing source_priorities
      });
      expect(validationResult2.valid).toBe(false);
      expect(validationResult2.errors.length).toBeGreaterThan(0);

      const validationResult3 = reconciliationService.validateReconciliationPolicy({
        strategy: 'merge',
        merge_config: {
          array_strategy: 'invalid_strategy' as any
        }
      });
      expect(validationResult3.valid).toBe(false);
      expect(validationResult3.errors.length).toBeGreaterThan(0);
    });
  });

  // Helper function
  async function getValidClassId(): Promise<number> {
    const result = await pool.query('SELECT class_id FROM cmdb.ci_class LIMIT 1');
    return result.rows[0]?.class_id || 1;
  }
});