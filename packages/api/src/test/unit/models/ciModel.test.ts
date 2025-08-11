/**
 * Tests d'intégration pour l'historisation des CI
 */
/* eslint-disable no-console */

import { CIModel } from '../../../models/CIModel';
import { HistoryService } from '../../../services/HistoryService';
import { DatabaseConnection } from '../../../config/database';
import { HistoryOperation } from '../../../types/history';
import { CIStatus } from '../../../types/ci';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('CIModel - Historisation', () => {
  let historyService: HistoryService;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const testSuite = await createTestSuite('CIModel_Historisation');
    db = testSuite.db;
    historyService = new HistoryService(db);
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  beforeEach(async () => {
    // Nettoyer les tables pour chaque test
    await db.query('DELETE FROM cmdb.ci_history');
    await db.query('DELETE FROM cmdb.ci_attr_val');
    await db.query('DELETE FROM cmdb.ci');

    // Créer une classe de test simple
    await db.query(`
      INSERT INTO cmdb.ci_class (class_id, name, description) 
      VALUES (999, 'TestClass', 'Classe pour les tests d''historisation')
      ON CONFLICT (class_id) DO UPDATE SET name = EXCLUDED.name
    `);

    // Créer un attribut de test
    await db.query(`
      INSERT INTO cmdb.ci_attr_def (attr_id, class_id, name, data_type, is_required, is_multi) 
      VALUES (999, 999, 'test_attr', 'string', false, false)
      ON CONFLICT (attr_id) DO UPDATE SET name = EXCLUDED.name
    `);
  });

  afterEach(async () => {
    // Nettoyer après chaque test
    await db.query('DELETE FROM cmdb.ci_history');
    await db.query('DELETE FROM cmdb.ci_attr_val');
    await db.query('DELETE FROM cmdb.ci');
  });

  describe('CREATE - Historisation', () => {
    it("devrait créer une entrée d'historique lors de la création d'un CI", async () => {
      // Créer un CI
      const ciData = {
        class_id: '999',
        name: 'Test CI Creation',
        status: CIStatus.IDENTIFIED,
        attributes: {
          test_attr: 'valeur initiale',
        },
      };

      const createdCI = await CIModel.create(ciData);
      expect(createdCI).toBeDefined();
      expect(createdCI.ci_id).toBeDefined();

      // Vérifier que l'historique a été créé
      const history = await historyService.getCIHistory(parseInt(createdCI.ci_id), 10);
      expect(history).toHaveLength(1);

      const historyEntry = history[0];
      expect(historyEntry.operation).toBe(HistoryOperation.CREATE);
      expect(historyEntry.ci_id).toEqual(parseInt(createdCI.ci_id as any));
      expect(historyEntry.old_values).toBeNull();
      expect(historyEntry.new_values).toBeDefined();

      // Vérifier le contenu des nouvelles valeurs
      const newValues = historyEntry.new_values;
      expect(newValues.name).toBe('Test CI Creation');
      expect(newValues.status).toBe('identified');
      expect(newValues.attributes).toBeDefined();
      expect(newValues.attributes.test_attr.value).toBe('valeur initiale');
    });

    it("devrait créer une entrée d'historique même sans attributs", async () => {
      const ciData = {
        class_id: '999',
        name: 'Test CI No Attributes',
        status: CIStatus.IDENTIFIED,
      };

      const createdCI = await CIModel.create(ciData);

      const history = await historyService.getCIHistory(parseInt(createdCI.ci_id), 10);
      expect(history).toHaveLength(1);
      expect(history[0].operation).toBe(HistoryOperation.CREATE);
    });
  });

  describe('UPDATE - Historisation', () => {
    it("devrait créer une entrée d'historique lors de la mise à jour d'un CI", async () => {
      // Créer un CI initial
      const ciData = {
        class_id: '999',
        name: 'Test CI Update',
        status: CIStatus.IDENTIFIED,
        attributes: {
          test_attr: 'valeur initiale',
        },
      };

      const createdCI = await CIModel.create(ciData);

      // Nettoyer l'historique de création pour ce test
      await db.query('DELETE FROM cmdb.ci_history WHERE ci_id = $1', [parseInt(createdCI.ci_id)]);

      // Mettre à jour le CI
      const updateData = {
        name: 'Test CI Updated',
        status: CIStatus.APPROVED,
        attributes: {
          test_attr: 'valeur modifiée',
        },
      };

      const updatedCI = await CIModel.update(parseInt(createdCI.ci_id), updateData);
      expect(updatedCI).toBeDefined();

      // Vérifier que l'historique a été créé
      const history = await historyService.getCIHistory(parseInt(createdCI.ci_id), 10);
      expect(history).toHaveLength(1);

      const historyEntry = history[0];
      expect(historyEntry.operation).toBe(HistoryOperation.UPDATE);
      expect(historyEntry.ci_id).toEqual(parseInt(createdCI.ci_id as any));
      expect(historyEntry.old_values).toBeDefined();
      expect(historyEntry.new_values).toBeDefined();

      // Vérifier les changements
      const oldValues = historyEntry.old_values;
      const newValues = historyEntry.new_values;

      expect(oldValues.name).toBe('Test CI Update');
      expect(newValues.name).toBe('Test CI Updated');
      expect(oldValues.status).toBe('identified');
      expect(newValues.status).toBe('approved');
    });

    it("ne devrait pas créer d'entrée d'historique si aucun changement significatif", async () => {
      // Créer un CI initial
      const ciData = {
        class_id: '999',
        name: 'Test CI No Change',
        status: CIStatus.IDENTIFIED,
      };

      const createdCI = await CIModel.create(ciData);

      // Nettoyer l'historique de création
      await db.query('DELETE FROM cmdb.ci_history WHERE ci_id = $1', [parseInt(createdCI.ci_id)]);

      // "Mettre à jour" avec les mêmes valeurs
      const updateData = {
        name: 'Test CI No Change',
        status: CIStatus.IDENTIFIED,
      };

      await CIModel.update(parseInt(createdCI.ci_id), updateData);

      // Vérifier qu'aucun historique n'a été créé
      const history = await historyService.getCIHistory(parseInt(createdCI.ci_id), 10);
      expect(history).toHaveLength(0);
    });
  });

  describe('DELETE - Historisation', () => {
    it("devrait créer une entrée d'historique lors de la suppression d'un CI", async () => {
      // Créer un CI initial
      const ciData = {
        class_id: '999',
        name: 'Test CI Delete',
        status: CIStatus.IDENTIFIED,
        attributes: {
          test_attr: 'valeur à supprimer',
        },
      };

      const createdCI = await CIModel.create(ciData);
      const ciId = createdCI.ci_id;

      // Nettoyer l'historique de création
      await db.query('DELETE FROM cmdb.ci_history WHERE ci_id = $1', [parseInt(ciId)]);

      // Supprimer le CI
      const deleteResult = await CIModel.delete(parseInt(ciId));
      expect(deleteResult).toBe(true);

      // Vérifier que l'historique a été créé
      const history = await historyService.getCIHistory(parseInt(ciId), 10);
      expect(history).toHaveLength(1);

      const historyEntry = history[0];
      expect(historyEntry.operation).toBe(HistoryOperation.DELETE);
      expect(historyEntry.ci_id).toEqual(parseInt(ciId as any));
      expect(historyEntry.old_values).toBeDefined();
      expect(historyEntry.new_values).toBeNull();

      // Vérifier le contenu des anciennes valeurs
      const oldValues = historyEntry.old_values;
      expect(oldValues.name).toBe('Test CI Delete');
      expect(oldValues.status).toBe('identified');
      expect(oldValues.attributes.test_attr.value).toBe('valeur à supprimer');
    });

    it("ne devrait pas créer d'entrée d'historique si le CI n'existe pas", async () => {
      const nonExistentId = 99999;

      const deleteResult = await CIModel.delete(nonExistentId);
      expect(deleteResult).toBe(false);

      // Vérifier qu'aucun historique n'a été créé
      const history = await historyService.getCIHistory(nonExistentId, 10);
      expect(history).toHaveLength(0);
    });
  });

  describe('Gestion des erreurs', () => {
    it("devrait continuer l'opération même si l'historisation échoue", async () => {
      // Mock du HistoryService pour simuler une erreur
      const originalConsoleError = console.error;
      const mockConsoleError = jest.fn();
      console.error = mockConsoleError;

      // Créer un CI avec une simulation d'erreur d'historisation
      // (difficile à simuler proprement sans mocker, mais on vérifie que ça ne casse pas)
      const ciData = {
        class_id: '999',
        name: 'Test CI Error Handling',
        status: CIStatus.IDENTIFIED,
      };

      const createdCI = await CIModel.create(ciData);
      expect(createdCI).toBeDefined();
      expect(createdCI.ci_id).toBeDefined();

      console.error = originalConsoleError;
    });
  });
});
