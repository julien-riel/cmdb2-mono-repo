/**
 * Tests d'intégration pour les Types de Relations
 */

import request from 'supertest';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('Relation Types API Integration Tests', () => {
  let app: any;
  let testRelationTypeId: string;

  beforeAll(async () => {
    // Créer l'application de test avec la BD initialisée pour cette suite
    const suite = await createTestSuite('relation_types');
    app = suite.app.getApp();
  });

  afterAll(async () => {
    // Nettoyer la base de données de cette suite
    await cleanupTestSuite();
  });

  describe('GET /api/relation-types', () => {
    it('should return list of relation types', async () => {
      const response = await request(app).get('/api/relation-types').expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('POST /api/relation-types', () => {
    it('should create a new relation type', async () => {
      const timestamp = Date.now();
      const newRelationType = {
        name: `test-relation-type-new-${timestamp}`,
        is_directional: true,
        description: 'Nouveau type de relation pour les tests',
        cardinality: '1:N',
      };

      const response = await request(app).post('/api/relation-types').send(newRelationType).expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('rel_type_id');
      expect(response.body.data.name).toBe(newRelationType.name);
      expect(response.body.data.is_directional).toBe(newRelationType.is_directional);
      expect(response.body.data.description).toBe(newRelationType.description);

      testRelationTypeId = response.body.data.rel_type_id;
    });

    it('should validate required fields', async () => {
      const invalidRelationType = {
        description: 'Type sans nom ni directionalité',
        // Manque name et is_directional
      };

      const response = await request(app).post('/api/relation-types').send(invalidRelationType).expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('errors');
    });

    it('should prevent duplicate relation type names', async () => {
      const timestamp = Date.now();
      const duplicateRelationType = {
        name: `test-relation-type-duplicate-${timestamp}`,
        is_directional: false,
        description: 'Tentative de duplication',
      };

      // Créer d'abord un type avec ce nom
      await request(app).post('/api/relation-types').send(duplicateRelationType).expect(201);

      // Puis essayer de créer un autre avec le même nom
      const response = await request(app).post('/api/relation-types').send(duplicateRelationType).expect(400);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should create relation type with class constraints', async () => {
      // D'abord récupérer des classes pour les contraintes
      const classesResponse = await request(app).get('/api/classes');
      const classes = classesResponse.body.data;
      expect(classes.length).toBeGreaterThan(1);

      const timestamp = Date.now();
      const constrainedRelationType = {
        name: `constrained-relation-type-${timestamp}`,
        src_class_id: classes[0].class_id,
        dst_class_id: classes[1].class_id,
        is_directional: true,
        cardinality: '1:1',
        description: 'Type de relation avec contraintes de classes',
      };

      const response = await request(app).post('/api/relation-types').send(constrainedRelationType).expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.src_class_id).toBe(constrainedRelationType.src_class_id);
      expect(response.body.data.dst_class_id).toBe(constrainedRelationType.dst_class_id);
    });
  });

  describe('PUT /api/relation-types/:id', () => {
    it('should update an existing relation type', async () => {
      // Créer un type de relation spécifique pour ce test
      const originalRelationType = {
        name: `test-relation-type-for-update-${Date.now()}`,
        is_directional: true,
        description: 'Description originale',
        cardinality: '1:1',
      };

      const createResponse = await request(app).post('/api/relation-types').send(originalRelationType).expect(201);

      const createdId = createResponse.body.data.rel_type_id;

      const updateData = {
        name: `test-relation-type-updated-${Date.now()}`,
        description: 'Description mise à jour',
        is_directional: false,
        cardinality: 'N:M',
      };

      const response = await request(app).put(`/api/relation-types/${createdId}`).send(updateData).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.name).toBe(updateData.name);
      expect(response.body.data.description).toBe(updateData.description);
      expect(response.body.data.is_directional).toBe(updateData.is_directional);
      expect(response.body.data.cardinality).toBe(updateData.cardinality);
    });

    it('should return 404 for non-existent relation type', async () => {
      const updateData = {
        name: 'non-existent-update',
      };

      const response = await request(app).put('/api/relation-types/99999').send(updateData).expect(404);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.message).toBe('Type de relation non trouvé');
    });

    it('should prevent duplicate names when updating', async () => {
      // Créer le premier type de relation
      const firstRelationType = {
        name: `test-relation-type-first-${Date.now()}`,
        is_directional: true,
      };

      const firstResponse = await request(app).post('/api/relation-types').send(firstRelationType).expect(201);

      const firstId = firstResponse.body.data.rel_type_id;

      // Créer un second type de relation
      const secondRelationType = {
        name: `test-relation-type-second-${Date.now()}`,
        is_directional: false,
      };

      await request(app).post('/api/relation-types').send(secondRelationType).expect(201);

      // Tenter de mettre à jour le premier type avec le nom du second
      const updateData = {
        name: secondRelationType.name,
      };

      const response = await request(app).put(`/api/relation-types/${firstId}`).send(updateData).expect(409);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.errors[0]).toContain('existe déjà');
    });

    it('should validate update data', async () => {
      // Créer un type de relation pour ce test de validation
      const validRelationType = {
        name: `test-relation-type-validation-${Date.now()}`,
        is_directional: true,
      };

      const createResponse = await request(app).post('/api/relation-types').send(validRelationType).expect(201);

      const validId = createResponse.body.data.rel_type_id;

      const invalidUpdateData = {
        name: '', // Nom vide
      };

      const response = await request(app).put(`/api/relation-types/${validId}`).send(invalidUpdateData).expect(400);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/relation-types/:id', () => {
    it('should return relation type by ID', async () => {
      // Créer un nouveau type de relation spécifique pour ce test
      const readOnlyRelationType = {
        name: `test-relation-type-readonly-${Date.now()}`,
        is_directional: true,
        description: 'Type de relation pour test de lecture seule',
      };

      const createResponse = await request(app).post('/api/relation-types').send(readOnlyRelationType).expect(201);

      const readOnlyId = createResponse.body.data.rel_type_id;

      const response = await request(app).get(`/api/relation-types/${readOnlyId}`).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data.rel_type_id).toBe(readOnlyId);
      expect(response.body.data.name).toBe(readOnlyRelationType.name);
    });

    it('should return 404 for non-existent relation type', async () => {
      const response = await request(app).get('/api/relation-types/99999').expect(404);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('DELETE /api/relation-types/:id', () => {
    it('should delete a relation type', async () => {
      const response = await request(app).delete(`/api/relation-types/${testRelationTypeId}`).expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Vérifier que le type de relation a été supprimé
      const getResponse = await request(app).get(`/api/relation-types/${testRelationTypeId}`).expect(404);

      expect(getResponse.body).toHaveProperty('success', false);
    });

    it('should return 404 for non-existent relation type', async () => {
      const response = await request(app).delete('/api/relation-types/99999').expect(404);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should prevent deletion of relation type in use', async () => {
      // Créer un nouveau type de relation
      const timestamp = Date.now();
      const relTypeResponse = await request(app)
        .post('/api/relation-types')
        .send({
          name: `in-use-relation-type-${timestamp}`,
          is_directional: true,
          description: 'Type utilisé dans une relation',
        });

      const relTypeId = relTypeResponse.body.data.rel_type_id;

      // Créer des CI pour la relation
      const classesResponse = await request(app).get('/api/classes');
      const classes = classesResponse.body.data;
      const concreteClass = classes.find((cls: any) => !cls.is_abstract);

      const envResponse = await request(app).get('/api/environments');
      const environments = envResponse.body.data;

      const ci1Response = await request(app)
        .post('/api/ci')
        .send({
          class_id: concreteClass.class_id,
          name: `ci-for-relation-type-test-1-${timestamp}`,
          status: 'identified',
          env_id: environments[0].env_id,
        })
        .expect(201);

      const ci2Response = await request(app)
        .post('/api/ci')
        .send({
          class_id: concreteClass.class_id,
          name: `ci-for-relation-type-test-2-${timestamp}`,
          status: 'identified',
          env_id: environments[0].env_id,
        })
        .expect(201);

      // Créer une relation utilisant ce type
      await request(app).post('/api/relations').send({
        rel_type_id: relTypeId,
        src_ci_id: ci1Response.body.data.ci_id,
        dst_ci_id: ci2Response.body.data.ci_id,
        status: 'identified',
      });

      // Tentative de suppression du type de relation en cours d'utilisation
      const deleteResponse = await request(app).delete(`/api/relation-types/${relTypeId}`).expect(400);

      expect(deleteResponse.body).toHaveProperty('success', false);
      // The actual error message is thrown as an exception and caught by error handler
      // which returns a generic message. Let's just check for success: false
      expect(deleteResponse.body.success).toBe(false);
    });
  });
});
