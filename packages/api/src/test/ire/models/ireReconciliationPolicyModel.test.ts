/**
 * Tests pour IREReconciliationPolicyModel - Sprint 5
 */

import { Pool } from 'pg';
import { IREReconciliationPolicyModel } from '../../../ire/models/IREReconciliationPolicyModel';
import { ReconciliationStrategy } from '../../../ire/types/reconciliation';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';
import { DatabaseConnection } from '../../../config/database';

describe('IREReconciliationPolicyModel', () => {
  let pool: Pool;
  let policyModel: IREReconciliationPolicyModel;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const suite = await createTestSuite('ire_reconciliation_policy');
    db = suite.db;
    pool = db.getPool();
    policyModel = new IREReconciliationPolicyModel(pool);
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  // Helper function to get a valid class_id
  async function getValidClassId(): Promise<number> {
    const result = await pool.query('SELECT class_id FROM cmdb.ci_class LIMIT 1');
    return result.rows[0]?.class_id || 1;
  }

  beforeEach(async () => {
    // Nettoyer les politiques de test
    await pool.query('DELETE FROM cmdb.ire_reconciliation_policy WHERE description LIKE \'Test %\'');
  });

  describe('create', () => {
    test('should create a new reconciliation policy', async () => {
      const classId = await getValidClassId();
      const request = {
        class_id: classId,
        attribute_name: 'hostname',
        strategy: 'always' as ReconciliationStrategy,
        source_priorities: { 'dns': 10, 'dhcp': 5 },
        merge_config: { array_strategy: 'union' as const },
        description: 'Test policy for hostname'
      };

      const policy = await policyModel.create(request);

      expect(policy.policy_id).toBeDefined();
      expect(policy.class_id).toBe(classId);
      expect(policy.attribute_name).toBe('hostname');
      expect(policy.strategy).toBe('always');
      expect(policy.source_priorities).toEqual({ 'dns': 10, 'dhcp': 5 });
      expect(policy.merge_config).toEqual({ array_strategy: 'union' });
      expect(policy.description).toBe('Test policy for hostname');
      expect(policy.created_at).toBeDefined();
      expect(policy.updated_at).toBeDefined();
    });

    test('should create policy with minimal data', async () => {
      const request = {
        class_id: 1002,
        attribute_name: 'name',
        strategy: 'if_null' as ReconciliationStrategy
      };

      const policy = await policyModel.create(request);

      expect(policy.policy_id).toBeDefined();
      expect(policy.class_id).toBe(1002);
      expect(policy.attribute_name).toBe('name');
      expect(policy.strategy).toBe('if_null');
      expect(policy.source_priorities).toEqual({});
      expect(policy.merge_config).toEqual({});
      expect(policy.description).toBeNull();
    });
  });

  describe('findById', () => {
    test('should find policy by ID', async () => {
      // Create test policy
      const created = await policyModel.create({
        class_id: 1003,
        attribute_name: 'cpu_cores',
        strategy: 'merge'
      });

      const found = await policyModel.findById(created.policy_id);

      expect(found).toBeDefined();
      expect(found!.policy_id).toBe(created.policy_id);
      expect(found!.class_id).toBe(1003);
      expect(found!.attribute_name).toBe('cpu_cores');
    });

    test('should return null for non-existent policy', async () => {
      const found = await policyModel.findById(999999);
      expect(found).toBeNull();
    });
  });

  describe('findByClassId', () => {
    test('should find all policies for a class', async () => {
      // Create multiple policies for same class
      await policyModel.create({
        class_id: 1004,
        attribute_name: 'hostname',
        strategy: 'always'
      });

      await policyModel.create({
        class_id: 1004,
        attribute_name: 'ip_address',
        strategy: 'if_null'
      });

      await policyModel.create({
        class_id: 1005, // Different class
        attribute_name: 'name',
        strategy: 'never'
      });

      const policies = await policyModel.findByClassId(1004);

      expect(policies).toHaveLength(2);
      expect(policies.every(p => p.class_id === 1004)).toBe(true);
      expect(policies.map(p => p.attribute_name).sort()).toEqual(['hostname', 'ip_address']);
    });

    test('should return empty array for class with no policies', async () => {
      const policies = await policyModel.findByClassId(999999);
      expect(policies).toEqual([]);
    });
  });

  describe('findByClassAndAttribute', () => {
    test('should find specific policy by class and attribute', async () => {
      await policyModel.create({
        class_id: 1006,
        attribute_name: 'memory',
        strategy: 'source_priority',
        description: 'Memory reconciliation policy'
      });

      const found = await policyModel.findByClassAndAttribute(1006, 'memory');

      expect(found).toBeDefined();
      expect(found!.class_id).toBe(1006);
      expect(found!.attribute_name).toBe('memory');
      expect(found!.strategy).toBe('source_priority');
    });

    test('should return null for non-existent combination', async () => {
      const found = await policyModel.findByClassAndAttribute(999, 'nonexistent');
      expect(found).toBeNull();
    });
  });

  describe('update', () => {
    test('should update policy successfully', async () => {
      // Create policy
      const created = await policyModel.create({
        class_id: 1007,
        attribute_name: 'disk_size',
        strategy: 'always',
        description: 'Original description'
      });

      // Update policy
      const updated = await policyModel.update(created.policy_id, {
        strategy: 'if_changed',
        source_priorities: { 'monitoring': 20 },
        description: 'Updated description'
      });

      expect(updated).toBeDefined();
      expect(updated!.strategy).toBe('if_changed');
      expect(updated!.source_priorities).toEqual({ 'monitoring': 20 });
      expect(updated!.description).toBe('Updated description');
      expect(updated!.updated_at.getTime()).toBeGreaterThan(created.updated_at.getTime());
    });

    test('should update only specified fields', async () => {
      // Create policy
      const created = await policyModel.create({
        class_id: 1008,
        attribute_name: 'status',
        strategy: 'never',
        description: 'Original'
      });

      // Update only strategy
      const updated = await policyModel.update(created.policy_id, {
        strategy: 'latest'
      });

      expect(updated!.strategy).toBe('latest');
      expect(updated!.description).toBe('Original'); // Unchanged
    });

    test('should return null for non-existent policy', async () => {
      const updated = await policyModel.update(999999, { strategy: 'always' });
      expect(updated).toBeNull();
    });
  });

  describe('delete', () => {
    test('should delete policy successfully', async () => {
      // Create policy
      const created = await policyModel.create({
        class_id: 1009,
        attribute_name: 'location',
        strategy: 'always'
      });

      // Delete policy
      const deleted = await policyModel.delete(created.policy_id);
      expect(deleted).toBe(true);

      // Verify deletion
      const found = await policyModel.findById(created.policy_id);
      expect(found).toBeNull();
    });

    test('should return false for non-existent policy', async () => {
      const deleted = await policyModel.delete(999999);
      expect(deleted).toBe(false);
    });
  });

  describe('findAll', () => {
    test('should return all policies ordered by class and attribute', async () => {
      // Create multiple policies
      await policyModel.create({
        class_id: 1010,
        attribute_name: 'z_attr',
        strategy: 'always'
      });

      await policyModel.create({
        class_id: 1010,
        attribute_name: 'a_attr',
        strategy: 'never'
      });

      await policyModel.create({
        class_id: 1011,
        attribute_name: 'b_attr',
        strategy: 'merge'
      });

      const allPolicies = await policyModel.findAll();
      
      expect(allPolicies.length).toBeGreaterThanOrEqual(3);
      
      // Find our test policies
      const testPolicies = allPolicies.filter(p => p.class_id >= 1010);
      expect(testPolicies).toHaveLength(3);
      
      // Check ordering: first by class_id, then by attribute_name
      expect(testPolicies[0].class_id).toBe(1010);
      expect(testPolicies[0].attribute_name).toBe('a_attr');
      expect(testPolicies[1].class_id).toBe(1010);
      expect(testPolicies[1].attribute_name).toBe('z_attr');
      expect(testPolicies[2].class_id).toBe(1011);
    });
  });

  describe('deleteByClassId', () => {
    test('should delete all policies for a class', async () => {
      // Create multiple policies for same class
      await policyModel.create({
        class_id: 1012,
        attribute_name: 'attr1',
        strategy: 'always'
      });

      await policyModel.create({
        class_id: 1012,
        attribute_name: 'attr2',
        strategy: 'never'
      });

      await policyModel.create({
        class_id: 1013, // Different class
        attribute_name: 'attr3',
        strategy: 'merge'
      });

      // Delete policies for class 1012
      const deletedCount = await policyModel.deleteByClassId(1012);
      expect(deletedCount).toBe(2);

      // Verify deletion
      const remainingPolicies = await policyModel.findByClassId(1012);
      expect(remainingPolicies).toHaveLength(0);

      // Verify other class is unaffected
      const otherClassPolicies = await policyModel.findByClassId(1013);
      expect(otherClassPolicies).toHaveLength(1);
    });
  });

  describe('exists', () => {
    test('should return true for existing policy', async () => {
      await policyModel.create({
        class_id: 1014,
        attribute_name: 'test_attr',
        strategy: 'always'
      });

      const exists = await policyModel.exists(1014, 'test_attr');
      expect(exists).toBe(true);
    });

    test('should return false for non-existing policy', async () => {
      const exists = await policyModel.exists(999, 'nonexistent');
      expect(exists).toBe(false);
    });
  });

  describe('countByStrategy', () => {
    test('should count policies by strategy', async () => {
      // Clean up and create known policies
      await pool.query('DELETE FROM cmdb.ire_reconciliation_policy');

      await policyModel.create({
        class_id: 1015,
        attribute_name: 'attr1',
        strategy: 'always'
      });

      await policyModel.create({
        class_id: 1015,
        attribute_name: 'attr2',
        strategy: 'always'
      });

      await policyModel.create({
        class_id: 1015,
        attribute_name: 'attr3',
        strategy: 'never'
      });

      const counts = await policyModel.countByStrategy();

      expect(counts['always']).toBe(2);
      expect(counts['never']).toBe(1);
    });
  });

  describe('JSON field handling', () => {
    test('should handle source_priorities JSON correctly', async () => {
      const sourcePriorities = {
        'source_a': 100,
        'source_b': 50,
        'source_c': 25
      };

      const policy = await policyModel.create({
        class_id: 1016,
        attribute_name: 'json_test',
        strategy: 'source_priority',
        source_priorities: sourcePriorities
      });

      expect(policy.source_priorities).toEqual(sourcePriorities);

      // Verify after retrieval
      const retrieved = await policyModel.findById(policy.policy_id);
      expect(retrieved!.source_priorities).toEqual(sourcePriorities);
    });

    test('should handle merge_config JSON correctly', async () => {
      const mergeConfig = {
        array_strategy: 'union' as const,
        deduplicate: true,
        max_items: 10,
        object_strategy: 'merge_recursive' as const,
        conflict_resolution: 'source' as const
      };

      const policy = await policyModel.create({
        class_id: 1017,
        attribute_name: 'merge_test',
        strategy: 'merge',
        merge_config: mergeConfig
      });

      expect(policy.merge_config).toEqual(mergeConfig);

      // Verify after retrieval
      const retrieved = await policyModel.findById(policy.policy_id);
      expect(retrieved!.merge_config).toEqual(mergeConfig);
    });
  });

  describe('Database constraints', () => {
    test('should enforce unique constraint on class_id + attribute_name', async () => {
      // Create first policy
      await policyModel.create({
        class_id: 1018,
        attribute_name: 'unique_test',
        strategy: 'always'
      });

      // Try to create duplicate
      await expect(
        policyModel.create({
          class_id: 1018,
          attribute_name: 'unique_test',
          strategy: 'never'
        })
      ).rejects.toThrow();
    });
  });
});