/**
 * Tests de performance pour IdentityService
 * Validation des critères de performance Sprint 3 : <50ms pour identification simple
 */

import { DatabaseConnection } from '../../../config/database';
import { IdentityService } from '../../../ire/services/IdentityService';
import { IdentifyRequest } from '../../../ire/types/identity';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('IdentityService Performance Tests', () => {
  let db: DatabaseConnection;
  let identityService: IdentityService;

  beforeAll(async () => {
    const testSuite = await createTestSuite('ire_identity_perf');
    db = testSuite.db;
    identityService = new IdentityService(db);
    
    // Setup test data
    await setupTestData();
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  async function setupTestData() {
    const pool = db.getPool();
    
    // Créer une classe de test
    await pool.query(`
      INSERT INTO cmdb.ci_class (class_id, name, description)
      VALUES (1, 'Server', 'Test server class')
      ON CONFLICT (class_id) DO NOTHING
    `);

    // Créer une règle d'identification
    await pool.query(`
      INSERT INTO cmdb.ire_identity_rule (
        rule_id, class_id, name, priority, is_active, attributes, normalizers, scope
      ) VALUES (
        1, 1, 'Server by Serial', 1, true, 
        ARRAY['serial_number'], 
        '{"serial_number": {"type": "serial", "options": {"case": "upper"}}}',
        'global'
      )
      ON CONFLICT (rule_id) DO NOTHING
    `);

    // Créer un CI de test
    await pool.query(`
      INSERT INTO cmdb.ci (ci_id, class_id, name)
      VALUES (100, 1, 'Test-Server-001')
      ON CONFLICT (ci_id) DO NOTHING
    `);

    // Créer un identifiant pour ce CI
    await pool.query(`
      INSERT INTO cmdb.ci_identifier (
        identifier_id, ci_id, rule_id, identifier_value, 
        normalized_value, source_data, is_active
      ) VALUES (
        1, 100, 1, 'SN123456', 'SN123456', 
        '{"serial_number": "SN123456"}', true
      )
      ON CONFLICT (identifier_id) DO NOTHING
    `);

    // Créer des données de volume pour tester la performance
    for (let i = 2; i <= 100; i++) {
      await pool.query(`
        INSERT INTO cmdb.ci (ci_id, class_id, name)
        VALUES ($1, 1, $2)
        ON CONFLICT (ci_id) DO NOTHING
      `, [100 + i, `Test-Server-${String(i).padStart(3, '0')}`]);

      await pool.query(`
        INSERT INTO cmdb.ci_identifier (
          identifier_id, ci_id, rule_id, identifier_value, 
          normalized_value, source_data, is_active
        ) VALUES (
          $1, $2, 1, $3, $3, $4, true
        )
        ON CONFLICT (identifier_id) DO NOTHING
      `, [
        i, 
        100 + i, 
        `SN${String(123456 + i)}`,
        JSON.stringify({ serial_number: `SN${String(123456 + i)}` })
      ]);
    }
  }

  describe('Performance - Identification simple', () => {
    it('devrait identifier un CI en moins de 50ms', async () => {
      // Arrange
      const request: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'SN123456'
        }
      };

      // Act
      const startTime = performance.now();
      const result = await identityService.identify(request);
      const endTime = performance.now();
      const duration = endTime - startTime;

      // Assert
      expect(result.success).toBe(true);
      expect(result.ci_id).toBe(100);
      expect(duration).toBeLessThan(50); // Critère de performance principal
      
      console.log(`✓ Identification simple: ${duration.toFixed(2)}ms (target: <50ms)`);
    });

    it('devrait identifier un CI inexistant en moins de 50ms', async () => {
      // Arrange
      const request: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'NONEXISTENT'
        }
      };

      // Act
      const startTime = performance.now();
      const result = await identityService.identify(request);
      const endTime = performance.now();
      const duration = endTime - startTime;

      // Assert
      expect(result.success).toBe(false);
      expect(duration).toBeLessThan(50);
      
      console.log(`✓ Identification échec: ${duration.toFixed(2)}ms (target: <50ms)`);
    });

    it('devrait traiter des identifications multiples en moins de 50ms chacune', async () => {
      const requests: IdentifyRequest[] = [
        { class_id: 1, attributes: { serial_number: 'SN123456' } },
        { class_id: 1, attributes: { serial_number: 'SN123457' } },
        { class_id: 1, attributes: { serial_number: 'SN123458' } },
        { class_id:1, attributes: { serial_number: 'SN123459' } },
        { class_id: 1, attributes: { serial_number: 'SN123460' } }
      ];

      const durations: number[] = [];

      // Act
      for (const request of requests) {
        const startTime = performance.now();
        const result = await identityService.identify(request);
        const endTime = performance.now();
        const duration = endTime - startTime;
        
        durations.push(duration);
        expect(result.success).toBe(true);
        expect(duration).toBeLessThan(50);
      }

      const avgDuration = durations.reduce((sum, d) => sum + d, 0) / durations.length;
      const maxDuration = Math.max(...durations);
      
      console.log(`✓ Identifications multiples - Avg: ${avgDuration.toFixed(2)}ms, Max: ${maxDuration.toFixed(2)}ms (target: <50ms)`);
    });
  });

  describe('Performance - Scénarios complexes', () => {
    beforeAll(async () => {
      const pool = db.getPool();
      
      // Ajouter une règle avec plusieurs attributs
      await pool.query(`
        INSERT INTO cmdb.ire_identity_rule (
          rule_id, class_id, name, priority, is_active, attributes, normalizers, scope
        ) VALUES (
          2, 1, 'Server by Serial and Hostname', 2, true, 
          ARRAY['serial_number', 'hostname'], 
          '{"serial_number": {"type": "serial"}, "hostname": {"type": "fqdn"}}',
          'global'
        )
        ON CONFLICT (rule_id) DO NOTHING
      `);

      // Ajouter des identifiants complexes
      for (let i = 1; i <= 10; i++) {
        await pool.query(`
          INSERT INTO cmdb.ci_identifier (
            identifier_id, ci_id, rule_id, identifier_value, 
            normalized_value, source_data, is_active
          ) VALUES (
            $1, $2, 2, $3, $3, $4, true
          )
          ON CONFLICT (identifier_id) DO NOTHING
        `, [
          200 + i,
          100 + i, 
          `SN${123456 + i}|server${String(i).padStart(3, '0')}.domain.com`,
          JSON.stringify({ 
            serial_number: `SN${123456 + i}`, 
            hostname: `server${String(i).padStart(3, '0')}.domain.com` 
          })
        ]);
      }
    });

    it('devrait identifier avec plusieurs attributs en moins de 50ms', async () => {
      // Arrange
      const request: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'SN123457',
          hostname: 'server002.domain.com'
        }
      };

      // Act
      const startTime = performance.now();
      const result = await identityService.identify(request);
      const endTime = performance.now();
      const duration = endTime - startTime;

      // Assert
      expect(result.success).toBe(true);
      expect(duration).toBeLessThan(50);
      
      console.log(`✓ Identification multi-attributs: ${duration.toFixed(2)}ms (target: <50ms)`);
    });

    it('devrait détecter une ambiguïté en moins de 50ms', async () => {
      const pool = db.getPool();
      
      // Créer une situation d'ambiguïté (même serial sur deux CIs différents)
      await pool.query(`
        INSERT INTO cmdb.ci (ci_id, class_id, name) 
        VALUES (999, 1, 'Ambiguous-Server')
        ON CONFLICT (ci_id) DO NOTHING
      `);

      await pool.query(`
        INSERT INTO cmdb.ci_identifier (
          identifier_id, ci_id, rule_id, identifier_value, 
          normalized_value, source_data, is_active
        ) VALUES (
          999, 999, 1, 'SN999999', 'SN999999', 
          '{"serial_number": "SN999999"}', true
        )
        ON CONFLICT (identifier_id) DO NOTHING
      `);

      await pool.query(`
        INSERT INTO cmdb.ci_identifier (
          identifier_id, ci_id, rule_id, identifier_value, 
          normalized_value, source_data, is_active
        ) VALUES (
          998, 998, 1, 'SN999999', 'SN999999', 
          '{"serial_number": "SN999999"}', true
        )
        ON CONFLICT (identifier_id) DO NOTHING
      `);

      // Créer le deuxième CI
      await pool.query(`
        INSERT INTO cmdb.ci (ci_id, class_id, name) 
        VALUES (998, 1, 'Another-Ambiguous-Server')
        ON CONFLICT (ci_id) DO NOTHING
      `);

      // Arrange
      const request: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'SN999999'
        }
      };

      // Act
      const startTime = performance.now();
      const result = await identityService.identify(request);
      const endTime = performance.now();
      const duration = endTime - startTime;

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Ambiguous match');
      expect(duration).toBeLessThan(50);
      
      console.log(`✓ Détection ambiguïté: ${duration.toFixed(2)}ms (target: <50ms)`);
    });

    it('devrait traiter des règles multiples avec fallback en moins de 80ms', async () => {
      // Arrange
      const request: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'SN123456' // Devrait matcher par la première règle
        }
      };

      // Act
      const startTime = performance.now();
      const result = await identityService.identify(request);
      const endTime = performance.now();
      const duration = endTime - startTime;

      // Assert
      expect(result.success).toBe(true);
      expect(duration).toBeLessThan(80); // Plus de temps pour tester plusieurs règles
      
      console.log(`✓ Règles multiples avec fallback: ${duration.toFixed(2)}ms (target: <80ms)`);
    });
  });

  describe('Performance - Tests de charge', () => {
    it('devrait maintenir les performances sous charge (100 identifications)', async () => {
      const promises: Promise<any>[] = [];
      const startTime = performance.now();

      // Act - 100 identifications simultanées
      for (let i = 0; i < 100; i++) {
        const serial = `SN${String(123456 + (i % 99))}`; // Réutilise les serials existants
        const request: IdentifyRequest = {
          class_id: 1,
          attributes: {
            serial_number: serial
          }
        };
        
        promises.push(identityService.identify(request));
      }

      const results = await Promise.all(promises);
      const endTime = performance.now();
      const totalDuration = endTime - startTime;
      const avgDuration = totalDuration / 100;

      // Assert
      expect(results).toHaveLength(100);
      expect(results.every(r => r.success)).toBe(true);
      expect(avgDuration).toBeLessThan(50); // Moyenne toujours sous 50ms
      expect(totalDuration).toBeLessThan(5000); // Moins de 5s pour 100 identifications
      
      console.log(`✓ Test de charge (100 req): ${totalDuration.toFixed(2)}ms total, ${avgDuration.toFixed(2)}ms avg (target: <50ms avg)`);
    });

    it('devrait gérer efficacement les cache misses', async () => {
      const nonExistentRequests: IdentifyRequest[] = [];
      
      // Créer 50 requêtes pour des CIs inexistants
      for (let i = 0; i < 50; i++) {
        nonExistentRequests.push({
          class_id: 1,
          attributes: {
            serial_number: `NONEXISTENT${i}`
          }
        });
      }

      // Act
      const startTime = performance.now();
      const promises = nonExistentRequests.map(req => identityService.identify(req));
      const results = await Promise.all(promises);
      const endTime = performance.now();
      
      const totalDuration = endTime - startTime;
      const avgDuration = totalDuration / 50;

      // Assert
      expect(results).toHaveLength(50);
      expect(results.every(r => !r.success)).toBe(true);
      expect(avgDuration).toBeLessThan(50); // Même pour les échecs
      expect(totalDuration).toBeLessThan(2500); // Moins de 2.5s pour 50 échecs
      
      console.log(`✓ Cache misses (50 req): ${totalDuration.toFixed(2)}ms total, ${avgDuration.toFixed(2)}ms avg (target: <50ms avg)`);
    });
  });

  describe('Performance - Mesures détaillées', () => {
    it('devrait fournir des métriques détaillées de performance', async () => {
      const measurements: Array<{
        scenario: string;
        duration: number;
        success: boolean;
      }> = [];

      // Scénario 1: Identification simple
      let start = performance.now();
      let result = await identityService.identify({
        class_id: 1,
        attributes: { serial_number: 'SN123456' }
      });
      measurements.push({
        scenario: 'Simple identification',
        duration: performance.now() - start,
        success: result.success
      });

      // Scénario 2: Identification avec normalisation complexe
      start = performance.now();
      result = await identityService.identify({
        class_id: 1,
        attributes: { serial_number: 'sn123457' } // Minuscule -> normalisation
      });
      measurements.push({
        scenario: 'Normalization required',
        duration: performance.now() - start,
        success: result.success
      });

      // Scénario 3: Aucune correspondance
      start = performance.now();
      result = await identityService.identify({
        class_id: 1,
        attributes: { serial_number: 'NOTFOUND' }
      });
      measurements.push({
        scenario: 'No match found',
        duration: performance.now() - start,
        success: result.success
      });

      // Assert et rapport
      console.log('\n=== Performance Report ===');
      let totalDuration = 0;
      let successfulDuration = 0;
      let successfulCount = 0;

      for (const measure of measurements) {
        const status = measure.success ? '✓' : '✗';
        console.log(`${status} ${measure.scenario}: ${measure.duration.toFixed(2)}ms`);
        
        totalDuration += measure.duration;
        if (measure.success) {
          successfulDuration += measure.duration;
          successfulCount++;
        }
        
        expect(measure.duration).toBeLessThan(50);
      }

      const avgTotal = totalDuration / measurements.length;
      const avgSuccessful = successfulCount > 0 ? successfulDuration / successfulCount : 0;

      console.log(`\nAverage (all): ${avgTotal.toFixed(2)}ms`);
      console.log(`Average (successful): ${avgSuccessful.toFixed(2)}ms`);
      console.log('==========================\n');

      expect(avgTotal).toBeLessThan(50);
      expect(avgSuccessful).toBeLessThan(50);
    });
  });
});