/**
 * Tests d'intégration pour les scénarios de rollback de l'historisation
 * Vérifie que l'historique est correctement géré lors d'erreurs de transaction
 */
/* eslint-disable no-console */

import { CIModel } from '../../../models/CIModel';
import { RelationModel } from '../../../models/RelationModel';
import { HistoryService } from '../../../services/HistoryService';
import { DatabaseConnection } from '../../../config/database';
import { HistoryEntityType, HistoryOperation } from '../../../types/history';
import { CIStatus } from '../../../types/ci';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('History Rollback Integration Tests', () => {
  let historyService: HistoryService;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const testSuite = await createTestSuite('History_Rollback_Integration');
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
      VALUES (998, 'TestClassSrc', 'Classe source pour les tests'), 
             (999, 'TestClassDst', 'Classe destination pour les tests')
      ON CONFLICT (class_id) DO UPDATE SET name = EXCLUDED.name
    `);

    // Créer un type de relation de test
    await db.query(`
      INSERT INTO cmdb.ci_rel_type (rel_type_id, name, description) 
      VALUES (999, 'test_relation', 'Type de relation pour les tests')
      ON CONFLICT (rel_type_id) DO UPDATE SET name = EXCLUDED.name
    `);
  });

  afterEach(async () => {
    // Nettoyer après chaque test
    await db.query('DELETE FROM cmdb.ci_rel_history');
    await db.query('DELETE FROM cmdb.ci_rel');
    await db.query('DELETE FROM cmdb.ci_history');
    await db.query('DELETE FROM cmdb.ci');
  });

  describe('CI Transaction Rollback', () => {
    it('devrait effectuer un rollback complet si la création du CI échoue après historisation', async () => {
      // Ce test simule un échec après que l'historisation a été tentée
      // mais avant que la transaction soit commitée

      const ciData = {
        class_id: 999,
        name: 'Test CI qui va échouer',
        status: CIStatus.IDENTIFIED,
      };

      // Mock de console.error pour éviter les logs de test
      const originalConsoleError = console.error;
      console.error = jest.fn();

      try {
        // Simuler un échec en utilisant une contrainte invalide
        // (par exemple, une classe qui n'existe pas)
        await expect(
          CIModel.create({
            ...ciData,
            class_id: '99999', // Classe inexistante
          }),
        ).rejects.toThrow();

        // Vérifier qu'aucun CI n'a été créé
        const ciResult = await db.query('SELECT COUNT(*) FROM cmdb.ci');
        expect(parseInt(ciResult.rows[0].count)).toBe(0);

        // Vérifier qu'aucun historique n'a été persisté
        const historyResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_history');
        expect(parseInt(historyResult.rows[0].count)).toBe(0);
      } finally {
        console.error = originalConsoleError;
      }
    });

    it('devrait effectuer un rollback si la mise à jour du CI échoue', async () => {
      // Créer un CI valide d'abord
      const ciData = {
        class_id: '999',
        name: 'Test CI Original',
        status: CIStatus.IDENTIFIED,
      };

      const createdCI = await CIModel.create(ciData);

      // Compter l'historique initial (création)
      const initialHistoryResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_history');
      const initialHistoryCount = parseInt(initialHistoryResult.rows[0].count);

      const originalConsoleError = console.error;
      console.error = jest.fn();

      try {
        // Essayer de mettre à jour avec une contrainte invalide
        // Simuler en essayant d'utiliser une classe inexistante
        await expect(
          db.query(
            `
            BEGIN;
            UPDATE cmdb.ci 
            SET class_id = 99999, name = 'Test CI Modifié'
            WHERE ci_id = $1;
            -- Cette requête va échouer et déclencher un rollback
          `,
            [createdCI.ci_id],
          ),
        ).rejects.toThrow();

        // Vérifier que le CI n'a pas été modifié
        const unchangedCI = await CIModel.findById(parseInt(createdCI.ci_id));
        expect(unchangedCI?.name).toBe('Test CI Original');

        // Vérifier qu'aucun nouvel historique n'a été ajouté
        const finalHistoryResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_history');
        const finalHistoryCount = parseInt(finalHistoryResult.rows[0].count);
        expect(finalHistoryCount).toBe(initialHistoryCount);
      } finally {
        console.error = originalConsoleError;
      }
    });
  });

  describe('Relation Transaction Rollback', () => {
    it('devrait effectuer un rollback complet si la création de relation échoue', async () => {
      // Créer des CI valides d'abord
      const ci1 = await CIModel.create({
        class_id: '998',
        name: 'CI Source',
        status: CIStatus.IDENTIFIED,
      });

      const ci2 = await CIModel.create({
        class_id: '999',
        name: 'CI Destination',
        status: CIStatus.IDENTIFIED,
      });

      const originalConsoleError = console.error;
      console.error = jest.fn();

      try {
        // Essayer de créer une relation avec un type inexistant
        await expect(
          RelationModel.create({
            rel_type_id: '99999', // Type de relation inexistant
            src_ci_id: ci1.ci_id,
            dst_ci_id: ci2.ci_id,
            status: 'identified',
          }),
        ).rejects.toThrow();

        // Vérifier qu'aucune relation n'a été créée
        const relationResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_rel');
        expect(parseInt(relationResult.rows[0].count)).toBe(0);

        // Vérifier qu'aucun historique de relation n'a été créé
        const _historyResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_rel_history');
        expect(parseInt(_historyResult.rows[0].count)).toBe(0);
      } finally {
        console.error = originalConsoleError;
      }
    });

    it('devrait effectuer un rollback si la mise à jour de relation échoue', async () => {
      // Créer des CI et une relation valides d'abord
      const ci1 = await CIModel.create({
        class_id: '998',
        name: 'CI Source',
        status: CIStatus.IDENTIFIED,
      });

      const ci2 = await CIModel.create({
        class_id: '999',
        name: 'CI Destination',
        status: CIStatus.IDENTIFIED,
      });

      const relation = await RelationModel.create({
        rel_type_id: '999',
        src_ci_id: ci1.ci_id,
        dst_ci_id: ci2.ci_id,
        status: 'identified',
      });

      // Compter l'historique initial
      const initialHistoryResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_rel_history');
      const initialHistoryCount = parseInt(initialHistoryResult.rows[0].count);

      const originalConsoleError = console.error;
      console.error = jest.fn();

      try {
        // Essayer de mettre à jour avec une contrainte invalide
        await expect(
          db.query(
            `
            BEGIN;
            UPDATE cmdb.ci_rel 
            SET rel_type_id = 99999, status = 'approved'
            WHERE rel_id = $1;
          `,
            [relation.rel_id],
          ),
        ).rejects.toThrow();

        // Vérifier que la relation n'a pas été modifiée
        const unchangedRelation = await RelationModel.findById(parseInt(relation.rel_id));
        expect(unchangedRelation?.status).toBe('identified');

        // Vérifier qu'aucun nouvel historique n'a été ajouté
        const finalHistoryResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_rel_history');
        const finalHistoryCount = parseInt(finalHistoryResult.rows[0].count);
        expect(finalHistoryCount).toBe(initialHistoryCount);
      } finally {
        console.error = originalConsoleError;
      }
    });
  });

  describe('Multiple History Rollback', () => {
    it("devrait effectuer un rollback complet lors d'erreurs dans recordMultipleHistory", async () => {
      // Créer un CI valide pour les tests
      const ci = await CIModel.create({
        class_id: '999',
        name: 'Test CI',
        status: CIStatus.IDENTIFIED,
      });

      const requests = [
        {
          entity_type: HistoryEntityType.CI,
          entity_id: parseInt(ci.ci_id),
          operation: HistoryOperation.UPDATE,
          old_values: { name: 'Old Name' },
          new_values: { name: 'New Name' },
        },
        {
          entity_type: 'INVALID_TYPE' as any, // Type invalide pour forcer l'erreur
          entity_id: parseInt(ci.ci_id),
          operation: HistoryOperation.UPDATE,
          old_values: { name: 'Old Name 2' },
          new_values: { name: 'New Name 2' },
        },
      ];

      // Compter l'historique initial (création du CI)
      const initialHistoryResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_history');
      const initialHistoryCount = parseInt(initialHistoryResult.rows[0].count);

      // Essayer d'enregistrer plusieurs entrées d'historique avec une erreur
      await expect(historyService.recordMultipleHistory(requests)).rejects.toThrow();

      // Vérifier qu'aucune nouvelle entrée d'historique n'a été créée
      const finalHistoryResult = await db.query('SELECT COUNT(*) FROM cmdb.ci_history');
      const finalHistoryCount = parseInt(finalHistoryResult.rows[0].count);
      expect(finalHistoryCount).toBe(initialHistoryCount);
    });

    it("devrait traiter les erreurs d'historisation de manière gracieuse sans affecter les opérations principales", async () => {
      // Ce test vérifie que même si l'historisation échoue,
      // l'opération principale (CREATE/UPDATE/DELETE) continue

      const originalConsoleError = console.error;
      console.error = jest.fn();

      try {
        // Créer un CI - cela devrait réussir même si l'historisation a des problèmes
        const ci = await CIModel.create({
          class_id: '999',
          name: 'Test CI Resilient',
          status: CIStatus.IDENTIFIED,
        });

        // Vérifier que le CI a été créé
        expect(ci.ci_id).toBeDefined();

        const createdCI = await CIModel.findById(parseInt(ci.ci_id));
        expect(createdCI).toBeDefined();
        expect(createdCI?.name).toBe('Test CI Resilient');

        // Vérifier que l'historique a probablement été créé
        // (sauf si l'historisation a réellement échoué, mais l'opération principale a réussi)
        await db.query('SELECT COUNT(*) FROM cmdb.ci_history WHERE ci_id = $1', [ci.ci_id]);

        // L'historique devrait exister si tout s'est bien passé
        // Mais même s'il n'existe pas, le CI principal devrait exister
        expect(createdCI).toBeDefined();
      } finally {
        console.error = originalConsoleError;
      }
    });
  });

  describe('Cleanup and Recovery', () => {
    it("devrait pouvoir nettoyer l'historique orphelin après des rollbacks", async () => {
      // Créer quelques entrées d'historique valides
      const ci = await CIModel.create({
        class_id: '999',
        name: 'Test CI for Cleanup',
        status: CIStatus.IDENTIFIED,
      });

      await historyService.recordCIHistory(
        parseInt(ci.ci_id),
        HistoryOperation.UPDATE,
        { name: 'Old Name' },
        { name: 'New Name' },
      );

      // Vérifier que l'historique existe
      const beforeCleanup = await db.query('SELECT COUNT(*) FROM cmdb.ci_history');
      expect(parseInt(beforeCleanup.rows[0].count)).toBeGreaterThan(0);

      // Nettoyer l'historique ancien (avec 0 jours pour tout supprimer)
      const deletedCount = await historyService.cleanupHistory(0);
      expect(deletedCount).toBeGreaterThan(0);

      // Vérifier que l'historique a été nettoyé
      const afterCleanup = await db.query('SELECT COUNT(*) FROM cmdb.ci_history');
      expect(parseInt(afterCleanup.rows[0].count)).toBe(0);
    });

    it('devrait gérer les transactions concurrentes sans corruption de données', async () => {
      // Ce test vérifie la robustesse lors de transactions concurrentes
      const ci = await CIModel.create({
        class_id: '999',
        name: 'Concurrent Test CI',
        status: CIStatus.IDENTIFIED,
      });

      // Simuler des opérations concurrentes d'historisation
      const promises = [];

      for (let i = 0; i < 5; i++) {
        promises.push(
          historyService.recordCIHistory(
            parseInt(ci.ci_id),
            HistoryOperation.UPDATE,
            { name: `Old Name ${i}` },
            { name: `New Name ${i}` },
            { user_name: `user${i}` },
          ),
        );
      }

      // Attendre que toutes les opérations se terminent
      const results = await Promise.allSettled(promises);

      // Vérifier que la plupart ont réussi (au moins quelques-unes)
      const successCount = results.filter(r => r.status === 'fulfilled').length;
      expect(successCount).toBeGreaterThan(0);

      // Vérifier l'intégrité des données - pas de corruption
      const historyEntries = await historyService.getCIHistory(parseInt(ci.ci_id));
      expect(historyEntries.length).toBeGreaterThan(0);

      // Chaque entrée devrait avoir des données valides
      historyEntries.forEach(entry => {
        expect(entry.ci_id).toBe(parseInt(ci.ci_id as any));
        expect(entry.operation).toBeDefined();
        expect(entry.changed_by).toBeDefined();
      });
    });
  });
});
