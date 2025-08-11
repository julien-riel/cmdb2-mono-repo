/**
 * Tests pour HistoryService
 */

import { Pool } from 'pg';
import { HistoryService } from '../../../services/HistoryService';
import { HistoryOperation, HistoryEntityType, HistoryCreateRequest } from '../../../types/history';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';
import { DatabaseConnection } from '../../../config/database';

describe('HistoryService', () => {
  let pool: Pool;
  let historyService: HistoryService;
  let db: DatabaseConnection;

  beforeAll(async () => {
    const suite = await createTestSuite('history_service');
    db = suite.db;
    pool = db.getPool();
    historyService = new HistoryService(db);
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  beforeEach(async () => {
    // Nettoyer les données de test avant chaque test
    await pool.query('DELETE FROM cmdb.ci_rel_history');
    await pool.query('DELETE FROM cmdb.ci_rel');
    await pool.query('DELETE FROM cmdb.ci_history');
    await pool.query('DELETE FROM cmdb.ci WHERE ci_id IN (1, 2, 3, 123, 456, 789, 999)'); // Clean test CIs
  });

  // Helper function to create test CIs
  const createTestCIs = async (ciIds: number[]) => {
    const values = ciIds.map(id => `(${id}, 1, 'Test CI ${id}', 'identified')`).join(', ');
    await pool.query(`
      INSERT INTO cmdb.ci (ci_id, class_id, name, status) 
      VALUES ${values}
    `);
  };

  describe('recordHistory', () => {
    it("devrait enregistrer une entrée d'historique CI", async () => {
      const request: HistoryCreateRequest = {
        entity_type: HistoryEntityType.CI,
        entity_id: 1,
        operation: HistoryOperation.CREATE,
        new_values: { name: 'Test CI', status: 'active' },
        changed_by: 'test-user',
      };

      const historyId = await historyService.recordHistory(request);

      expect(historyId).toBeDefined();
      expect(typeof historyId).toBe('number');

      // Vérifier que l'entrée a été créée
      const result = await pool.query('SELECT * FROM cmdb.ci_history WHERE history_id = $1', [historyId]);

      expect(result.rows).toHaveLength(1);
      const row = result.rows[0];
      expect(parseInt(row.ci_id)).toBe(1);
      expect(row.operation).toBe('INSERT'); // Format legacy
      expect(row.changed_by).toBe('system'); // Service uses 'system' as default when no context provided
      expect(typeof row.new_values === 'string' ? JSON.parse(row.new_values) : row.new_values).toEqual({
        name: 'Test CI',
        status: 'active',
      });
    });

    it("devrait enregistrer une entrée d'historique RELATION", async () => {
      // Créer d'abord des CI valides
      await createTestCIs([1, 2]);

      // Créer d'abord une relation valide
      const relResult = await pool.query(`
        INSERT INTO cmdb.ci_rel (rel_type_id, src_ci_id, dst_ci_id, status)
        VALUES (1, 1, 2, 'identified')
        RETURNING rel_id
      `);
      const relId = parseInt(relResult.rows[0].rel_id);

      const request: HistoryCreateRequest = {
        entity_type: HistoryEntityType.RELATION,
        entity_id: relId,
        operation: HistoryOperation.UPDATE,
        old_values: { status: 'planned' },
        new_values: { status: 'identified' },
        changed_by: 'admin',
      };

      const historyId = await historyService.recordHistory(request);

      const result = await pool.query('SELECT * FROM cmdb.ci_rel_history WHERE history_id = $1', [historyId]);

      const row = result.rows[0];
      expect(parseInt(row.rel_id)).toBe(relId);
      expect(row.operation).toBe('UPDATE'); // Format legacy
      expect(typeof row.old_values === 'string' ? JSON.parse(row.old_values) : row.old_values).toEqual({
        status: 'planned',
      });
      expect(typeof row.new_values === 'string' ? JSON.parse(row.new_values) : row.new_values).toEqual({
        status: 'identified',
      });
    });

    it('devrait enregistrer avec un changed_by par défaut si non fourni', async () => {
      const request: HistoryCreateRequest = {
        entity_type: HistoryEntityType.CI,
        entity_id: 1,
        operation: HistoryOperation.CREATE,
        new_values: { name: 'Test' },
      };

      const historyId = await historyService.recordHistory(request);

      const result = await pool.query('SELECT changed_by FROM cmdb.ci_history WHERE history_id = $1', [historyId]);

      expect(result.rows[0].changed_by).toBe('system');
    });
  });

  describe('recordCIHistory', () => {
    it("devrait enregistrer l'historique d'un CI", async () => {
      const historyId = await historyService.recordCIHistory(
        123,
        HistoryOperation.CREATE,
        null,
        { name: 'New CI', status: 'planned' },
        { user_name: 'admin', request_id: 'req-123' },
      );

      expect(historyId).toBeDefined();

      const result = await pool.query('SELECT * FROM cmdb.ci_history WHERE history_id = $1', [historyId]);

      const row = result.rows[0];
      expect(parseInt(row.ci_id)).toBe(123);
      expect(row.operation).toBe('INSERT'); // Format legacy
      expect(row.changed_by).toBe('admin');
      expect(typeof row.new_values === 'string' ? JSON.parse(row.new_values) : row.new_values).toEqual({
        name: 'New CI',
        status: 'planned',
      });
    });
  });

  describe('recordRelationHistory', () => {
    it("devrait enregistrer l'historique d'une relation", async () => {
      // Créer d'abord des CI valides
      await createTestCIs([1, 2]);

      // Créer d'abord une relation valide
      const relResult = await pool.query(`
        INSERT INTO cmdb.ci_rel (rel_type_id, src_ci_id, dst_ci_id, status)
        VALUES (1, 1, 2, 'identified')
        RETURNING rel_id
      `);
      const relId = parseInt(relResult.rows[0].rel_id);

      const historyId = await historyService.recordRelationHistory(
        relId,
        HistoryOperation.DELETE,
        { src_ci_id: 1, dst_ci_id: 2, status: 'active' },
        null,
        { user_id: 'user-123' },
      );

      expect(historyId).toBeDefined();

      const result = await pool.query('SELECT * FROM cmdb.ci_rel_history WHERE history_id = $1', [historyId]);

      const row = result.rows[0];
      expect(parseInt(row.rel_id)).toBe(relId);
      expect(row.operation).toBe('DELETE'); // Format legacy
      expect(row.changed_by).toBe('user-123');
      expect(typeof row.old_values === 'string' ? JSON.parse(row.old_values) : row.old_values).toEqual({
        src_ci_id: 1,
        dst_ci_id: 2,
        status: 'active',
      });
    });
  });

  describe('recordMultipleHistory', () => {
    it('devrait enregistrer plusieurs entrées dans une transaction', async () => {
      const requests: HistoryCreateRequest[] = [
        {
          entity_type: HistoryEntityType.CI,
          entity_id: 1,
          operation: HistoryOperation.CREATE,
          new_values: { name: 'CI 1' },
        },
        {
          entity_type: HistoryEntityType.CI,
          entity_id: 2,
          operation: HistoryOperation.CREATE,
          new_values: { name: 'CI 2' },
        },
      ];

      const historyIds = await historyService.recordMultipleHistory(requests, { user_name: 'batch-user' });

      expect(historyIds).toHaveLength(2);

      // Vérifier que les deux entrées ont été créées
      const result = await pool.query('SELECT * FROM cmdb.ci_history WHERE history_id = ANY($1) ORDER BY history_id', [
        historyIds,
      ]);

      expect(result.rows).toHaveLength(2);
      expect(parseInt(result.rows[0].ci_id)).toBe(1);
      expect(parseInt(result.rows[1].ci_id)).toBe(2);
      expect(result.rows[0].changed_by).toBe('batch-user');
      expect(result.rows[1].changed_by).toBe('batch-user');
    });

    it('devrait faire un rollback si une entrée échoue', async () => {
      const requests: HistoryCreateRequest[] = [
        {
          entity_type: HistoryEntityType.CI,
          entity_id: 1,
          operation: HistoryOperation.CREATE,
          new_values: { name: 'CI 1' },
        },
        {
          entity_type: 'INVALID' as any,
          entity_id: 2,
          operation: HistoryOperation.CREATE,
          new_values: { name: 'CI 2' },
        },
      ];

      await expect(historyService.recordMultipleHistory(requests)).rejects.toThrow();

      // Vérifier qu'aucune entrée n'a été créée
      const result = await pool.query('SELECT COUNT(*) FROM cmdb.ci_history');
      expect(parseInt(result.rows[0].count)).toBe(0);
    });
  });

  describe('getHistory', () => {
    beforeEach(async () => {
      // Créer des données de test
      await historyService.recordCIHistory(1, HistoryOperation.CREATE, null, { name: 'CI 1' }, { user_name: 'user1' });
      await historyService.recordCIHistory(
        2,
        HistoryOperation.UPDATE,
        { name: 'CI 2 old' },
        { name: 'CI 2 new' },
        { user_name: 'user2' },
      );

      // Créer des CI valides pour les relations
      await createTestCIs([1, 2]);

      // Créer une relation valide puis son historique
      const relResult = await pool.query(`
        INSERT INTO cmdb.ci_rel (rel_type_id, src_ci_id, dst_ci_id, status)
        VALUES (1, 1, 2, 'identified')
        RETURNING rel_id
      `);
      const relId = parseInt(relResult.rows[0].rel_id);
      await historyService.recordRelationHistory(relId, HistoryOperation.DELETE, { status: 'identified' }, null, {
        user_name: 'user1',
      });
    });

    it("devrait récupérer tout l'historique avec pagination", async () => {
      const result = await historyService.getHistory({ limit: 10 });

      expect(result.data).toHaveLength(3);
      expect(result.total).toBe(3);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
      expect(result.totalPages).toBe(1);
    });

    it('devrait filtrer par entity_type', async () => {
      const result = await historyService.getHistory({
        entity_type: HistoryEntityType.CI,
      });

      expect(result.data).toHaveLength(2);
      expect(result.data.every(entry => entry.entity_type === HistoryEntityType.CI)).toBe(true);
    });

    it('devrait filtrer par entity_id', async () => {
      const result = await historyService.getHistory({
        entity_type: HistoryEntityType.CI,
        entity_id: 1,
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].entity_id).toBe(1);
    });

    it('devrait filtrer par operation', async () => {
      const result = await historyService.getHistory({
        operation: HistoryOperation.UPDATE,
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].operation).toBe(HistoryOperation.UPDATE);
    });

    it('devrait trier par date décroissante', async () => {
      const result = await historyService.getHistory();

      // Les entrées doivent être triées par changed_at DESC
      for (let i = 1; i < result.data.length; i++) {
        expect(result.data[i - 1].changed_at.getTime()).toBeGreaterThanOrEqual(result.data[i].changed_at.getTime());
      }
    });
  });

  describe('getCIHistory', () => {
    it("devrait récupérer l'historique d'un CI spécifique", async () => {
      await historyService.recordCIHistory(123, HistoryOperation.CREATE, null, { name: 'Test CI' });
      await historyService.recordCIHistory(123, HistoryOperation.UPDATE, { name: 'Test CI' }, { name: 'Updated CI' });
      await historyService.recordCIHistory(456, HistoryOperation.CREATE, null, { name: 'Other CI' });

      const history = await historyService.getCIHistory(123);

      expect(history).toHaveLength(2);
      expect(history.every(entry => entry.ci_id === 123)).toBe(true);
      expect(history.every(entry => entry.entity_type === HistoryEntityType.CI)).toBe(true);
    });
  });

  describe('getRelationHistory', () => {
    it("devrait récupérer l'historique d'une relation spécifique", async () => {
      // Créer des CI valides
      await createTestCIs([1, 2, 3]);

      // Créer des relations valides
      const relResult1 = await pool.query(`
        INSERT INTO cmdb.ci_rel (rel_type_id, src_ci_id, dst_ci_id, status)
        VALUES (1, 1, 2, 'identified')
        RETURNING rel_id
      `);
      const relId1 = parseInt(relResult1.rows[0].rel_id);

      const relResult2 = await pool.query(`
        INSERT INTO cmdb.ci_rel (rel_type_id, src_ci_id, dst_ci_id, status)
        VALUES (1, 2, 3, 'identified')
        RETURNING rel_id
      `);
      const relId2 = parseInt(relResult2.rows[0].rel_id);

      await historyService.recordRelationHistory(relId1, HistoryOperation.CREATE, null, { status: 'identified' });
      await historyService.recordRelationHistory(
        relId1,
        HistoryOperation.UPDATE,
        { status: 'identified' },
        { status: 'planned' },
      );
      await historyService.recordRelationHistory(relId2, HistoryOperation.CREATE, null, { status: 'identified' });

      const history = await historyService.getRelationHistory(relId1);

      expect(history).toHaveLength(2);
      expect(history.every(entry => entry.rel_id === relId1)).toBe(true);
      expect(history.every(entry => entry.entity_type === HistoryEntityType.RELATION)).toBe(true);
    });
  });

  describe('getTransactionHistory', () => {
    it('devrait retourner un tableau vide pour les tables legacy', async () => {
      const transactionId = historyService.generateTransactionId();

      // Créer quelques entrées
      await historyService.recordCIHistory(1, HistoryOperation.CREATE, null, { name: 'CI 1' });
      await historyService.recordCIHistory(2, HistoryOperation.CREATE, null, { name: 'CI 2' });

      const history = await historyService.getTransactionHistory(transactionId);

      // Les tables legacy n'ont pas de transaction_id, donc retourne vide
      expect(history).toHaveLength(0);
    });
  });

  describe('utility methods', () => {
    it('generateTransactionId devrait générer un UUID valide', () => {
      const txId = historyService.generateTransactionId();

      expect(txId).toBeDefined();
      expect(txId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('createContext devrait créer un contexte avec les bonnes propriétés', () => {
      const context = historyService.createContext({
        userId: 'user-123',
        userName: 'John Doe',
        sourceSystem: 'test-system',
        apiEndpoint: '/api/ci/create',
      });

      expect(context.user_id).toBe('user-123');
      expect(context.user_name).toBe('John Doe');
      expect(context.source_system).toBe('test-system');
      expect(context.api_endpoint).toBe('/api/ci/create');
      expect(context.request_id).toBeDefined();
      expect(context.transaction_id).toBeDefined();
    });
  });

  describe('cleanupHistory', () => {
    it("devrait supprimer l'historique ancien", async () => {
      // Créer une entrée avec une date ancienne dans ci_history
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 100);

      await pool.query(
        `
        INSERT INTO cmdb.ci_history (ci_id, operation, changed_at)
        VALUES ($1, $2, $3)
      `,
        [1, 'INSERT', oldDate],
      );

      // Créer des CI valides puis une relation valide puis une entrée ancienne dans ci_rel_history
      await createTestCIs([1, 2]);

      const cleanupRelResult = await pool.query(`
        INSERT INTO cmdb.ci_rel (rel_type_id, src_ci_id, dst_ci_id, status)
        VALUES (1, 1, 2, 'identified')
        RETURNING rel_id
      `);
      const relId = parseInt(cleanupRelResult.rows[0].rel_id);

      await pool.query(
        `
        INSERT INTO cmdb.ci_rel_history (rel_id, operation, changed_at)
        VALUES ($1, $2, $3)
      `,
        [relId, 'INSERT', oldDate],
      );

      // Créer une entrée récente
      await historyService.recordCIHistory(2, HistoryOperation.CREATE, null, { name: 'Recent CI' });

      const deletedCount = await historyService.cleanupHistory(30);

      expect(deletedCount).toBe(2); // Une de chaque table

      // Vérifier qu'il reste une entrée dans ci_history
      const ciResult = await pool.query('SELECT COUNT(*) FROM cmdb.ci_history');
      expect(parseInt(ciResult.rows[0].count)).toBe(1);

      // Vérifier qu'il n'y a plus d'entrée dans ci_rel_history
      const finalRelResult = await pool.query('SELECT COUNT(*) FROM cmdb.ci_rel_history');
      expect(parseInt(finalRelResult.rows[0].count)).toBe(0);
    });
  });
});
