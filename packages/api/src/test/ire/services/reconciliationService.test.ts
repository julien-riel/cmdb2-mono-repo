/**
 * Tests pour ReconciliationService - Sprint 5
 */

import { Pool } from 'pg';
import { ReconciliationService } from '../../../ire/services/ReconciliationService';
import { IREReconciliationPolicyModel } from '../../../ire/models/IREReconciliationPolicyModel';
import { CIModel } from '../../../models/CIModel';
import { ReconciliationStrategy, MergeConfig } from '../../../ire/types/reconciliation';
import { CIStatus } from '../../../types/ci';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';
import { DatabaseConnection } from '../../../config/database';

describe('ReconciliationService', () => {
  let pool: Pool;
  let reconciliationService: ReconciliationService;
  let policyModel: IREReconciliationPolicyModel;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const suite = await createTestSuite('reconciliation_service');
    db = suite.db;
    pool = db.getPool();
    
    reconciliationService = new ReconciliationService(pool);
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
    // Get valid class ID first
    const classId = await getValidClassId();
    
    // Nettoyer les données de test  
    await pool.query('DELETE FROM cmdb.ire_reconciliation_policy');
    await pool.query('DELETE FROM cmdb.ci_attr_val WHERE ci_id > 1000');
    await pool.query('DELETE FROM cmdb.ci WHERE ci_id > 1000');
    await pool.query('DELETE FROM cmdb.ci_attr_def WHERE class_id = $1 AND description LIKE \'Test %\'', [classId]);
    
    // Ajouter les définitions d'attributs nécessaires pour les tests
    await pool.query(`
      INSERT INTO cmdb.ci_attr_def (class_id, name, data_type, is_required, is_multi, description)
      VALUES 
        ($1, 'name', 'string', false, false, 'Test name attribute'),
        ($1, 'description', 'string', false, false, 'Test description attribute'),
        ($1, 'cpu_cores', 'int', false, false, 'Test CPU cores attribute'),
        ($1, 'memory', 'int', false, false, 'Test memory attribute'),
        ($1, 'tags', 'json', false, false, 'Test tags attribute'),
        ($1, 'config', 'json', false, false, 'Test config attribute'),
        ($1, 'protected_field', 'string', false, false, 'Test protected field'),
        ($1, 'protected', 'string', false, false, 'Test protected attribute'),
        ($1, 'status', 'string', false, false, 'Test status attribute')
      ON CONFLICT (class_id, name) DO NOTHING
    `, [classId]);
  });

  describe('Strategy: always', () => {
    test('should always replace values', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Original Server', cpu_cores: 4 });
      await createTestPolicy(classId, 'name', 'always');
      await createTestPolicy(classId, 'cpu_cores', 'always');

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'Updated Server', cpu_cores: 8 },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      expect(result.success).toBe(true);
      expect(result.decisions).toHaveLength(2);
      
      const nameDecision = result.decisions.find(d => d.attribute_name === 'name');
      expect(nameDecision?.applied).toBe(true);
      expect(nameDecision?.reason).toBe('Always replace strategy applied');
      
      const coresDecision = result.decisions.find(d => d.attribute_name === 'cpu_cores');
      expect(coresDecision?.applied).toBe(true);
      expect(coresDecision?.new_value).toBe(8);
    });
  });

  describe('Strategy: if_null', () => {
    test('should replace only null/empty values', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Server', description: null });
      await createTestPolicy(classId, 'name', 'if_null');
      await createTestPolicy(classId, 'description', 'if_null');

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'New Name', description: 'New Description' },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      expect(result.success).toBe(true);
      
      const nameDecision = result.decisions.find(d => d.attribute_name === 'name');
      expect(nameDecision?.applied).toBe(false); // name is not null
      expect(nameDecision?.reason).toBe('Current value is not null/empty');
      
      const descDecision = result.decisions.find(d => d.attribute_name === 'description');
      expect(descDecision?.applied).toBe(true); // description is null
      expect(descDecision?.reason).toBe('Replaced null/empty value');
    });
  });

  describe('Strategy: if_changed', () => {
    test('should replace only when values differ', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Server', cpu_cores: 4 });
      await createTestPolicy(classId, 'name', 'if_changed');
      await createTestPolicy(classId, 'cpu_cores', 'if_changed');

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'Server', cpu_cores: 8 }, // name same, cpu_cores different
        source: 'test-source',
        dry_run: true
      });

      // Verify
      const nameDecision = result.decisions.find(d => d.attribute_name === 'name');
      expect(nameDecision?.applied).toBe(false); // same value
      expect(nameDecision?.reason).toBe('Value unchanged');
      
      const coresDecision = result.decisions.find(d => d.attribute_name === 'cpu_cores');
      expect(coresDecision?.applied).toBe(true); // different value
      expect(coresDecision?.reason).toBe('Value has changed');
    });
  });

  describe('Strategy: never', () => {
    test('should never replace protected attributes', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Server', protected_field: 'original' });
      await createTestPolicy(classId, 'protected_field', 'never');

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { protected_field: 'attempted_change' },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      const decision = result.decisions.find(d => d.attribute_name === 'protected_field');
      expect(decision?.applied).toBe(false);
      expect(decision?.reason).toBe('Protected attribute (never strategy)');
    });
  });

  describe('Strategy: merge - Arrays', () => {
    test('should merge arrays with union strategy', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { tags: ['tag1', 'tag2'] });
      const mergeConfig: MergeConfig = {
        array_strategy: 'union',
        deduplicate: true
      };
      await createTestPolicy(classId, 'tags', 'merge', undefined, mergeConfig);

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { tags: ['tag2', 'tag3'] },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      const decision = result.decisions.find(d => d.attribute_name === 'tags');
      expect(decision?.applied).toBe(true);
      expect(decision?.new_value).toEqual(['tag1', 'tag2', 'tag3']); // Union with dedup
    });

    test('should merge arrays with intersection strategy', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { tags: ['tag1', 'tag2', 'tag3'] });
      const mergeConfig: MergeConfig = {
        array_strategy: 'intersection'
      };
      await createTestPolicy(classId, 'tags', 'merge', undefined, mergeConfig);

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { tags: ['tag2', 'tag3', 'tag4'] },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      const decision = result.decisions.find(d => d.attribute_name === 'tags');
      expect(decision?.applied).toBe(true);
      expect(decision?.new_value).toEqual(['tag2', 'tag3']); // Intersection
    });

    test('should limit array size when max_items is specified', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { tags: ['tag1', 'tag2'] });
      const mergeConfig: MergeConfig = {
        array_strategy: 'union',
        max_items: 3
      };
      await createTestPolicy(classId, 'tags', 'merge', undefined, mergeConfig);

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { tags: ['tag3', 'tag4', 'tag5'] },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      const decision = result.decisions.find(d => d.attribute_name === 'tags');
      expect(decision?.applied).toBe(true);
      expect(decision?.new_value).toHaveLength(3); // Limited to 3 items
    });
  });

  describe('Strategy: merge - Objects', () => {
    test('should merge objects recursively', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { 
        config: { cpu: 4, memory: 8, disk: { type: 'ssd', size: 100 } }
      });
      const mergeConfig: MergeConfig = {
        object_strategy: 'merge_recursive'
      };
      await createTestPolicy(classId, 'config', 'merge', undefined, mergeConfig);

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { 
          config: { cpu: 8, network: 'gigabit', disk: { size: 200 } }
        },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      const decision = result.decisions.find(d => d.attribute_name === 'config');
      expect(decision?.applied).toBe(true);
      const merged = decision?.new_value;
      expect(merged).toEqual({
        cpu: 8, // updated
        memory: 8, // kept
        network: 'gigabit', // added
        disk: { type: 'ssd', size: 200 } // merged - preserves existing props
      });
    });
  });

  describe('Strategy: source_priority', () => {
    test('should apply changes based on source priorities', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Server' });
      await createTestPolicy(classId, 'name', 'source_priority', {
        'high-priority': 100,
        'low-priority': 10
      });

      // Test avec source haute priorité
      const resultHigh = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'High Priority Name' },
        source: 'high-priority',
        dry_run: true
      });

      // Test avec source basse priorité
      const resultLow = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'Low Priority Name' },
        source: 'low-priority',
        dry_run: true
      });

      // Verify
      const highDecision = resultHigh.decisions.find(d => d.attribute_name === 'name');
      expect(highDecision?.applied).toBe(true);
      expect(highDecision?.metadata?.source_priority).toBe(100);

      const lowDecision = resultLow.decisions.find(d => d.attribute_name === 'name');
      expect(lowDecision?.applied).toBe(true);
      expect(lowDecision?.metadata?.source_priority).toBe(10);
    });
  });

  describe('Strategy: latest', () => {
    test('should apply latest values', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Old Name' });
      await createTestPolicy(classId, 'name', 'latest');

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'Latest Name' },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      const decision = result.decisions.find(d => d.attribute_name === 'name');
      expect(decision?.applied).toBe(true);
      expect(decision?.reason).toBe('Latest value applied');
    });
  });

  describe('Conflict Detection', () => {
    test('should detect conflicts when strategies prevent changes', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Server', protected: 'value' });
      await createTestPolicy(classId, 'protected', 'never');

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { protected: 'new_value' },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      expect(result.conflicts).toHaveLength(1);
      const conflict = result.conflicts[0];
      expect(conflict.attribute_name).toBe('protected');
      expect(conflict.current_value).toBe('value');
      expect(conflict.new_value).toBe('new_value');
      expect(conflict.strategy).toBe('never');
    });
  });

  describe('Performance and Edge Cases', () => {
    test('should handle missing CI', async () => {
      const result = await reconciliationService.reconcile({
        ci_id: '999999',
        new_data: { name: 'Test' },
        source: 'test-source'
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('CI with ID 999999 not found');
    });

    test('should handle missing policies gracefully', async () => {
      // Setup CI without policies
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Server' });

      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'Updated' },
        source: 'test-source',
        dry_run: true
      });

      expect(result.success).toBe(true);
      // Should default to source_priority strategy
      const decision = result.decisions.find(d => d.attribute_name === 'name');
      expect(decision?.strategy).toBe('source_priority');
    });

    test('should complete reconciliation within performance limits', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { 
        name: 'Server',
        cpu_cores: 4,
        memory: 8,
        tags: ['tag1', 'tag2']
      });
      
      await createTestPolicy(classId, 'name', 'always');
      await createTestPolicy(classId, 'cpu_cores', 'if_changed');
      await createTestPolicy(classId, 'memory', 'if_null');
      await createTestPolicy(classId, 'tags', 'merge', undefined, { array_strategy: 'union', deduplicate: true });

      const startTime = Date.now();
      
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: {
          name: 'Updated Server',
          cpu_cores: 8,
          memory: 16,
          tags: ['tag3', 'tag4']
        },
        source: 'test-source',
        dry_run: true
      });

      const duration = Date.now() - startTime;

      expect(result.success).toBe(true);
      expect(duration).toBeLessThan(100); // Should be very fast
      expect(result.processing_time_ms).toBeLessThan(100);
    });
  });

  describe('Integration with Database', () => {
    test('should apply changes to database when not in dry-run mode', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Original' });
      await createTestPolicy(classId, 'name', 'always');

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'Updated' },
        source: 'test-source',
        dry_run: false // Real update
      });

      // Verify
      expect(result.success).toBe(true);
      expect(result.changes_applied).toEqual({ name: 'Updated' });

      // Verify in database
      const updatedCI = await CIModel.findById(parseInt(ci.ci_id));
      const nameAttr = updatedCI?.attributes?.find(attr => attr.name === 'name');
      expect(nameAttr?.value).toBe('Updated');
    });

    test('should not apply changes in dry-run mode', async () => {
      // Setup
      const classId = await getValidClassId();
      const ci = await createTestCI(classId, { name: 'Original' });
      await createTestPolicy(classId, 'name', 'always');

      // Test
      const result = await reconciliationService.reconcile({
        ci_id: ci.ci_id,
        new_data: { name: 'Updated' },
        source: 'test-source',
        dry_run: true
      });

      // Verify
      expect(result.success).toBe(true);
      
      // Verify in database (should be unchanged)
      const unchangedCI = await CIModel.findById(parseInt(ci.ci_id));
      const nameAttr = unchangedCI?.attributes?.find(attr => attr.name === 'name');
      expect(nameAttr?.value).toBe('Original');
    });
  });

  // Helper functions
  async function createTestCI(classId: number, attributes: Record<string, any>) {
    const ci = await CIModel.create({
      class_id: classId.toString(),
      name: attributes.name || 'Test CI',
      status: CIStatus.IN_PRODUCTION,
      attributes: attributes
    });

    return ci;
  }

  async function createTestPolicy(
    classId: number, 
    attributeName: string, 
    strategy: ReconciliationStrategy,
    sourcePriorities?: Record<string, number>,
    mergeConfig?: MergeConfig
  ) {
    return await policyModel.create({
      class_id: classId,
      attribute_name: attributeName,
      strategy,
      source_priorities: sourcePriorities,
      merge_config: mergeConfig,
      description: `Test policy for ${attributeName}`
    });
  }
});