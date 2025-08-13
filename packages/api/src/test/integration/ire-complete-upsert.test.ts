/**
 * Tests d'intégration end-to-end pour l'upsert complet IRE
 * Sprint 6: Identification + Réconciliation + Historisation
 */

import { Pool } from 'pg';
import { IREService } from '../../ire/services/IREService';
import { ConfigurationService } from '../../ire/services/ConfigurationService';
import { testDb } from '../setup';
import { IREUpsertRequest, IRECompleteResult } from '../../ire/types/upsert';

describe('IRE Complete Upsert End-to-End Tests', () => {
  let pool: Pool;
  let ireService: IREService;
  let configService: ConfigurationService;

  beforeAll(async () => {
    pool = testDb;
    ireService = new IREService(pool);
    configService = new ConfigurationService(pool);

    // Charger la configuration par défaut
    await configService.loadFromFile('./config/ire/default-rules.yaml');
  });

  afterAll(async () => {
    // Nettoyer les données de test
    await testDb.query('DELETE FROM cmdb.ire_event WHERE 1=1');
    await testDb.query('DELETE FROM cmdb.ci_identifier WHERE 1=1');
    await testDb.query('DELETE FROM cmdb.ci_history WHERE operation_id LIKE \'test_%\'');
    await testDb.query('DELETE FROM cmdb.ci_attr_val WHERE ci_id IN (SELECT ci_id FROM cmdb.ci WHERE name LIKE \'Test CI%\')');
    await testDb.query('DELETE FROM cmdb.ci WHERE name LIKE \'Test CI%\'');
  });

  describe('Nouveau CI avec identification et réconciliation', () => {
    test('Doit créer un nouveau CI avec identifiant et historiser', async () => {
      const request: IREUpsertRequest = {
        class_id: 1, // Server class
        name: 'Test CI Server 001',
        source: 'test-integration',
        source_priority: 10,
        user: 'test-user',
        request_id: 'test_e2e_001',
        attributes: {
          serial_number: 'SN123456789',
          hostname: 'server001.example.com',
          ip_address: '192.168.1.100',
          cpu_count: 8,
          memory_gb: 32
        }
      };

      const result: IRECompleteResult = await ireService.completeUpsert(request);

      // Vérifications du résultat
      expect(result.success).toBe(true);
      expect(result.is_new_ci).toBe(true);
      expect(result.ci_id).toBeGreaterThan(0);
      expect(result.diffs_applied.length).toBeGreaterThan(0);
      expect(result.identifiers.length).toBeGreaterThan(0);

      // Vérifications des diffs
      const nameDiff = result.diffs_applied.find(d => d.attribute_name === 'name');
      expect(nameDiff).toBeDefined();
      expect(nameDiff?.operation).toBe('create');
      expect(nameDiff?.new_value).toBe('Test CI Server 001');
      expect(nameDiff?.source).toBe('test-integration');

      // Vérifications des identifiants
      const serialIdentifier = result.identifiers.find(i => i.identifier_value.includes('SN123456789'));
      expect(serialIdentifier).toBeDefined();
      expect(serialIdentifier?.is_new).toBe(true);

      // Vérifications de l'historique
      const historyQuery = await pool.query(`
        SELECT * FROM cmdb.ci_history 
        WHERE entity_id = $1 AND operation = 'CREATE' AND request_id = $2
      `, [result.ci_id, request.request_id]);
      expect(historyQuery.rows.length).toBe(1);

      const historyRecord = historyQuery.rows[0];
      expect(historyRecord.user_name).toBe('test-user');
      expect(historyRecord.source).toBe('test-integration');
      expect(historyRecord.metadata.ire_operation).toBe(true);
    });
  });

  describe('CI existant avec réconciliation', () => {
    let existingCIId: number;

    beforeAll(async () => {
      // Créer un CI initial
      const initialRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Test CI Server 002',
        source: 'initial-source',
        user: 'test-user',
        request_id: 'test_setup_002',
        attributes: {
          serial_number: 'SN987654321',
          hostname: 'server002.example.com',
          ip_address: '192.168.1.101',
          cpu_count: 4,
          memory_gb: 16
        }
      };

      const initialResult = await ireService.completeUpsert(initialRequest);
      existingCIId = initialResult.ci_id;
    });

    test('Doit réconcilier les données avec des priorités de source', async () => {
      const updateRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Test CI Server 002 Updated',
        source: 'high-priority-source',
        source_priority: 20, // Plus élevé que initial-source
        user: 'test-user-update',
        request_id: 'test_e2e_update_002',
        attributes: {
          serial_number: 'SN987654321', // Identique pour l'identification
          hostname: 'server002-updated.example.com',
          ip_address: '192.168.1.102', // Mise à jour
          cpu_count: 8, // Mise à jour
          memory_gb: 16, // Inchangé
          os_version: 'Ubuntu 20.04' // Nouveau attribut
        }
      };

      const result: IRECompleteResult = await ireService.completeUpsert(updateRequest);

      // Vérifications du résultat
      expect(result.success).toBe(true);
      expect(result.is_new_ci).toBe(false);
      expect(result.ci_id).toBe(existingCIId);
      expect(result.diffs_applied.length).toBeGreaterThan(0);
      expect(result.reconciliation_decisions.length).toBeGreaterThan(0);

      // Vérifier les décisions de réconciliation
      const hostnameDecision = result.reconciliation_decisions.find(d => d.attribute_name === 'hostname');
      expect(hostnameDecision).toBeDefined();
      expect(hostnameDecision?.applied).toBe(true);
      expect(hostnameDecision?.new_value).toBe('server002-updated.example.com');
      expect(hostnameDecision?.source_priority).toBe(20);

      const cpuDecision = result.reconciliation_decisions.find(d => d.attribute_name === 'cpu_count');
      expect(cpuDecision).toBeDefined();
      expect(cpuDecision?.applied).toBe(true);
      expect(cpuDecision?.old_value).toBe(4);
      expect(cpuDecision?.new_value).toBe(8);

      // Vérifier les diffs appliqués
      const hostnameDiff = result.diffs_applied.find(d => d.attribute_name === 'hostname');
      expect(hostnameDiff).toBeDefined();
      expect(hostnameDiff?.operation).toBe('update');
      expect(hostnameDiff?.old_value).toBe('server002.example.com');
      expect(hostnameDiff?.new_value).toBe('server002-updated.example.com');
    });
  });

  describe('Gestion des conflits de réconciliation', () => {
    let conflictCIId: number;

    beforeAll(async () => {
      // Créer un CI initial avec des attributs protégés
      const initialRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Test CI Server 003',
        source: 'protected-source',
        source_priority: 50,
        user: 'admin-user',
        request_id: 'test_setup_003',
        attributes: {
          serial_number: 'SN555666777',
          hostname: 'server003.example.com',
          critical_data: 'PROTECTED_VALUE' // Assumé protégé par politique "never"
        }
      };

      const initialResult = await ireService.completeUpsert(initialRequest);
      conflictCIId = initialResult.ci_id;
    });

    test('Doit respecter les stratégies de réconciliation "never"', async () => {
      const conflictRequest: IREUpsertRequest = {
        class_id: 1,
        source: 'low-priority-source',
        source_priority: 10,
        user: 'normal-user',
        request_id: 'test_e2e_conflict_003',
        attributes: {
          serial_number: 'SN555666777', // Pour identification
          hostname: 'server003-hacked.example.com',
          critical_data: 'HACKED_VALUE' // Tentative de modification de valeur protégée
        }
      };

      const result: IRECompleteResult = await ireService.completeUpsert(conflictRequest);

      // Vérifications
      expect(result.success).toBe(true);
      expect(result.ci_id).toBe(conflictCIId);

      // Vérifier que la donnée critique n'a PAS été modifiée
      const criticalDecision = result.reconciliation_decisions.find(d => d.attribute_name === 'critical_data');
      if (criticalDecision) {
        expect(criticalDecision.applied).toBe(false);
        expect(criticalDecision.strategy).toBe('never');
        expect(criticalDecision.reason).toContain('protected');
      }

      // Vérifier qu'aucun diff n'a été appliqué pour cet attribut
      const criticalDiff = result.diffs_applied.find(d => d.attribute_name === 'critical_data');
      expect(criticalDiff).toBeUndefined();
    });
  });

  describe('Mode dry-run', () => {
    test('Ne doit effectuer aucune modification en mode dry-run', async () => {
      const dryRunRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Test CI Server 004 DryRun',
        source: 'dry-run-source',
        user: 'test-user',
        request_id: 'test_e2e_dry_run_004',
        dry_run: true,
        attributes: {
          serial_number: 'SN888999000',
          hostname: 'server004.example.com'
        }
      };

      const result: IRECompleteResult = await ireService.completeUpsert(dryRunRequest);

      // Vérifications du résultat
      expect(result.success).toBe(true);
      expect(result.dry_run_mode).toBe(true);
      expect(result.ci_id).toBe(-1); // ID fictif en dry-run

      // Vérifier qu'aucun CI n'a été créé
      const ciQuery = await pool.query(`
        SELECT COUNT(*) as count FROM cmdb.ci WHERE name = $1
      `, ['Test CI Server 004 DryRun']);
      expect(parseInt(ciQuery.rows[0].count)).toBe(0);

      // Vérifier qu'aucun historique n'a été créé
      const historyQuery = await pool.query(`
        SELECT COUNT(*) as count FROM cmdb.ci_history WHERE request_id = $1
      `, [dryRunRequest.request_id]);
      expect(parseInt(historyQuery.rows[0].count)).toBe(0);
    });
  });

  describe('Performance et métriques', () => {
    test('Doit compléter un upsert en moins de 100ms', async () => {
      const performanceRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Test CI Server 005 Performance',
        source: 'performance-test',
        user: 'test-user',
        request_id: 'test_e2e_perf_005',
        attributes: {
          serial_number: 'SN111222333',
          hostname: 'server005.example.com',
          ip_address: '192.168.1.105'
        }
      };

      const startTime = performance.now();
      const result: IRECompleteResult = await ireService.completeUpsert(performanceRequest);
      const processingTime = performance.now() - startTime;

      expect(result.success).toBe(true);
      expect(processingTime).toBeLessThan(100); // < 100ms comme requis
      expect(result.processing_time_ms).toBeLessThan(100);
    });

    test('Doit fournir des métriques détaillées', async () => {
      const metricsRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Test CI Server 006 Metrics',
        source: 'metrics-test',
        user: 'test-user',
        request_id: 'test_e2e_metrics_006',
        attributes: {
          serial_number: 'SN444555666',
          hostname: 'server006.example.com'
        }
      };

      const result: IRECompleteResult = await ireService.completeUpsert(metricsRequest);

      expect(result.success).toBe(true);
      
      // Vérifier les métriques incluses
      expect(result.processing_time_ms).toBeDefined();
      expect(result.processing_time_ms).toBeGreaterThan(0);
      expect(result.diffs_applied.length).toBeDefined();
      expect(result.reconciliation_decisions.length).toBeDefined();
      expect(result.identifiers.length).toBeDefined();

      // Vérifier la structure des diffs
      result.diffs_applied.forEach(diff => {
        expect(diff.attribute_name).toBeDefined();
        expect(diff.operation).toMatch(/^(create|update|delete)$/);
        expect(diff.source).toBe('metrics-test');
        expect(diff.strategy).toBeDefined();
        expect(diff.reason).toBeDefined();
      });

      // Vérifier la structure des décisions de réconciliation
      result.reconciliation_decisions.forEach(decision => {
        expect(decision.attribute_name).toBeDefined();
        expect(decision.strategy).toBeDefined();
        expect(typeof decision.applied).toBe('boolean');
        expect(decision.reason).toBeDefined();
        expect(decision.source).toBe('metrics-test');
      });
    });
  });

  describe('Gestion des erreurs et rollback', () => {
    test('Doit effectuer un rollback en cas d\'erreur de réconciliation', async () => {
      const errorRequest: IREUpsertRequest = {
        class_id: 999, // Classe inexistante
        name: 'Test CI Error',
        source: 'error-test',
        user: 'test-user',
        request_id: 'test_e2e_error_007',
        attributes: {
          invalid_attribute: 'invalid_value'
        }
      };

      await expect(ireService.completeUpsert(errorRequest)).rejects.toThrow();

      // Vérifier qu'aucune donnée n'a été persistée
      const ciQuery = await pool.query(`
        SELECT COUNT(*) as count FROM cmdb.ci WHERE name = $1
      `, ['Test CI Error']);
      expect(parseInt(ciQuery.rows[0].count)).toBe(0);

      const historyQuery = await pool.query(`
        SELECT COUNT(*) as count FROM cmdb.ci_history WHERE request_id = $1
      `, [errorRequest.request_id]);
      expect(parseInt(historyQuery.rows[0].count)).toBe(0);
    });
  });
});