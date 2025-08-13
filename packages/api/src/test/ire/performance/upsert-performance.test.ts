/**
 * Tests de performance pour l'API IRE Upsert
 */

import request from 'supertest';
import { app } from '../../../app';
import { database } from '../../../config/database';
import { setupTestDatabase, cleanupTestDatabase, getTestJWTToken } from '../../setup';
import { IREIdentityRuleModel } from '../../../ire/models/IREIdentityRuleModel';

describe('IRE Upsert Performance Tests', () => {
  let jwtToken: string;
  let testClassId: number;
  let identityRuleModel: IREIdentityRuleModel;

  beforeAll(async () => {
    await setupTestDatabase();
    jwtToken = getTestJWTToken();
    identityRuleModel = new IREIdentityRuleModel(database);

    // Créer une classe de test
    const testClass = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${jwtToken}`)
      .send({
        name: 'PerfTestServer',
        description: 'Performance test server class',
        is_abstract: false
      });
    
    testClassId = testClass.body.data.class_id;

    // Créer plusieurs règles d'identification pour tester les performances
    await identityRuleModel.create({
      class_id: testClassId,
      name: 'Serial Number Rule',
      priority: 1,
      is_active: true,
      attributes: ['serial_number'],
      normalizers: {
        serial_number: {
          type: 'serial',
          options: { case: 'upper', trim: true, removeSpecialChars: true }
        }
      },
      scope: 'global',
      description: 'Primary identification by serial number'
    });

    await identityRuleModel.create({
      class_id: testClassId,
      name: 'Hostname Rule',
      priority: 2,
      is_active: true,
      attributes: ['hostname'],
      normalizers: {
        hostname: {
          type: 'fqdn',
          options: { case: 'lower', trim: true }
        }
      },
      scope: 'global',
      description: 'Secondary identification by hostname'
    });

    await identityRuleModel.create({
      class_id: testClassId,
      name: 'MAC Address Rule',
      priority: 3,
      is_active: true,
      attributes: ['mac_address'],
      normalizers: {
        mac_address: {
          type: 'mac',
          options: { case: 'lower', format: 'colon-separated' }
        }
      },
      scope: 'global',
      description: 'Tertiary identification by MAC address'
    });
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('Single Upsert Performance', () => {
    
    it('should complete upsert for new CI in under 100ms (Sprint 4 requirement)', async () => {
      const startTime = performance.now();
      
      const upsertRequest = {
        class_id: testClassId,
        name: 'PerfTestServer001',
        attributes: {
          serial_number: `PERF${Date.now()}`,
          hostname: `perf-server-${Date.now()}.test.local`,
          mac_address: '00:11:22:33:44:55'
        },
        source: 'performance-test'
      };

      const response = await request(app)
        .post('/api/ire/upsert')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send(upsertRequest);

      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(duration).toBeLessThan(100); // Sprint 4 performance requirement

      console.log(`Single upsert (new CI) completed in ${duration.toFixed(2)}ms`);
    });

    it('should complete upsert for existing CI in under 50ms', async () => {
      const testSerial = `EXISTING${Date.now()}`;
      
      // Premier upsert pour créer le CI
      await request(app)
        .post('/api/ire/upsert')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send({
          class_id: testClassId,
          name: 'ExistingServer',
          attributes: {
            serial_number: testSerial,
            hostname: 'existing-server.test.local'
          },
          source: 'performance-test'
        });

      // Second upsert pour mesurer la performance de mise à jour
      const startTime = performance.now();
      
      const response = await request(app)
        .post('/api/ire/upsert')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send({
          class_id: testClassId,
          name: 'ExistingServerUpdated',
          attributes: {
            serial_number: testSerial, // Même serial, devrait trouver le CI existant
            hostname: 'existing-server-updated.test.local'
          },
          source: 'performance-test'
        });

      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.ci_info.is_new).toBe(false);
      expect(duration).toBeLessThan(50); // Devrait être plus rapide pour les CIs existants

      console.log(`Single upsert (existing CI) completed in ${duration.toFixed(2)}ms`);
    });

    it('should complete validation in under 25ms', async () => {
      const startTime = performance.now();
      
      const response = await request(app)
        .post('/api/ire/validate')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send({
          class_id: testClassId,
          attributes: {
            serial_number: 'VALIDATION-TEST',
            hostname: 'validation-server.test.local'
          }
        });

      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(duration).toBeLessThan(25); // Validation devrait être très rapide

      console.log(`Validation completed in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Concurrent Upsert Performance', () => {
    
    it('should handle 10 concurrent upserts without performance degradation', async () => {
      const promises = [];
      const startTime = performance.now();

      for (let i = 0; i < 10; i++) {
        const upsertPromise = request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send({
            class_id: testClassId,
            name: `ConcurrentServer${i}`,
            attributes: {
              serial_number: `CONCURRENT${i}${Date.now()}`,
              hostname: `concurrent-server-${i}.test.local`
            },
            source: 'concurrent-test'
          });
        
        promises.push(upsertPromise);
      }

      const responses = await Promise.all(promises);
      const endTime = performance.now();
      const totalDuration = endTime - startTime;
      const averageDuration = totalDuration / responses.length;

      // Vérifier que toutes les requêtes ont réussi
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });

      // Performance: le temps moyen par requête ne devrait pas dépasser 150ms
      expect(averageDuration).toBeLessThan(150);

      console.log(`10 concurrent upserts completed in ${totalDuration.toFixed(2)}ms (avg: ${averageDuration.toFixed(2)}ms per upsert)`);
    });

    it('should maintain performance with multiple rules evaluation', async () => {
      // Test avec des attributs qui déclencheront l'évaluation de plusieurs règles
      const startTime = performance.now();

      const upsertRequest = {
        class_id: testClassId,
        name: 'MultiRuleTestServer',
        attributes: {
          // N'inclure que hostname et mac_address, pas serial_number
          // Cela forcera l'évaluation de plusieurs règles avant de trouver une correspondance
          hostname: `multi-rule-server-${Date.now()}.test.local`,
          mac_address: '00:AA:BB:CC:DD:EE',
          cpu_count: 8,
          memory_gb: 32
        },
        source: 'multi-rule-test'
      };

      const response = await request(app)
        .post('/api/ire/upsert')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send(upsertRequest);

      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      
      // Même avec plusieurs règles à évaluer, devrait rester sous 100ms
      expect(duration).toBeLessThan(100);

      console.log(`Multi-rule evaluation completed in ${duration.toFixed(2)}ms`);
    });
  });

  describe('Dry Run Performance', () => {
    
    it('should complete dry run operations faster than actual upserts', async () => {
      const testSerial = `DRYRUN${Date.now()}`;
      
      // Test dry run
      const dryRunStart = performance.now();
      const dryRunResponse = await request(app)
        .post('/api/ire/upsert')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send({
          class_id: testClassId,
          name: 'DryRunServer',
          attributes: {
            serial_number: testSerial,
            hostname: 'dry-run-server.test.local'
          },
          source: 'dry-run-test',
          dry_run: true
        });
      const dryRunEnd = performance.now();
      const dryRunDuration = dryRunEnd - dryRunStart;

      // Test normal upsert
      const normalStart = performance.now();
      const normalResponse = await request(app)
        .post('/api/ire/upsert')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send({
          class_id: testClassId,
          name: 'NormalServer',
          attributes: {
            serial_number: `NORMAL${Date.now()}`,
            hostname: 'normal-server.test.local'
          },
          source: 'normal-test',
          dry_run: false
        });
      const normalEnd = performance.now();
      const normalDuration = normalEnd - normalStart;

      expect(dryRunResponse.status).toBe(200);
      expect(normalResponse.status).toBe(200);
      expect(dryRunResponse.body.data.dry_run_mode).toBe(true);
      expect(normalResponse.body.data.dry_run_mode).toBeFalsy();

      // Dry run devrait être plus rapide ou équivalent
      expect(dryRunDuration).toBeLessThanOrEqual(normalDuration + 10); // 10ms de tolérance

      console.log(`Dry run: ${dryRunDuration.toFixed(2)}ms, Normal: ${normalDuration.toFixed(2)}ms`);
    });
  });

  describe('Error Handling Performance', () => {
    
    it('should handle validation errors quickly', async () => {
      const startTime = performance.now();
      
      const response = await request(app)
        .post('/api/ire/upsert')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send({
          class_id: 99999, // Classe inexistante
          attributes: {
            serial_number: 'ERROR-TEST'
          }
        });

      const endTime = performance.now();
      const duration = endTime - startTime;

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
      
      // Même les erreurs devraient être traitées rapidement
      expect(duration).toBeLessThan(100);

      console.log(`Error handling completed in ${duration.toFixed(2)}ms`);
    });
  });
});