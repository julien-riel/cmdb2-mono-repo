/**
 * Tests de performance pour l'IRE Sprint 6
 * Validation: < 100ms pour upsert avec réconciliation
 */

import { Pool } from 'pg';
import { IREService } from '../../ire/services/IREService';
import { ConfigurationService } from '../../ire/services/ConfigurationService';
import { testDb } from '../setup';
import { IREUpsertRequest, IRECompleteResult } from '../../ire/types/upsert';

describe('IRE Sprint 6 Performance Tests', () => {
  let pool: Pool;
  let ireService: IREService;
  let configService: ConfigurationService;

  beforeAll(async () => {
    pool = testDb;
    ireService = new IREService(pool);
    configService = new ConfigurationService(pool);

    // Charger la configuration optimisée
    await configService.loadFromFile('./config/ire/default-rules.yaml');
  });

  afterAll(async () => {
    // Nettoyer les données de test de performance
    await testDb.query('DELETE FROM cmdb.ire_event WHERE source LIKE \'perf-%\'');
    await testDb.query('DELETE FROM cmdb.ci_identifier WHERE source_data::text LIKE \'%perf-%\'');
    await testDb.query('DELETE FROM cmdb.ci_history WHERE source LIKE \'perf-%\'');
    await testDb.query('DELETE FROM cmdb.ci_attr_val WHERE ci_id IN (SELECT ci_id FROM cmdb.ci WHERE name LIKE \'Perf CI%\')');
    await testDb.query('DELETE FROM cmdb.ci WHERE name LIKE \'Perf CI%\'');
  });

  describe('Performance de base - Critères d\'acceptation Sprint 6', () => {
    test('Upsert nouveau CI: < 100ms', async () => {
      const request: IREUpsertRequest = {
        class_id: 1,
        name: 'Perf CI New 001',
        source: 'perf-new',
        user: 'perf-user',
        request_id: `perf_new_${Date.now()}`,
        attributes: {
          serial_number: `SN_NEW_${Date.now()}`,
          hostname: `perfnew001.example.com`,
          ip_address: '192.168.200.1',
          cpu_count: 4,
          memory_gb: 16
        }
      };

      const measurements: number[] = [];

      // Effectuer 10 mesures pour avoir une moyenne fiable
      for (let i = 0; i < 10; i++) {
        request.serial_number = `SN_NEW_${Date.now()}_${i}`;
        request.request_id = `perf_new_${Date.now()}_${i}`;
        
        const startTime = performance.now();
        const result: IRECompleteResult = await ireService.completeUpsert(request);
        const processingTime = performance.now() - startTime;

        expect(result.success).toBe(true);
        expect(result.is_new_ci).toBe(true);
        measurements.push(processingTime);
      }

      const avgTime = measurements.reduce((a, b) => a + b, 0) / measurements.length;
      const maxTime = Math.max(...measurements);
      const minTime = Math.min(...measurements);

      console.log(`Nouveau CI - Avg: ${avgTime.toFixed(2)}ms, Min: ${minTime.toFixed(2)}ms, Max: ${maxTime.toFixed(2)}ms`);

      // Critère d'acceptation Sprint 6: < 100ms
      expect(avgTime).toBeLessThan(100);
      expect(maxTime).toBeLessThan(150); // Tolérance pour les pics
    });

    test('Upsert CI existant avec réconciliation: < 100ms', async () => {
      // Créer un CI de base
      const setupRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Perf CI Existing Base',
        source: 'perf-setup',
        user: 'perf-user',
        request_id: 'perf_setup_existing',
        attributes: {
          serial_number: 'SN_EXISTING_BASE',
          hostname: 'perfexisting.example.com',
          ip_address: '192.168.200.100',
          cpu_count: 2,
          memory_gb: 8,
          os_version: 'Ubuntu 18.04'
        }
      };

      await ireService.completeUpsert(setupRequest);

      // Tester les mises à jour avec réconciliation
      const updateRequest: IREUpsertRequest = {
        class_id: 1,
        source: 'perf-update',
        source_priority: 20,
        user: 'perf-user',
        request_id: `perf_update_${Date.now()}`,
        attributes: {
          serial_number: 'SN_EXISTING_BASE', // Pour identification
          hostname: 'perfexisting-updated.example.com',
          ip_address: '192.168.200.101',
          cpu_count: 8, // Changement
          memory_gb: 32, // Changement
          os_version: 'Ubuntu 20.04', // Changement
          additional_software: 'Docker, Kubernetes' // Nouvel attribut
        }
      };

      const measurements: number[] = [];

      // Effectuer 10 mesures de mise à jour
      for (let i = 0; i < 10; i++) {
        updateRequest.request_id = `perf_update_${Date.now()}_${i}`;
        updateRequest.attributes.ip_address = `192.168.200.${101 + i}`;
        
        const startTime = performance.now();
        const result: IRECompleteResult = await ireService.completeUpsert(updateRequest);
        const processingTime = performance.now() - startTime;

        expect(result.success).toBe(true);
        expect(result.is_new_ci).toBe(false);
        expect(result.reconciliation_decisions.length).toBeGreaterThan(0);
        measurements.push(processingTime);
      }

      const avgTime = measurements.reduce((a, b) => a + b, 0) / measurements.length;
      const maxTime = Math.max(...measurements);
      const minTime = Math.min(...measurements);

      console.log(`CI existant + réconciliation - Avg: ${avgTime.toFixed(2)}ms, Min: ${minTime.toFixed(2)}ms, Max: ${maxTime.toFixed(2)}ms`);

      // Critère d'acceptation Sprint 6: < 100ms
      expect(avgTime).toBeLessThan(100);
      expect(maxTime).toBeLessThan(150);
    });
  });

  describe('Performance avec volumes importants', () => {
    test('Batch de 50 upserts: moyenne < 100ms par opération', async () => {
      const batchSize = 50;
      const measurements: number[] = [];

      console.log(`Starting batch performance test with ${batchSize} operations...`);

      for (let i = 0; i < batchSize; i++) {
        const request: IREUpsertRequest = {
          class_id: 1,
          name: `Perf CI Batch ${String(i).padStart(3, '0')}`,
          source: 'perf-batch',
          user: 'perf-user',
          request_id: `perf_batch_${Date.now()}_${i}`,
          attributes: {
            serial_number: `SN_BATCH_${String(i).padStart(6, '0')}`,
            hostname: `perfbatch${String(i).padStart(3, '0')}.example.com`,
            ip_address: `192.168.201.${Math.floor(i / 256)}.${i % 256}`,
            cpu_count: (i % 8) + 1,
            memory_gb: Math.pow(2, (i % 6) + 1), // 2, 4, 8, 16, 32, 64
            batch_id: Math.floor(i / 10) // Groupes de 10
          }
        };

        const startTime = performance.now();
        const result: IRECompleteResult = await ireService.completeUpsert(request);
        const processingTime = performance.now() - startTime;

        expect(result.success).toBe(true);
        measurements.push(processingTime);

        // Log progression tous les 10 éléments
        if ((i + 1) % 10 === 0) {
          const currentAvg = measurements.slice(-10).reduce((a, b) => a + b, 0) / 10;
          console.log(`Batch progress: ${i + 1}/${batchSize}, last 10 avg: ${currentAvg.toFixed(2)}ms`);
        }
      }

      const avgTime = measurements.reduce((a, b) => a + b, 0) / measurements.length;
      const maxTime = Math.max(...measurements);
      const minTime = Math.min(...measurements);
      const p95Time = measurements.sort((a, b) => a - b)[Math.floor(measurements.length * 0.95)];
      const p99Time = measurements.sort((a, b) => a - b)[Math.floor(measurements.length * 0.99)];

      console.log(`Batch ${batchSize} results:`);
      console.log(`  Average: ${avgTime.toFixed(2)}ms`);
      console.log(`  Min: ${minTime.toFixed(2)}ms`);
      console.log(`  Max: ${maxTime.toFixed(2)}ms`);
      console.log(`  P95: ${p95Time.toFixed(2)}ms`);
      console.log(`  P99: ${p99Time.toFixed(2)}ms`);

      // Critères de performance Sprint 6
      expect(avgTime).toBeLessThan(100);
      expect(p95Time).toBeLessThan(200); // P95 acceptable
      expect(p99Time).toBeLessThan(500); // P99 acceptable
    });
  });

  describe('Performance avec réconciliation complexe', () => {
    let complexCIId: number;

    beforeAll(async () => {
      // Créer un CI avec beaucoup d'attributs
      const complexSetupRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Perf CI Complex Base',
        source: 'perf-complex-setup',
        user: 'perf-user',
        request_id: 'perf_complex_setup',
        attributes: {
          serial_number: 'SN_COMPLEX_BASE',
          hostname: 'perfcomplex.example.com',
          ip_address: '192.168.202.1',
          cpu_count: 16,
          memory_gb: 64,
          os_version: 'Ubuntu 18.04',
          installed_software: ['docker', 'kubernetes', 'prometheus'],
          network_interfaces: [
            { name: 'eth0', ip: '192.168.202.1', mac: '00:11:22:33:44:55' },
            { name: 'eth1', ip: '10.0.1.1', mac: '00:11:22:33:44:56' }
          ],
          storage_devices: [
            { type: 'SSD', size: '512GB', mount: '/' },
            { type: 'HDD', size: '2TB', mount: '/data' }
          ],
          environment_variables: {
            PATH: '/usr/local/bin:/usr/bin:/bin',
            JAVA_HOME: '/usr/lib/jvm/java-11-openjdk',
            NODE_ENV: 'production'
          },
          security_groups: ['web-servers', 'database-access', 'monitoring'],
          tags: { 
            Environment: 'production',
            Team: 'platform',
            CostCenter: 'engineering',
            Backup: 'daily'
          }
        }
      };

      const setupResult = await ireService.completeUpsert(complexSetupRequest);
      complexCIId = setupResult.ci_id;
    });

    test('Réconciliation avec attributs complexes: < 100ms', async () => {
      const complexUpdateRequest: IREUpsertRequest = {
        class_id: 1,
        source: 'perf-complex-update',
        source_priority: 25,
        user: 'perf-user',
        request_id: `perf_complex_update_${Date.now()}`,
        attributes: {
          serial_number: 'SN_COMPLEX_BASE', // Pour identification
          hostname: 'perfcomplex-updated.example.com',
          cpu_count: 32, // Mise à jour
          memory_gb: 128, // Mise à jour
          os_version: 'Ubuntu 20.04', // Mise à jour
          installed_software: ['docker', 'kubernetes', 'prometheus', 'grafana', 'elasticsearch'], // Merge
          network_interfaces: [
            { name: 'eth0', ip: '192.168.202.2', mac: '00:11:22:33:44:55' }, // Mise à jour IP
            { name: 'eth1', ip: '10.0.1.1', mac: '00:11:22:33:44:56' }, // Inchangé
            { name: 'eth2', ip: '172.16.1.1', mac: '00:11:22:33:44:57' } // Nouveau
          ],
          storage_devices: [
            { type: 'NVMe', size: '1TB', mount: '/' }, // Mise à jour
            { type: 'HDD', size: '2TB', mount: '/data' }, // Inchangé
            { type: 'SSD', size: '4TB', mount: '/backup' } // Nouveau
          ],
          environment_variables: {
            PATH: '/usr/local/bin:/usr/bin:/bin',
            JAVA_HOME: '/usr/lib/jvm/java-17-openjdk', // Mise à jour
            NODE_ENV: 'production',
            ELASTICSEARCH_URL: 'http://localhost:9200' // Nouveau
          },
          security_groups: ['web-servers', 'database-access', 'monitoring', 'elasticsearch'], // Merge
          tags: { 
            Environment: 'production',
            Team: 'platform',
            CostCenter: 'engineering',
            Backup: 'hourly', // Mise à jour
            Monitoring: 'enabled' // Nouveau
          }
        }
      };

      const measurements: number[] = [];

      // Effectuer 5 mesures de réconciliation complexe
      for (let i = 0; i < 5; i++) {
        complexUpdateRequest.request_id = `perf_complex_update_${Date.now()}_${i}`;
        
        const startTime = performance.now();
        const result: IRECompleteResult = await ireService.completeUpsert(complexUpdateRequest);
        const processingTime = performance.now() - startTime;

        expect(result.success).toBe(true);
        expect(result.is_new_ci).toBe(false);
        expect(result.ci_id).toBe(complexCIId);
        expect(result.reconciliation_decisions.length).toBeGreaterThan(5); // Beaucoup de décisions
        measurements.push(processingTime);
      }

      const avgTime = measurements.reduce((a, b) => a + b, 0) / measurements.length;
      const maxTime = Math.max(...measurements);

      console.log(`Réconciliation complexe - Avg: ${avgTime.toFixed(2)}ms, Max: ${maxTime.toFixed(2)}ms`);
      console.log(`Décisions par opération: ${measurements.length > 0 ? 'Multiple' : '0'}`);

      // Critère de performance Sprint 6 même pour les cas complexes
      expect(avgTime).toBeLessThan(100);
      expect(maxTime).toBeLessThan(200); // Tolérance pour la complexité
    });
  });

  describe('Performance de l\'historisation', () => {
    test('L\'historisation ne doit pas impacter significativement la performance', async () => {
      // Test avec historisation (mode normal)
      const withHistoryRequest: IREUpsertRequest = {
        class_id: 1,
        name: 'Perf CI History Test',
        source: 'perf-history',
        user: 'perf-user',
        request_id: `perf_history_${Date.now()}`,
        attributes: {
          serial_number: `SN_HISTORY_${Date.now()}`,
          hostname: 'perfhistory.example.com',
          cpu_count: 4
        }
      };

      const historyMeasurements: number[] = [];
      
      for (let i = 0; i < 5; i++) {
        withHistoryRequest.serial_number = `SN_HISTORY_${Date.now()}_${i}`;
        withHistoryRequest.request_id = `perf_history_${Date.now()}_${i}`;
        
        const startTime = performance.now();
        const result = await ireService.completeUpsert(withHistoryRequest);
        const processingTime = performance.now() - startTime;

        expect(result.success).toBe(true);
        historyMeasurements.push(processingTime);
      }

      // Test en mode dry-run (sans historisation)
      const dryRunRequest: IREUpsertRequest = {
        ...withHistoryRequest,
        dry_run: true,
        request_id: `perf_dry_run_${Date.now()}`
      };

      const dryRunMeasurements: number[] = [];
      
      for (let i = 0; i < 5; i++) {
        dryRunRequest.serial_number = `SN_DRY_RUN_${Date.now()}_${i}`;
        dryRunRequest.request_id = `perf_dry_run_${Date.now()}_${i}`;
        
        const startTime = performance.now();
        const result = await ireService.completeUpsert(dryRunRequest);
        const processingTime = performance.now() - startTime;

        expect(result.success).toBe(true);
        expect(result.dry_run_mode).toBe(true);
        dryRunMeasurements.push(processingTime);
      }

      const avgWithHistory = historyMeasurements.reduce((a, b) => a + b, 0) / historyMeasurements.length;
      const avgDryRun = dryRunMeasurements.reduce((a, b) => a + b, 0) / dryRunMeasurements.length;
      const historyOverhead = avgWithHistory - avgDryRun;
      const overheadPercentage = (historyOverhead / avgDryRun) * 100;

      console.log(`Historisation impact:`);
      console.log(`  Avec historisation: ${avgWithHistory.toFixed(2)}ms`);
      console.log(`  Sans historisation: ${avgDryRun.toFixed(2)}ms`);
      console.log(`  Overhead: ${historyOverhead.toFixed(2)}ms (${overheadPercentage.toFixed(1)}%)`);

      // L'historisation ne doit pas ajouter plus de 50% d'overhead
      expect(overheadPercentage).toBeLessThan(50);
      // Et le temps total doit rester < 100ms
      expect(avgWithHistory).toBeLessThan(100);
    });
  });
});