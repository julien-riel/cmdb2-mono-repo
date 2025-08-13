/**
 * Tests d'intégration pour l'API IRE Upsert
 */

import request from 'supertest';
import { app } from '../../../app';
import { database } from '../../../config/database';
import { setupTestDatabase, cleanupTestDatabase, getTestJWTToken } from '../../setup';
import { IREIdentityRuleModel } from '../../../ire/models/IREIdentityRuleModel';
import { CIIdentifierModel } from '../../../ire/models/CIIdentifierModel';
import { CIService } from '../../../services/CIService';

describe('IRE Upsert API Integration Tests', () => {
  let jwtToken: string;
  let testClassId: number;
  let identityRuleModel: IREIdentityRuleModel;
  let identifierModel: CIIdentifierModel;

  beforeAll(async () => {
    await setupTestDatabase();
    jwtToken = getTestJWTToken();
    identityRuleModel = new IREIdentityRuleModel(database);
    identifierModel = new CIIdentifierModel(database);

    // Créer une classe de test
    const testClass = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${jwtToken}`)
      .send({
        name: 'TestServer',
        description: 'Test server class for IRE',
        is_abstract: false
      });
    
    testClassId = testClass.body.data.class_id;

    // Créer une règle d'identification de test
    await identityRuleModel.create({
      class_id: testClassId,
      name: 'Server Serial Rule',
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
      description: 'Identify servers by serial number'
    });
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('POST /api/ire/upsert', () => {
    
    describe('Success Cases', () => {
      
      it('should create a new CI when no match is found', async () => {
        const upsertRequest = {
          class_id: testClassId,
          name: 'TestServer001',
          attributes: {
            serial_number: 'SN12345678',
            hostname: 'test-server-001'
          },
          source: 'test'
        };

        const response = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send(upsertRequest);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toBeDefined();
        
        const result = response.body.data;
        expect(result.ci_info.is_new).toBe(true);
        expect(result.ci_info.name).toBe('TestServer001');
        expect(result.identifiers).toHaveLength(1);
        expect(result.identifiers[0].is_new).toBe(true);
        expect(result.identifiers[0].identifier_value).toBe('SN12345678');
        expect(result.identifiers[0].normalized_value).toBe('SN12345678');
      });

      it('should find and update existing CI on second upsert with same serial', async () => {
        const firstUpsert = {
          class_id: testClassId,
          name: 'TestServer002',
          attributes: {
            serial_number: 'SN87654321',
            hostname: 'test-server-002'
          },
          source: 'test'
        };

        // Premier upsert
        const firstResponse = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send(firstUpsert);
        
        expect(firstResponse.status).toBe(200);
        const firstResult = firstResponse.body.data;
        const ciId = firstResult.ci_info.ci_id;

        // Second upsert avec même serial mais nom différent
        const secondUpsert = {
          class_id: testClassId,
          name: 'TestServer002-Updated',
          attributes: {
            serial_number: 'SN87654321', // Même serial
            hostname: 'test-server-002-updated'
          },
          source: 'test'
        };

        const secondResponse = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send(secondUpsert);

        expect(secondResponse.status).toBe(200);
        const secondResult = secondResponse.body.data;
        
        expect(secondResult.ci_info.is_new).toBe(false);
        expect(secondResult.ci_info.ci_id).toBe(ciId);
        expect(secondResult.ci_info.name).toBe('TestServer002-Updated');
        expect(secondResult.identifiers[0].is_new).toBe(false);
      });

      it('should handle dry_run mode correctly', async () => {
        const upsertRequest = {
          class_id: testClassId,
          name: 'DryRunServer',
          attributes: {
            serial_number: 'DRYRUN123',
            hostname: 'dry-run-server'
          },
          source: 'test',
          dry_run: true
        };

        const response = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send(upsertRequest);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        
        const result = response.body.data;
        expect(result.dry_run_mode).toBe(true);
        expect(result.ci_info.ci_id).toBe(-1); // Fictional ID in dry-run
        
        // Vérifier qu'aucun CI n'a été créé
        const cis = await CIService.getAll({ name: 'DryRunServer' });
        expect(cis.data.length).toBe(0);
      });

      it('should handle scoped identification correctly', async () => {
        // Créer une règle avec scope
        await identityRuleModel.create({
          class_id: testClassId,
          name: 'Scoped Server Rule',
          priority: 2,
          is_active: true,
          attributes: ['hostname'],
          normalizers: {
            hostname: {
              type: 'fqdn',
              options: { case: 'lower', trim: true }
            }
          },
          scope: 'environment',
          scope_value: 'production',
          description: 'Identify servers by hostname in production environment'
        });

        const upsertRequest = {
          class_id: testClassId,
          name: 'ScopedServer',
          attributes: {
            hostname: 'scoped-server.prod.local',
            serial_number: 'SCOPED123'
          },
          scope: 'environment',
          scope_value: 'production',
          source: 'test'
        };

        const response = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send(upsertRequest);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });
    });

    describe('Validation Cases', () => {
      
      it('should reject request without class_id', async () => {
        const response = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send({
            attributes: { serial_number: 'TEST123' }
          });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.errors).toBeDefined();
      });

      it('should reject request without attributes', async () => {
        const response = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send({
            class_id: testClassId
          });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
      });

      it('should reject request with empty attributes', async () => {
        const response = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send({
            class_id: testClassId,
            attributes: {}
          });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
      });

      it('should reject request with invalid scope', async () => {
        const response = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send({
            class_id: testClassId,
            attributes: { serial_number: 'TEST123' },
            scope: 'invalid_scope'
          });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
      });
    });

    describe('Error Cases', () => {
      
      it('should handle non-existent class_id gracefully', async () => {
        const response = await request(app)
          .post('/api/ire/upsert')
          .set('Authorization', `Bearer ${jwtToken}`)
          .send({
            class_id: 99999,
            attributes: { serial_number: 'NONEXISTENT' }
          });

        expect(response.status).toBe(500);
        expect(response.body.success).toBe(false);
        expect(response.body.errors).toBeDefined();
      });

      it('should handle missing authentication', async () => {
        const response = await request(app)
          .post('/api/ire/upsert')
          .send({
            class_id: testClassId,
            attributes: { serial_number: 'UNAUTH' }
          });

        expect(response.status).toBe(401);
      });
    });
  });

  describe('POST /api/ire/validate', () => {
    
    it('should validate attributes and return applicable rules', async () => {
      const validateRequest = {
        class_id: testClassId,
        attributes: {
          serial_number: 'VALIDATE123',
          hostname: 'validate-server'
        }
      };

      const response = await request(app)
        .post('/api/ire/validate')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send(validateRequest);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      
      const result = response.body.data;
      expect(result.applicable_rules).toBeDefined();
      expect(Array.isArray(result.applicable_rules)).toBe(true);
      expect(result.applicable_rules.length).toBeGreaterThan(0);
      
      // Au moins une règle devrait être applicable (celle avec serial_number)
      const applicableRule = result.applicable_rules.find((rule: any) => rule.can_apply);
      expect(applicableRule).toBeDefined();
    });

    it('should identify missing attributes for rules', async () => {
      const validateRequest = {
        class_id: testClassId,
        attributes: {
          hostname: 'incomplete-server'
          // Manque serial_number
        }
      };

      const response = await request(app)
        .post('/api/ire/validate')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send(validateRequest);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      
      const result = response.body.data;
      expect(result.success).toBe(false);
      
      // Devrait avoir des règles avec des attributs manquants
      const ruleWithMissingAttrs = result.applicable_rules.find(
        (rule: any) => rule.missing_attributes.length > 0
      );
      expect(ruleWithMissingAttrs).toBeDefined();
      expect(ruleWithMissingAttrs.missing_attributes).toContain('serial_number');
    });
  });
});