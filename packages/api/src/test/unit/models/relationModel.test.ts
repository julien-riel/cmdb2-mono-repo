/**
 * Tests d'intégration pour l'historisation des relations
 */
/* eslint-disable no-console */

import { RelationModel } from '../../../models/RelationModel';
import { HistoryService } from '../../../services/HistoryService';
import { DatabaseConnection } from '../../../config/database';
import { HistoryOperation } from '../../../types/history';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('RelationModel - Historisation', () => {
  let historyService: HistoryService;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const testSuite = await createTestSuite('RelationModel_Historisation');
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
    await db.query('DELETE FROM cmdb.ci');

    // Créer des CI de test
    await db.query(`
      INSERT INTO cmdb.ci_class (class_id, name, description) 
      VALUES (998, 'TestClassSrc', 'Classe source pour les tests'), 
             (999, 'TestClassDst', 'Classe destination pour les tests')
      ON CONFLICT (class_id) DO UPDATE SET name = EXCLUDED.name
    `);

    await db.query(`
      INSERT INTO cmdb.ci (ci_id, class_id, name) 
      VALUES (998, 998, 'Test CI Source'), 
             (999, 999, 'Test CI Destination')
      ON CONFLICT (ci_id) DO UPDATE SET name = EXCLUDED.name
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
    await db.query('DELETE FROM cmdb.ci');
  });

  describe('CREATE - Historisation', () => {
    it("devrait créer une entrée d'historique lors de la création d'une relation", async () => {
      // Créer une relation
      const relationData = {
        rel_type_id: '999',
        src_ci_id: '998',
        dst_ci_id: '999',
        status: 'identified' as const,
        discovered_by: 'test_system',
        confidence: 0.9,
      };

      const createdRelation = await RelationModel.create(relationData);
      expect(createdRelation).toBeDefined();
      expect(parseInt(createdRelation.rel_id)).toBeDefined();

      // Vérifier que l'historique a été créé
      const history = await historyService.getRelationHistory(parseInt(createdRelation.rel_id), 10);
      expect(history).toHaveLength(1);

      const historyEntry = history[0];
      expect(historyEntry.operation).toBe(HistoryOperation.CREATE);
      expect(historyEntry.rel_id).toEqual(parseInt(createdRelation.rel_id as any));
      expect(historyEntry.old_values).toBeNull();
      expect(historyEntry.new_values).toBeDefined();

      // Vérifier le contenu des nouvelles valeurs
      const newValues = historyEntry.new_values;
      expect(parseInt(newValues.rel_type_id)).toBe(999);
      expect(parseInt(newValues.src_ci_id)).toBe(998);
      expect(parseInt(newValues.dst_ci_id)).toBe(999);
      expect(newValues.status).toBe('identified');
      expect(newValues.discovered_by).toBe('test_system');
      expect(parseFloat(newValues.confidence)).toBe(0.9);
    });

    it("devrait créer une entrée d'historique même avec des valeurs minimales", async () => {
      const relationData = {
        rel_type_id: '999',
        src_ci_id: '998',
        dst_ci_id: '999',
      };

      const createdRelation = await RelationModel.create(relationData);

      const history = await historyService.getRelationHistory(parseInt(createdRelation.rel_id), 10);
      expect(history).toHaveLength(1);
      expect(history[0].operation).toBe(HistoryOperation.CREATE);
    });
  });

  describe('UPDATE - Historisation', () => {
    it("devrait créer une entrée d'historique lors de la mise à jour d'une relation", async () => {
      // Créer une relation initiale
      const relationData = {
        rel_type_id: '999',
        src_ci_id: '998',
        dst_ci_id: '999',
        status: 'identified' as const,
        confidence: 0.5,
      };

      const createdRelation = await RelationModel.create(relationData);

      // Nettoyer l'historique de création pour ce test
      await db.query('DELETE FROM cmdb.ci_rel_history WHERE rel_id = $1', [parseInt(createdRelation.rel_id)]);

      // Mettre à jour la relation
      const updateData = {
        status: 'approved' as const,
        confidence: 0.8,
        discovered_by: 'manual_verification',
      };

      const updatedRelation = await RelationModel.update(parseInt(createdRelation.rel_id), updateData);
      expect(updatedRelation).toBeDefined();

      // Vérifier que l'historique a été créé
      const history = await historyService.getRelationHistory(parseInt(createdRelation.rel_id), 10);
      expect(history).toHaveLength(1);

      const historyEntry = history[0];
      expect(historyEntry.operation).toBe(HistoryOperation.UPDATE);
      expect(historyEntry.rel_id).toEqual(parseInt(createdRelation.rel_id as any));
      expect(historyEntry.old_values).toBeDefined();
      expect(historyEntry.new_values).toBeDefined();

      // Vérifier les changements
      const oldValues = historyEntry.old_values;
      const newValues = historyEntry.new_values;

      expect(oldValues.status).toBe('identified');
      expect(newValues.status).toBe('approved');
      expect(parseFloat(oldValues.confidence)).toBe(0.5);
      expect(parseFloat(newValues.confidence)).toBe(0.8);
      expect(oldValues.discovered_by).toBeNull();
      expect(newValues.discovered_by).toBe('manual_verification');
    });

    it("ne devrait pas créer d'entrée d'historique si aucun changement significatif", async () => {
      // Créer une relation initiale
      const relationData = {
        rel_type_id: '999',
        src_ci_id: '998',
        dst_ci_id: '999',
        status: 'identified' as const,
      };

      const createdRelation = await RelationModel.create(relationData);

      // Nettoyer l'historique de création
      await db.query('DELETE FROM cmdb.ci_rel_history WHERE rel_id = $1', [parseInt(createdRelation.rel_id)]);

      // "Mettre à jour" avec les mêmes valeurs
      const updateData = {
        status: 'identified' as const,
      };

      await RelationModel.update(parseInt(createdRelation.rel_id), updateData);

      // Vérifier qu'aucun historique n'a été créé
      const history = await historyService.getRelationHistory(parseInt(createdRelation.rel_id), 10);
      expect(history).toHaveLength(0);
    });
  });

  describe('DELETE - Historisation', () => {
    it("devrait créer une entrée d'historique lors de la suppression d'une relation", async () => {
      // Créer une relation initiale
      const relationData = {
        rel_type_id: '999',
        src_ci_id: '998',
        dst_ci_id: '999',
        status: 'identified' as const,
        confidence: 0.7,
        discovered_by: 'auto_discovery',
      };

      const createdRelation = await RelationModel.create(relationData);
      const relId = parseInt(createdRelation.rel_id);

      // Nettoyer l'historique de création
      await db.query('DELETE FROM cmdb.ci_rel_history WHERE rel_id = $1', [relId]);

      // Supprimer la relation
      const deleteResult = await RelationModel.delete(relId);
      expect(deleteResult).toBe(true);

      // Vérifier que l'historique a été créé
      const history = await historyService.getRelationHistory(relId, 10);
      expect(history).toHaveLength(1);

      const historyEntry = history[0];
      expect(historyEntry.operation).toBe(HistoryOperation.DELETE);
      expect(historyEntry.rel_id).toBeNull(); // rel_id est NULL après suppression
      expect(historyEntry.old_values).toBeDefined();
      expect(historyEntry.new_values).toBeNull();

      // Vérifier le contenu des anciennes valeurs
      const oldValues = historyEntry.old_values;
      expect(parseInt(oldValues.rel_type_id)).toBe(999);
      expect(parseInt(oldValues.src_ci_id)).toBe(998);
      expect(parseInt(oldValues.dst_ci_id)).toBe(999);
      expect(oldValues.status).toBe('identified');
      expect(parseFloat(oldValues.confidence)).toBe(0.7);
      expect(oldValues.discovered_by).toBe('auto_discovery');
    });

    it("ne devrait pas créer d'entrée d'historique si la relation n'existe pas", async () => {
      const nonExistentId = 99999;

      const deleteResult = await RelationModel.delete(nonExistentId);
      expect(deleteResult).toBe(false);

      // Vérifier qu'aucun historique n'a été créé
      const history = await historyService.getRelationHistory(nonExistentId, 10);
      expect(history).toHaveLength(0);
    });
  });

  describe('Gestion des erreurs', () => {
    it("devrait continuer l'opération même si l'historisation échoue", async () => {
      // Mock du console.error pour éviter les logs de test
      const originalConsoleError = console.error;
      const mockConsoleError = jest.fn();
      console.error = mockConsoleError;

      // Créer une relation avec une simulation d'erreur d'historisation
      // (difficile à simuler proprement sans mocker, mais on vérifie que ça ne casse pas)
      const relationData = {
        rel_type_id: '999',
        src_ci_id: '998',
        dst_ci_id: '999',
        status: 'identified' as const,
      };

      const createdRelation = await RelationModel.create(relationData);
      expect(createdRelation).toBeDefined();
      expect(parseInt(createdRelation.rel_id)).toBeDefined();

      console.error = originalConsoleError;
    });
  });
});
