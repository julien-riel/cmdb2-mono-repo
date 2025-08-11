/**
 * Tests unitaires pour les utilitaires d'historisation
 */

import {
  extractCIRelevantFields,
  extractRelationRelevantFields,
  computeDiff,
  formatHistoryData,
  isSignificantChange,
  extractCIStateForHistory,
  extractRelationStateForHistory,
} from '../../../utils/history';
import { ConfigurationItem, CIStatus, AttributeDataType } from '../../../types/ci';
import { CIRelation } from '../../../types/relations';

describe('History Utilities', () => {
  describe('extractCIRelevantFields', () => {
    it("devrait extraire les champs de base d'un CI", () => {
      const ci: ConfigurationItem = {
        ci_id: '123',
        class_id: '1',
        name: 'Test Server',
        external_key: 'SRV-001',
        status: CIStatus.APPROVED,
        env_id: '1',
        org_id: 1,
        created_at: new Date(),
        updated_at: new Date(),
        attributes: [],
      };

      const result = extractCIRelevantFields(ci);

      expect(result).toEqual({
        ci_id: '123',
        class_id: '1',
        name: 'Test Server',
        external_key: 'SRV-001',
        status: 'approved',
        env_id: '1',
        org_id: 1,
        attributes: {},
      });

      // Vérifie que les champs exclus ne sont pas présents
      expect(result.created_at).toBeUndefined();
      expect(result.updated_at).toBeUndefined();
    });

    it("devrait extraire les attributs s'ils sont présents", () => {
      const ci: ConfigurationItem = {
        ci_id: '123',
        class_id: '1',
        name: 'Test Server',
        status: CIStatus.APPROVED,
        created_at: new Date(),
        updated_at: new Date(),
        attributes: [
          {
            attr_id: '1',
            name: 'hostname',
            value: 'server01.example.com',
            data_type: AttributeDataType.STRING,
            is_multi: false,
          },
          {
            attr_id: '2',
            name: 'memory_gb',
            value: 32,
            data_type: AttributeDataType.INT,
            is_multi: false,
          },
          {
            attr_id: '3',
            name: 'tags',
            value: ['web', 'production'],
            data_type: AttributeDataType.STRING,
            is_multi: true,
          },
        ],
      };

      const result = extractCIRelevantFields(ci);

      expect(result.attributes).toEqual({
        hostname: {
          value: 'server01.example.com',
          data_type: 'string',
          is_multi: false,
        },
        memory_gb: {
          value: 32,
          data_type: 'int',
          is_multi: false,
        },
        tags: {
          value: ['web', 'production'],
          data_type: 'string',
          is_multi: true,
        },
      });
    });

    it('devrait ignorer les attributs avec valeur null ou undefined', () => {
      const ci: ConfigurationItem = {
        ci_id: '123',
        class_id: '1',
        name: 'Test Server',
        status: CIStatus.APPROVED,
        created_at: new Date(),
        updated_at: new Date(),
        attributes: [
          {
            attr_id: '1',
            name: 'hostname',
            value: 'server01.example.com',
            data_type: AttributeDataType.STRING,
            is_multi: false,
          },
          {
            attr_id: '2',
            name: 'empty_field',
            value: null,
            data_type: AttributeDataType.STRING,
            is_multi: false,
          },
          {
            attr_id: '3',
            name: 'undefined_field',
            value: undefined,
            data_type: AttributeDataType.STRING,
            is_multi: false,
          },
        ],
      };

      const result = extractCIRelevantFields(ci);

      expect(result.attributes).toEqual({
        hostname: {
          value: 'server01.example.com',
          data_type: 'string',
          is_multi: false,
        },
      });

      expect(result.attributes.empty_field).toBeUndefined();
      expect(result.attributes.undefined_field).toBeUndefined();
    });

    it('devrait gérer un CI sans attributs', () => {
      const ci: ConfigurationItem = {
        ci_id: '123',
        class_id: '1',
        name: 'Test Server',
        status: CIStatus.APPROVED,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const result = extractCIRelevantFields(ci);

      expect(result.ci_id).toBe('123');
      expect(result.attributes).toBeUndefined();
    });
  });

  describe('extractRelationRelevantFields', () => {
    it("devrait extraire les champs de base d'une relation", () => {
      const relation: CIRelation = {
        rel_id: '456',
        rel_type_id: '1',
        src_ci_id: '123',
        dst_ci_id: '124',
        status: 'active',
        valid_from: new Date('2023-01-01'),
        valid_to: new Date('2024-01-01'),
        discovered_by: 'auto_discovery',
        confidence: 0.95,
      };

      const result = extractRelationRelevantFields(relation);

      expect(result).toEqual({
        rel_id: '456',
        rel_type_id: '1',
        src_ci_id: '123',
        dst_ci_id: '124',
        status: 'active',
        valid_from: relation.valid_from,
        valid_to: relation.valid_to,
        discovered_by: 'auto_discovery',
        confidence: 0.95,
      });

      // Vérifie que les champs exclus ne sont pas présents
      expect(result.created_at).toBeUndefined();
      expect(result.updated_at).toBeUndefined();
    });

    it("devrait extraire les champs enrichis s'ils sont présents", () => {
      const relation: CIRelation = {
        rel_id: '456',
        rel_type_id: '1',
        src_ci_id: '123',
        dst_ci_id: '124',
        status: 'active',
        rel_type_name: 'runs_on',
        src_ci_name: 'App Server',
        dst_ci_name: 'Database Server',
        src_class_name: 'Server',
        dst_class_name: 'Database',
      };

      const result = extractRelationRelevantFields(relation);

      expect(result.rel_type_name).toBe('runs_on');
      expect(result.src_ci_name).toBe('App Server');
      expect(result.dst_ci_name).toBe('Database Server');
      expect(result.src_class_name).toBe('Server');
      expect(result.dst_class_name).toBe('Database');
    });

    it('devrait gérer les champs optionnels manquants', () => {
      const relation: CIRelation = {
        rel_id: '456',
        rel_type_id: '1',
        src_ci_id: '123',
        dst_ci_id: '124',
        status: 'active' as any,
      };

      const result = extractRelationRelevantFields(relation);

      expect(result.rel_id).toBe('456');
      expect(result.status).toBe('active');
      expect(result.valid_from).toBeUndefined();
      expect(result.confidence).toBeUndefined();
    });
  });

  describe('computeDiff', () => {
    it('devrait détecter les changements simples', () => {
      const oldEntity = {
        name: 'Old Name',
        status: 'planned',
        value: 100,
      };

      const newEntity = {
        name: 'New Name',
        status: 'planned',
        value: 200,
      };

      const diff = computeDiff(oldEntity, newEntity);

      expect(diff.changed_fields).toEqual(['name', 'value']);
      expect(diff.old_values).toEqual({
        name: 'Old Name',
        value: 100,
      });
      expect(diff.new_values).toEqual({
        name: 'New Name',
        value: 200,
      });
    });

    it('devrait détecter les ajouts de champs', () => {
      const oldEntity = {
        name: 'Test',
      };

      const newEntity = {
        name: 'Test',
        status: 'active',
        new_field: 'added',
      };

      const diff = computeDiff(oldEntity, newEntity);

      expect(diff.changed_fields).toEqual(['status', 'new_field']);
      expect(diff.old_values.status).toBeUndefined();
      expect(diff.new_values.status).toBe('active');
      expect(diff.new_values.new_field).toBe('added');
    });

    it('devrait détecter les suppressions de champs', () => {
      const oldEntity = {
        name: 'Test',
        status: 'active',
        to_remove: 'will be removed',
      };

      const newEntity = {
        name: 'Test',
      };

      const diff = computeDiff(oldEntity, newEntity);

      expect(diff.changed_fields).toEqual(['status', 'to_remove']);
      expect(diff.old_values.status).toBe('active');
      expect(diff.old_values.to_remove).toBe('will be removed');
      expect(diff.new_values.status).toBeUndefined();
      expect(diff.new_values.to_remove).toBeUndefined();
    });

    it('devrait faire une comparaison profonde pour les objets', () => {
      const oldEntity = {
        config: {
          host: 'localhost',
          port: 8080,
          features: ['auth', 'cache'],
        },
      };

      const newEntity = {
        config: {
          host: 'example.com',
          port: 8080,
          features: ['auth', 'cache', 'logging'],
        },
      };

      const diff = computeDiff(oldEntity, newEntity);

      expect(diff.changed_fields).toEqual(['config']);
      expect(diff.old_values.config).toEqual({
        host: 'localhost',
        port: 8080,
        features: ['auth', 'cache'],
      });
      expect(diff.new_values.config).toEqual({
        host: 'example.com',
        port: 8080,
        features: ['auth', 'cache', 'logging'],
      });
    });

    it('devrait retourner vide si aucun changement', () => {
      const entity = {
        name: 'Same',
        status: 'active',
        config: { port: 8080 },
      };

      const diff = computeDiff(entity, entity);

      expect(diff.changed_fields).toEqual([]);
      expect(diff.old_values).toEqual({});
      expect(diff.new_values).toEqual({});
    });

    it('devrait gérer les valeurs null et undefined', () => {
      const oldEntity = {
        name: 'Test',
        optional_field: null,
        another_field: undefined,
      };

      const newEntity = {
        name: 'Test',
        optional_field: 'now has value',
        another_field: null,
      };

      const diff = computeDiff(oldEntity, newEntity);

      expect(diff.changed_fields).toEqual(['optional_field', 'another_field']);
      expect(diff.old_values.optional_field).toBeNull();
      expect(diff.old_values.another_field).toBeUndefined();
      expect(diff.new_values.optional_field).toBe('now has value');
      expect(diff.new_values.another_field).toBeNull();
    });
  });

  describe('formatHistoryData', () => {
    it('devrait nettoyer les valeurs undefined', () => {
      const data = {
        name: 'Test',
        valid_field: 'keep this',
        undefined_field: undefined,
        null_field: null,
        nested: {
          keep: 'this',
          remove: undefined,
        },
      };

      const result = formatHistoryData(data);

      expect(result).toEqual({
        name: 'Test',
        valid_field: 'keep this',
        undefined_field: null, // undefined devient null après JSON.stringify
        null_field: null,
        nested: {
          keep: 'this',
          remove: null,
        },
      });
    });

    it('devrait retourner null pour une entrée null', () => {
      const result = formatHistoryData(null);
      expect(result).toBeNull();
    });

    it('devrait retourner null pour undefined', () => {
      const result = formatHistoryData(undefined);
      expect(result).toBeNull();
    });

    it('devrait préserver les autres types de données', () => {
      const data = {
        string_field: 'text',
        number_field: 42,
        bool_field: true,
        array_field: [1, 2, 3],
        date_field: new Date('2023-01-01T00:00:00.000Z'),
      };

      const result = formatHistoryData(data);

      expect(result.string_field).toBe('text');
      expect(result.number_field).toBe(42);
      expect(result.bool_field).toBe(true);
      expect(result.array_field).toEqual([1, 2, 3]);
      expect(result.date_field).toBe('2023-01-01T00:00:00.000Z'); // Date devient string
    });
  });

  describe('isSignificantChange', () => {
    it('devrait considérer les changements métier comme significatifs', () => {
      const changedFields = ['name', 'status', 'class_id'];
      const result = isSignificantChange(changedFields);
      expect(result).toBe(true);
    });

    it('devrait ignorer seulement les changements techniques', () => {
      const changedFields = ['created_at', 'updated_at'];
      const result = isSignificantChange(changedFields);
      expect(result).toBe(false);
    });

    it('devrait considérer les changements mixtes comme significatifs', () => {
      const changedFields = ['name', 'created_at', 'status'];
      const result = isSignificantChange(changedFields);
      expect(result).toBe(true);
    });

    it('devrait retourner false pour une liste vide', () => {
      const result = isSignificantChange([]);
      expect(result).toBe(false);
    });
  });

  describe('extractCIStateForHistory', () => {
    it("devrait extraire et formater l'état d'un CI", () => {
      const ci: ConfigurationItem = {
        ci_id: '123',
        class_id: '1',
        name: 'Test Server',
        status: CIStatus.APPROVED,
        created_at: new Date(),
        updated_at: new Date(),
        attributes: [
          {
            attr_id: '1',
            name: 'hostname',
            value: 'server01.example.com',
            data_type: AttributeDataType.STRING,
            is_multi: false,
          },
        ],
      };

      const result = extractCIStateForHistory(ci);

      expect(result).toBeDefined();
      expect(result.ci_id).toBe('123');
      expect(result.name).toBe('Test Server');
      expect(result.created_at).toBeUndefined(); // Exclu
      expect(result.attributes.hostname).toBeDefined();
    });

    it('devrait retourner null pour un CI null', () => {
      const result = extractCIStateForHistory(null);
      expect(result).toBeNull();
    });
  });

  describe('extractRelationStateForHistory', () => {
    it("devrait extraire et formater l'état d'une relation", () => {
      const relation: CIRelation = {
        rel_id: '456',
        rel_type_id: '1',
        src_ci_id: '123',
        dst_ci_id: '124',
        status: 'active',
        confidence: 0.9,
      };

      const result = extractRelationStateForHistory(relation);

      expect(result).toBeDefined();
      expect(result.rel_id).toBe('456');
      expect(result.status).toBe('active');
      expect(result.confidence).toBe(0.9);
      expect(result.created_at).toBeUndefined(); // Exclu
    });

    it('devrait retourner null pour une relation null', () => {
      const result = extractRelationStateForHistory(null);
      expect(result).toBeNull();
    });
  });
});
