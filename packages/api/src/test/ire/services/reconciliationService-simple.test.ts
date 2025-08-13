/**
 * Tests simplifiés pour ReconciliationService - Sprint 5
 * Version simplifiée pour s'adapter au système de types existant
 */

import { Pool } from 'pg';
import { ReconciliationService } from '../../../ire/services/ReconciliationService';
import { IREReconciliationPolicyModel } from '../../../ire/models/IREReconciliationPolicyModel';
import { ReconciliationStrategy, MergeConfig } from '../../../ire/types/reconciliation';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';
import { DatabaseConnection } from '../../../config/database';

describe('ReconciliationService - Core Functionality', () => {
  let pool: Pool;
  let reconciliationService: ReconciliationService;
  let policyModel: IREReconciliationPolicyModel;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const suite = await createTestSuite('reconciliation_service_simple');
    db = suite.db;
    pool = db.getPool();
    
    reconciliationService = new ReconciliationService(pool);
    policyModel = new IREReconciliationPolicyModel(pool);
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  beforeEach(async () => {
    // Nettoyer les données de test
    await pool.query('DELETE FROM cmdb.ire_reconciliation_policy');
  });

  // Helper function to get a valid class_id
  async function getValidClassId(): Promise<number> {
    const result = await pool.query('SELECT class_id FROM cmdb.ci_class LIMIT 1');
    return result.rows[0]?.class_id || 1;
  }

  describe('Service Initialization', () => {
    test('should initialize ReconciliationService correctly', () => {
      expect(reconciliationService).toBeDefined();
      expect(reconciliationService).toBeInstanceOf(ReconciliationService);
    });

    test('should have access to policy model', async () => {
      const stats = await reconciliationService.getReconciliationStats();
      expect(stats).toBeDefined();
      expect(stats).toHaveProperty('policies_by_strategy');
      expect(stats).toHaveProperty('total_policies');
    });
  });

  describe('Policy Management', () => {
    test('should load policies for CI class', async () => {
      const classId = await getValidClassId();
      
      // Create test policy
      await policyModel.create({
        class_id: classId,
        attribute_name: 'test_attribute',
        strategy: 'always',
        description: 'Test policy'
      });

      // Test loading policies
      const policies = await policyModel.findByClassId(classId);
      expect(policies).toHaveLength(1);
      expect(policies[0].attribute_name).toBe('test_attribute');
      expect(policies[0].strategy).toBe('always');
    });

    test('should handle different reconciliation strategies', async () => {
      const classId = await getValidClassId();
      const strategies: ReconciliationStrategy[] = ['always', 'never', 'if_null', 'if_changed', 'merge', 'latest', 'source_priority'];

      // Create policies for each strategy
      for (let i = 0; i < strategies.length; i++) {
        await policyModel.create({
          class_id: classId,
          attribute_name: `attr_${i}`,
          strategy: strategies[i],
          description: `Policy for ${strategies[i]} strategy`
        });
      }

      const policies = await policyModel.findByClassId(classId);
      expect(policies).toHaveLength(strategies.length);

      // Verify all strategies are represented
      const foundStrategies = policies.map(p => p.strategy).sort();
      expect(foundStrategies).toEqual(strategies.sort());
    });
  });

  describe('Merge Configuration', () => {
    test('should handle merge config for array strategies', async () => {
      const classId = await getValidClassId();
      const mergeConfig: MergeConfig = {
        array_strategy: 'union',
        deduplicate: true,
        max_items: 10
      };

      const policy = await policyModel.create({
        class_id: classId,
        attribute_name: 'tags',
        strategy: 'merge',
        merge_config: mergeConfig,
        description: 'Array merge policy'
      });

      expect(policy.merge_config).toEqual(mergeConfig);
      
      // Verify after retrieval
      const retrieved = await policyModel.findById(policy.policy_id);
      expect(retrieved!.merge_config).toEqual(mergeConfig);
    });

    test('should handle merge config for object strategies', async () => {
      const classId = await getValidClassId();
      const mergeConfig: MergeConfig = {
        object_strategy: 'merge_recursive',
        conflict_resolution: 'source'
      };

      const policy = await policyModel.create({
        class_id: classId,
        attribute_name: 'config',
        strategy: 'merge',
        merge_config: mergeConfig,
        description: 'Object merge policy'
      });

      expect(policy.merge_config).toEqual(mergeConfig);
    });
  });

  describe('Source Priority Configuration', () => {
    test('should handle source priorities correctly', async () => {
      const classId = await getValidClassId();
      const sourcePriorities = {
        'monitoring': 100,
        'discovery': 50,
        'manual': 25
      };

      const policy = await policyModel.create({
        class_id: classId,
        attribute_name: 'status',
        strategy: 'source_priority',
        source_priorities: sourcePriorities,
        description: 'Source priority policy'
      });

      expect(policy.source_priorities).toEqual(sourcePriorities);

      // Test retrieval
      const retrieved = await policyModel.findById(policy.policy_id);
      expect(retrieved!.source_priorities).toEqual(sourcePriorities);
    });
  });

  describe('Error Handling', () => {
    test('should handle missing CI gracefully', async () => {
      const result = await reconciliationService.reconcile({
        ci_id: '99999',
        new_data: { name: 'Test' },
        source: 'test-source'
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('CI with ID 99999 not found');
    });

    test('should handle dry-run mode correctly', async () => {
      const result = await reconciliationService.reconcile({
        ci_id: '99999', 
        new_data: { name: 'Test' },
        source: 'test-source',
        dry_run: true
      });

      expect(result.success).toBe(false); // Still fails because CI doesn't exist
      expect(result.error).toContain('CI with ID 99999 not found');
    });

    test('should measure processing time', async () => {
      const result = await reconciliationService.reconcile({
        ci_id: '99999',
        new_data: { name: 'Test' },
        source: 'test-source'
      });

      expect(result.processing_time_ms).toBeDefined();
      expect(result.processing_time_ms).toBeGreaterThan(0);
    });
  });

  describe('Deep Equals Utility', () => {
    test('should detect identical values', () => {
      // Access private method for testing via service instance
      const service = reconciliationService as any;
      
      expect(service.deepEquals('test', 'test')).toBe(true);
      expect(service.deepEquals(123, 123)).toBe(true);
      expect(service.deepEquals(null, null)).toBe(true);
      expect(service.deepEquals(undefined, undefined)).toBe(true);
    });

    test('should detect different values', () => {
      const service = reconciliationService as any;
      
      expect(service.deepEquals('test', 'different')).toBe(false);
      expect(service.deepEquals(123, 456)).toBe(false);
      expect(service.deepEquals(null, undefined)).toBe(false);
      expect(service.deepEquals('test', null)).toBe(false);
    });

    test('should handle complex objects', () => {
      const service = reconciliationService as any;
      
      const obj1 = { name: 'test', value: 123, nested: { key: 'value' } };
      const obj2 = { name: 'test', value: 123, nested: { key: 'value' } };
      const obj3 = { name: 'test', value: 123, nested: { key: 'different' } };

      expect(service.deepEquals(obj1, obj2)).toBe(true);
      expect(service.deepEquals(obj1, obj3)).toBe(false);
    });

    test('should handle arrays', () => {
      const service = reconciliationService as any;
      
      expect(service.deepEquals([1, 2, 3], [1, 2, 3])).toBe(true);
      expect(service.deepEquals([1, 2, 3], [1, 2, 4])).toBe(false);
      expect(service.deepEquals([1, 2, 3], [1, 2])).toBe(false);
    });

    test('should handle dates', () => {
      const service = reconciliationService as any;
      
      const date1 = new Date('2023-01-01');
      const date2 = new Date('2023-01-01');
      const date3 = new Date('2023-01-02');

      expect(service.deepEquals(date1, date2)).toBe(true);
      expect(service.deepEquals(date1, date3)).toBe(false);
    });
  });

  describe('Performance', () => {
    test('should complete reconciliation operations quickly', async () => {
      const startTime = Date.now();
      
      // Test with invalid CI to measure just the service overhead
      await reconciliationService.reconcile({
        ci_id: 'perf-test-ci',
        new_data: { name: 'Performance Test' },
        source: 'performance-test'
      });
      
      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(100); // Should be very fast for error cases
    });

    test('should handle multiple policy lookups efficiently', async () => {
      const classId = await getValidClassId();
      // Create multiple policies
      for (let i = 0; i < 10; i++) {
        await policyModel.create({
          class_id: classId,
          attribute_name: `perf_attr_${i}`,
          strategy: 'always',
          description: `Performance test policy ${i}`
        });
      }

      const startTime = Date.now();
      const policies = await policyModel.findByClassId(classId);
      const duration = Date.now() - startTime;

      expect(policies).toHaveLength(10);
      expect(duration).toBeLessThan(50); // Database query should be fast
    });
  });

  describe('Statistics and Monitoring', () => {
    test('should provide reconciliation statistics', async () => {
      // Clean up first
      await pool.query('DELETE FROM cmdb.ire_reconciliation_policy');
      
      const classId = await getValidClassId();

      // Create test policies with different strategies
      await policyModel.create({
        class_id: classId,
        attribute_name: 'stat_test_1',
        strategy: 'always'
      });

      await policyModel.create({
        class_id: classId,
        attribute_name: 'stat_test_2',
        strategy: 'never'
      });

      await policyModel.create({
        class_id: classId,
        attribute_name: 'stat_test_3',
        strategy: 'always'
      });

      const stats = await reconciliationService.getReconciliationStats();
      
      expect(stats.policies_by_strategy.always).toBe(2);
      expect(stats.policies_by_strategy.never).toBe(1);
      expect(stats.total_policies).toBe(3);
    });
  });
});