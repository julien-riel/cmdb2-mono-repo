/**
 * Tests unitaires pour AliasService
 */

import { AliasService } from '../../../ire/services/AliasService';
import { CIIdentifierModel } from '../../../ire/models/CIIdentifierModel';
import { IREEventModel } from '../../../ire/models/IREEventModel';
import { database } from '../../../config/database';
import { setupTestDatabase, cleanupTestDatabase } from '../../setup';
import { CIIdentifierCreateRequest } from '../../../ire/types/identity';
import { IREEventType } from '../../../ire/types/events';

describe('AliasService', () => {
  let aliasService: AliasService;
  let identifierModel: CIIdentifierModel;
  let eventModel: IREEventModel;
  let testCIId: number;
  let testRuleId: number;

  beforeAll(async () => {
    await setupTestDatabase();
    aliasService = new AliasService(database);
    identifierModel = new CIIdentifierModel(database);
    eventModel = new IREEventModel(database);

    // Créer des données de test
    testCIId = 1; // ID fictif pour les tests
    testRuleId = 1; // ID fictif pour les tests
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  afterEach(async () => {
    // Nettoyer les données de test après chaque test
    const pool = database.getPool();
    await pool.query('DELETE FROM cmdb.ci_identifier WHERE ci_id = $1', [testCIId]);
    await pool.query('DELETE FROM cmdb.ire_event WHERE ci_id = $1', [testCIId]);
  });

  describe('registerIdentifier', () => {
    
    it('should successfully register a new identifier', async () => {
      const request: CIIdentifierCreateRequest = {
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'TEST-SERIAL-001',
        normalized_value: 'TESTSERIAL001',
        source_data: { serial_number: 'TEST-SERIAL-001' }
      };

      const context = {
        source: 'test',
        user: 'testuser',
        request_id: 'test-req-001'
      };

      const result = await aliasService.registerIdentifier(request, context);

      expect(result).toBeDefined();
      expect(result.ci_id).toBe(testCIId);
      expect(result.rule_id).toBe(testRuleId);
      expect(result.identifier_value).toBe('TEST-SERIAL-001');
      expect(result.normalized_value).toBe('TESTSERIAL001');
      expect(result.is_active).toBe(true);

      // Vérifier que l'événement a été créé
      const events = await eventModel.findByCIId(testCIId);
      expect(events).toHaveLength(1);
      expect(events[0].event_type).toBe(IREEventType.IDENTIFIER_REGISTERED);
      expect(events[0].source).toBe('test');
    });

    it('should handle transaction rollback on error', async () => {
      const request: CIIdentifierCreateRequest = {
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'TEST-SERIAL-002',
        normalized_value: 'TESTSERIAL002',
        source_data: { serial_number: 'TEST-SERIAL-002' }
      };

      // Simuler une erreur en passant des données invalides
      const invalidRequest = {
        ...request,
        ci_id: null as any // Force une erreur
      };

      await expect(
        aliasService.registerIdentifier(invalidRequest)
      ).rejects.toThrow();

      // Vérifier qu'aucun identifiant n'a été créé
      const identifiers = await identifierModel.findByCIId(testCIId);
      expect(identifiers).toHaveLength(0);
    });
  });

  describe('updateIdentifier', () => {
    
    it('should successfully update an existing identifier', async () => {
      // Créer un identifiant de test
      const createRequest: CIIdentifierCreateRequest = {
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'ORIGINAL-VALUE',
        normalized_value: 'ORIGINALVALUE',
        source_data: { serial_number: 'ORIGINAL-VALUE' }
      };

      const created = await aliasService.registerIdentifier(createRequest);

      // Mettre à jour l'identifiant
      const updates = {
        identifier_value: 'UPDATED-VALUE',
        normalized_value: 'UPDATEDVALUE',
        source_data: { serial_number: 'UPDATED-VALUE', hostname: 'updated-host' }
      };

      const context = {
        source: 'test-update',
        user: 'testuser',
        request_id: 'test-update-001'
      };

      const updated = await aliasService.updateIdentifier(created.identifier_id, updates, context);

      expect(updated.identifier_value).toBe('UPDATED-VALUE');
      expect(updated.normalized_value).toBe('UPDATEDVALUE');
      expect(updated.source_data).toEqual(updates.source_data);

      // Vérifier l'événement de mise à jour
      const events = await eventModel.findByCIId(testCIId);
      const updateEvent = events.find(e => e.event_type === IREEventType.IDENTIFIER_UPDATED);
      expect(updateEvent).toBeDefined();
      expect(updateEvent!.context.previous_values).toBeDefined();
    });

    it('should throw error for non-existent identifier', async () => {
      await expect(
        aliasService.updateIdentifier(99999, { identifier_value: 'NEW-VALUE' })
      ).rejects.toThrow('Identifier 99999 not found');
    });
  });

  describe('deactivateIdentifier', () => {
    
    it('should successfully deactivate an identifier', async () => {
      // Créer un identifiant de test
      const createRequest: CIIdentifierCreateRequest = {
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'TO-DEACTIVATE',
        normalized_value: 'TODEACTIVATE',
        source_data: { serial_number: 'TO-DEACTIVATE' }
      };

      const created = await aliasService.registerIdentifier(createRequest);
      expect(created.is_active).toBe(true);

      // Désactiver l'identifiant
      const context = {
        source: 'test-deactivation',
        user: 'testuser',
        request_id: 'test-deact-001'
      };

      const deactivated = await aliasService.deactivateIdentifier(
        created.identifier_id,
        'Test deactivation',
        context
      );

      expect(deactivated.is_active).toBe(false);
      expect(deactivated.deactivated_at).toBeDefined();

      // Vérifier l'événement de désactivation
      const events = await eventModel.findByCIId(testCIId);
      const deactivationEvent = events.find(e => e.event_type === IREEventType.IDENTIFIER_DEACTIVATED);
      expect(deactivationEvent).toBeDefined();
      expect(deactivationEvent!.context.reason).toBe('Test deactivation');
    });

    it('should throw error when deactivating already inactive identifier', async () => {
      // Créer et désactiver un identifiant
      const createRequest: CIIdentifierCreateRequest = {
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'ALREADY-INACTIVE',
        normalized_value: 'ALREADYINACTIVE',
        source_data: { serial_number: 'ALREADY-INACTIVE' }
      };

      const created = await aliasService.registerIdentifier(createRequest);
      await aliasService.deactivateIdentifier(created.identifier_id, 'First deactivation');

      // Tenter de désactiver à nouveau
      await expect(
        aliasService.deactivateIdentifier(created.identifier_id, 'Second deactivation')
      ).rejects.toThrow(`Identifier ${created.identifier_id} is already inactive`);
    });
  });

  describe('consolidateIdentifiers', () => {
    
    it('should create new identifiers and deactivate old ones', async () => {
      // Créer des identifiants existants
      const existing1: CIIdentifierCreateRequest = {
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'OLD-ID-1',
        normalized_value: 'OLDID1',
        source_data: { serial_number: 'OLD-ID-1' }
      };

      const existing2: CIIdentifierCreateRequest = {
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'KEEP-ID-1',
        normalized_value: 'KEEPID1',
        source_data: { serial_number: 'KEEP-ID-1' }
      };

      await aliasService.registerIdentifier(existing1);
      await aliasService.registerIdentifier(existing2);

      // Consolider avec une nouvelle liste
      const newIdentifiers: CIIdentifierCreateRequest[] = [
        {
          ci_id: testCIId,
          rule_id: testRuleId,
          identifier_value: 'KEEP-ID-1', // Identique à existing2
          normalized_value: 'KEEPID1',
          source_data: { serial_number: 'KEEP-ID-1' }
        },
        {
          ci_id: testCIId,
          rule_id: testRuleId,
          identifier_value: 'NEW-ID-1',
          normalized_value: 'NEWID1',
          source_data: { serial_number: 'NEW-ID-1' }
        }
      ];

      const context = {
        source: 'test-consolidation',
        user: 'testuser',
        request_id: 'test-cons-001'
      };

      const result = await aliasService.consolidateIdentifiers(testCIId, newIdentifiers, context);

      expect(result.created).toHaveLength(1);
      expect(result.created[0].identifier_value).toBe('NEW-ID-1');
      
      expect(result.unchanged).toHaveLength(1);
      expect(result.unchanged[0].identifier_value).toBe('KEEP-ID-1');
      
      expect(result.deactivated).toHaveLength(1);
      expect(result.deactivated[0].identifier_value).toBe('OLD-ID-1');
      expect(result.deactivated[0].is_active).toBe(false);
    });
  });

  describe('findBy methods', () => {
    
    beforeEach(async () => {
      // Créer des identifiants de test
      const identifiers = [
        {
          ci_id: testCIId,
          rule_id: testRuleId,
          identifier_value: 'FIND-TEST-1',
          normalized_value: 'FINDTEST1',
          source_data: { serial_number: 'FIND-TEST-1' }
        },
        {
          ci_id: testCIId,
          rule_id: testRuleId + 1,
          identifier_value: 'FIND-TEST-2',
          normalized_value: 'FINDTEST2',
          source_data: { hostname: 'find-test-2' }
        }
      ];

      for (const id of identifiers) {
        await aliasService.registerIdentifier(id);
      }
    });

    it('should find identifiers by CI ID', async () => {
      const identifiers = await aliasService.findByCIId(testCIId, true);
      
      expect(identifiers).toHaveLength(2);
      expect(identifiers.every(id => id.ci_id === testCIId)).toBe(true);
      expect(identifiers.every(id => id.is_active)).toBe(true);
    });

    it('should find identifiers by rule ID', async () => {
      const identifiers = await aliasService.findByRuleId(testRuleId, true);
      
      expect(identifiers.length).toBeGreaterThanOrEqual(1);
      expect(identifiers.every(id => id.rule_id === testRuleId)).toBe(true);
      expect(identifiers.every(id => id.is_active)).toBe(true);
    });

    it('should find identifiers by historical value', async () => {
      const identifiers = await aliasService.findByHistoricalValue('FIND-TEST-1');
      
      expect(identifiers.length).toBeGreaterThanOrEqual(1);
      expect(identifiers.some(id => id.identifier_value === 'FIND-TEST-1')).toBe(true);
    });
  });

  describe('getIdentifierStats', () => {
    
    it('should return correct statistics for CI identifiers', async () => {
      // Créer des identifiants de test
      await aliasService.registerIdentifier({
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'STATS-1',
        normalized_value: 'STATS1',
        source_data: { serial: 'STATS-1' }
      });

      const created2 = await aliasService.registerIdentifier({
        ci_id: testCIId,
        rule_id: testRuleId,
        identifier_value: 'STATS-2',
        normalized_value: 'STATS2',
        source_data: { serial: 'STATS-2' }
      });

      // Désactiver un identifiant
      await aliasService.deactivateIdentifier(created2.identifier_id, 'Test stats');

      const stats = await aliasService.getIdentifierStats(testCIId);

      expect(stats.total).toBe(2);
      expect(stats.active).toBe(1);
      expect(stats.inactive).toBe(1);
      expect(stats.by_rule).toHaveLength(1);
      expect(stats.by_rule[0].rule_id).toBe(testRuleId);
      expect(stats.by_rule[0].count).toBe(2);
      expect(stats.by_rule[0].active_count).toBe(1);
    });
  });
});