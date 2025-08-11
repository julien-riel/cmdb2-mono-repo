/**
 * Tests de performance pour l'historisation avec gros volumes
 * Vérifie que le système d'historisation est performant avec de grandes quantités de données
 */

import { CIModel } from '../../models/CIModel';
import { RelationModel } from '../../models/RelationModel';
import { HistoryService } from '../../services/HistoryService';
import { DatabaseConnection } from '../../config/database';
import { HistoryEntityType, HistoryOperation } from '../../types/history';
import { CIStatus } from '../../types/ci';
import { createTestSuite, cleanupTestSuite } from '../setup/init';

describe('History Performance Tests', () => {
  let historyService: HistoryService;
  let db: DatabaseConnection;

  // Configuration des seuils de performance (en millisecondes)
  const PERFORMANCE_THRESHOLDS = {
    SINGLE_HISTORY_RECORD: 100, // Enregistrement d'une entrée d'historique
    BATCH_HISTORY_RECORD: 5000, // Enregistrement de 100 entrées d'historique
    HISTORY_QUERY_SMALL: 200, // Requête d'historique (50 entrées)
    HISTORY_QUERY_LARGE: 1000, // Requête d'historique (500 entrées)
    CI_WITH_HISTORY: 500, // Création de CI avec historisation
    RELATION_WITH_HISTORY: 500, // Création de relation avec historisation
    CLEANUP_OPERATION: 2000, // Opération de nettoyage
  };

  beforeAll(async () => {
    const testSuite = await createTestSuite('History_Performance');
    db = testSuite.db;
    historyService = new HistoryService(db);
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  beforeEach(async () => {
    // Nettoyer les tables pour chaque test
    await db.query('DELETE FROM cmdb.ci_rel_history');
    await db.query('DELETE FROM cmdb.ci_rel');
    await db.query('DELETE FROM cmdb.ci_history');
    await db.query('DELETE FROM cmdb.ci');

    // Créer des classes de test
    await db.query(`
      INSERT INTO cmdb.ci_class (class_id, name, description) 
      VALUES (998, 'PerfTestClass1', 'Classe 1 pour les tests de performance'), 
             (999, 'PerfTestClass2', 'Classe 2 pour les tests de performance')
      ON CONFLICT (class_id) DO UPDATE SET name = EXCLUDED.name
    `);

    // Créer un type de relation de test
    await db.query(`
      INSERT INTO cmdb.ci_rel_type (rel_type_id, name, description) 
      VALUES (999, 'perf_relation', 'Type de relation pour tests de performance')
      ON CONFLICT (rel_type_id) DO UPDATE SET name = EXCLUDED.name
    `);
  });

  afterEach(async () => {
    // Nettoyer après chaque test (optionnel pour les tests de performance)
    // On peut laisser les données pour analyser les performances
  });

  describe('Single Operation Performance', () => {
    it('devrait enregistrer un historique CI rapidement', async () => {
      const startTime = Date.now();

      const historyId = await historyService.recordCIHistory(
        12345,
        HistoryOperation.CREATE,
        null,
        { name: 'Performance Test CI', status: 'active' },
        { user_name: 'perf_test_user' },
      );

      const duration = Date.now() - startTime;

      expect(historyId).toBeDefined();
      expect(duration).toBeLessThan(PERFORMANCE_THRESHOLDS.SINGLE_HISTORY_RECORD);
    });

    it('devrait enregistrer un historique de relation rapidement', async () => {
      // Créer d'abord des CI et une relation valides
      const ci1 = await CIModel.create({
        class_id: '998',
        name: 'Perf Test CI 1',
        status: CIStatus.IDENTIFIED,
      });

      const ci2 = await CIModel.create({
        class_id: '999',
        name: 'Perf Test CI 2',
        status: CIStatus.IDENTIFIED,
      });

      const relation = await RelationModel.create({
        rel_type_id: '999',
        src_ci_id: ci1.ci_id,
        dst_ci_id: ci2.ci_id,
        status: 'identified',
      });

      const startTime = Date.now();

      const historyId = await historyService.recordRelationHistory(
        parseInt(relation.rel_id),
        HistoryOperation.UPDATE,
        { status: 'identified' },
        { status: 'approved' },
        { user_name: 'perf_test_user' },
      );

      const duration = Date.now() - startTime;

      expect(historyId).toBeDefined();
      expect(duration).toBeLessThan(PERFORMANCE_THRESHOLDS.SINGLE_HISTORY_RECORD);
    });
  });

  describe('Batch Operation Performance', () => {
    it("devrait enregistrer 100 entrées d'historique en lot rapidement", async () => {
      const batchSize = 100;
      const requests = [];

      for (let i = 1; i <= batchSize; i++) {
        requests.push({
          entity_type: HistoryEntityType.CI,
          entity_id: i,
          operation: HistoryOperation.CREATE,
          new_values: {
            name: `Batch CI ${i}`,
            status: 'active',
            batch_id: i,
          },
        });
      }

      const startTime = Date.now();

      const historyIds = await historyService.recordMultipleHistory(requests, { user_name: 'batch_perf_test' });

      const duration = Date.now() - startTime;

      expect(historyIds).toHaveLength(batchSize);
      expect(duration).toBeLessThan(PERFORMANCE_THRESHOLDS.BATCH_HISTORY_RECORD);
    });

    it('devrait traiter 50 opérations CI avec historisation rapidement', async () => {
      const batchSize = 50;
      const startTime = Date.now();

      const createdCIs = [];

      for (let i = 1; i <= batchSize; i++) {
        const ci = await CIModel.create({
          class_id: '999',
          name: `Performance CI ${i}`,
          status: CIStatus.IDENTIFIED,
        });
        createdCIs.push(ci);

        // Effectuer une mise à jour pour tester l'historisation UPDATE
        await CIModel.update(parseInt(ci.ci_id), {
          name: `Updated Performance CI ${i}`,
          status: CIStatus.APPROVED,
        });
      }

      const duration = Date.now() - startTime;

      expect(createdCIs).toHaveLength(batchSize);
      expect(duration).toBeLessThan((PERFORMANCE_THRESHOLDS.CI_WITH_HISTORY * batchSize) / 10);
    });

    it('devrait traiter 30 opérations de relation avec historisation rapidement', async () => {
      const batchSize = 30;

      // Créer d'abord des CI nécessaires
      const cis = [];
      for (let i = 1; i <= batchSize * 2; i++) {
        const ci = await CIModel.create({
          class_id: i % 2 === 0 ? '998' : '999',
          name: `CI for Relations ${i}`,
          status: CIStatus.IDENTIFIED,
        });
        cis.push(ci);
      }

      const startTime = Date.now();

      const createdRelations = [];

      for (let i = 0; i < batchSize; i++) {
        const relation = await RelationModel.create({
          rel_type_id: '999',
          src_ci_id: cis[i * 2].ci_id,
          dst_ci_id: cis[i * 2 + 1].ci_id,
          status: 'identified',
        });
        createdRelations.push(relation);

        // Effectuer une mise à jour pour tester l'historisation UPDATE
        await RelationModel.update(parseInt(relation.rel_id), {
          status: 'approved',
          confidence: 0.9,
        });
      }

      const duration = Date.now() - startTime;

      expect(createdRelations).toHaveLength(batchSize);
      expect(duration).toBeLessThan((PERFORMANCE_THRESHOLDS.RELATION_WITH_HISTORY * batchSize) / 10);
    });
  });

  describe('Query Performance', () => {
    beforeEach(async () => {
      // Créer un jeu de données de test pour les requêtes
      const testCI = await CIModel.create({
        class_id: '999',
        name: 'Query Performance Test CI',
        status: CIStatus.IDENTIFIED,
      });

      // Créer 100 entrées d'historique
      for (let i = 1; i <= 100; i++) {
        await historyService.recordCIHistory(
          parseInt(testCI.ci_id),
          HistoryOperation.UPDATE,
          { name: `Old Name ${i}`, iteration: i - 1 },
          { name: `New Name ${i}`, iteration: i },
          { user_name: `user${i % 10}` },
        );
      }
    });

    it("devrait récupérer l'historique d'un CI rapidement (requête petite)", async () => {
      const ci = await db.query('SELECT ci_id FROM cmdb.ci LIMIT 1');
      const ciId = parseInt(ci.rows[0].ci_id);

      const startTime = Date.now();

      const history = await historyService.getCIHistory(ciId, 50);

      const duration = Date.now() - startTime;

      expect(history.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(PERFORMANCE_THRESHOLDS.HISTORY_QUERY_SMALL);
    });

    it("devrait récupérer l'historique complet rapidement (requête large)", async () => {
      const startTime = Date.now();

      const result = await historyService.getHistory({
        entity_type: HistoryEntityType.CI,
        limit: 500,
      });

      const duration = Date.now() - startTime;

      expect(result.data.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(PERFORMANCE_THRESHOLDS.HISTORY_QUERY_LARGE);
    });

    it("devrait paginer l'historique efficacement", async () => {
      const pageSize = 25;
      const pageCount = 4;
      const durations: number[] = [];

      for (let page = 0; page < pageCount; page++) {
        const startTime = Date.now();

        const result = await historyService.getHistory({
          entity_type: HistoryEntityType.CI,
          limit: pageSize,
          offset: page * pageSize,
        });

        const duration = Date.now() - startTime;
        durations.push(duration);

        expect(result.data.length).toBeGreaterThan(0);
        expect(duration).toBeLessThan(PERFORMANCE_THRESHOLDS.HISTORY_QUERY_SMALL);
      }

      // Performance metrics collected but not used in this test
    });
  });

  describe('Memory and Resource Usage', () => {
    it("devrait gérer un grand volume d'entrées d'historique sans fuite mémoire", async () => {
      const largeDataCount = 200;
      const memoryBefore = process.memoryUsage();

      // Créer des entrées avec de gros objets JSON
      for (let i = 1; i <= largeDataCount; i++) {
        const largeObject = {
          id: i,
          name: `Large Object ${i}`,
          description: 'A'.repeat(1000), // 1KB de données
          metadata: {
            tags: Array.from({ length: 50 }, (_, j) => `tag${j}`),
            properties: Object.fromEntries(Array.from({ length: 20 }, (_, j) => [`prop${j}`, `value${j}_${i}`])),
          },
          timestamp: new Date().toISOString(),
        };

        await historyService.recordCIHistory(i, HistoryOperation.CREATE, null, largeObject, {
          user_name: 'memory_test',
        });

        // Forcer le garbage collection périodiquement
        if (i % 50 === 0 && global.gc) {
          global.gc();
        }
      }

      const memoryAfter = process.memoryUsage();
      const memoryIncrease = (memoryAfter.heapUsed - memoryBefore.heapUsed) / 1024 / 1024; // MB

      // Vérifier que l'augmentation de mémoire reste raisonnable (< 100MB)
      expect(memoryIncrease).toBeLessThan(100);
    });

    it("devrait nettoyer efficacement un grand volume d'historique", async () => {
      // Créer beaucoup d'entrées d'historique anciennes
      const cleanupCount = 500;
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 100);

      for (let i = 1; i <= cleanupCount; i++) {
        await db.query(
          `
          INSERT INTO cmdb.ci_history (ci_id, operation, old_values, new_values, changed_by, changed_at)
          VALUES ($1, $2, $3, $4, $5, $6)
        `,
          [
            i,
            'UPDATE',
            JSON.stringify({ name: `Old ${i}` }),
            JSON.stringify({ name: `New ${i}` }),
            'cleanup_test',
            pastDate,
          ],
        );
      }

      const startTime = Date.now();

      const deletedCount = await historyService.cleanupHistory(50);

      const duration = Date.now() - startTime;

      expect(deletedCount).toBe(cleanupCount);
      expect(duration).toBeLessThan(PERFORMANCE_THRESHOLDS.CLEANUP_OPERATION);
    });
  });

  describe('Concurrent Operations', () => {
    it("devrait gérer les opérations concurrentes d'historisation efficacement", async () => {
      const concurrentOperations = 20;
      const operationsPerThread = 10;

      const startTime = Date.now();

      // Créer des promesses pour opérations concurrentes
      const promises = Array.from({ length: concurrentOperations }, async (_, threadId) => {
        const results = [];

        for (let i = 1; i <= operationsPerThread; i++) {
          const historyId = await historyService.recordCIHistory(
            threadId * 1000 + i,
            HistoryOperation.CREATE,
            null,
            {
              name: `Concurrent CI ${threadId}-${i}`,
              thread_id: threadId,
              operation_id: i,
            },
            { user_name: `concurrent_user_${threadId}` },
          );
          results.push(historyId);
        }

        return results;
      });

      const allResults = await Promise.all(promises);

      const duration = Date.now() - startTime;
      const totalOperations = concurrentOperations * operationsPerThread;

      // Vérifier que toutes les opérations ont réussi
      expect(allResults.flat()).toHaveLength(totalOperations);

      // Performance: devrait traiter toutes les opérations en moins de temps que séquentiel
      const sequentialEstimate = totalOperations * PERFORMANCE_THRESHOLDS.SINGLE_HISTORY_RECORD;
      expect(duration).toBeLessThan(sequentialEstimate * 0.7); // Au moins 30% plus rapide
    });
  });
});
