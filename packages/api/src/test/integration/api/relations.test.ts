/**
 * Tests d'intégration pour les Relations
 */

import request from 'supertest';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('Relations API Integration Tests', () => {
  let app: any;

  beforeAll(async () => {
    // Créer l'application de test avec la BD initialisée pour cette suite
    const suite = await createTestSuite('relations');
    app = suite.app.getApp();
  });

  afterAll(async () => {
    // Nettoyer la base de données de cette suite
    await cleanupTestSuite();
  });

  // Fonction helper pour créer un CI de test
  async function createTestCI(name?: string): Promise<string> {
    const classesResponse = await request(app).get('/api/classes');
    const classes = classesResponse.body.data;
    const concreteClass = classes.find((cls: any) => !cls.is_abstract);

    const envResponse = await request(app).get('/api/environments');
    const environments = envResponse.body.data;

    const timestamp = Date.now();
    const ciName = name || `test-ci-relations-${timestamp}-${Math.random().toString(36).substr(2, 9)}`;

    const ciResponse = await request(app)
      .post('/api/ci')
      .send({
        class_id: concreteClass.class_id,
        name: ciName,
        external_key: `rel-test-${timestamp}-${Math.random().toString(36).substr(2, 9)}`,
        status: 'identified',
        env_id: environments[0].env_id,
      });

    if (ciResponse.status !== 201) {
      throw new Error(`Failed to create test CI: ${JSON.stringify(ciResponse.body)}`);
    }

    return ciResponse.body.data.ci_id;
  }

  // Fonction helper pour créer un type de relation de test
  async function createTestRelationType(): Promise<string> {
    const timestamp = Date.now();
    const relTypeResponse = await request(app)
      .post('/api/relation-types')
      .send({
        name: `test-relation-type-${timestamp}-${Math.random().toString(36).substr(2, 9)}`,
        is_directional: true,
        description: 'Type de relation pour les tests',
      });

    if (relTypeResponse.status !== 201) {
      throw new Error(`Failed to create test relation type: ${JSON.stringify(relTypeResponse.body)}`);
    }

    return relTypeResponse.body.data.rel_type_id;
  }

  // Fonction helper pour créer une relation de test
  async function createTestRelation(): Promise<{
    relationId: string;
    ciId1: string;
    ciId2: string;
    relTypeId: string;
  }> {
    const ciId1 = await createTestCI();
    const ciId2 = await createTestCI();
    const relTypeId = await createTestRelationType();

    // Vérifier que les CIs existent avant de créer la relation
    const ci1Check = await request(app).get(`/api/ci/${ciId1}`);
    const ci2Check = await request(app).get(`/api/ci/${ciId2}`);

    if (ci1Check.status !== 200 || ci2Check.status !== 200) {
      throw new Error(
        `CIs not found before creating relation: CI1 status=${ci1Check.status}, CI2 status=${ci2Check.status}`,
      );
    }

    const relationResponse = await request(app).post('/api/relations').send({
      rel_type_id: relTypeId,
      src_ci_id: ciId1,
      dst_ci_id: ciId2,
      status: 'identified',
      confidence: 0.9,
    });

    if (relationResponse.status !== 201) {
      throw new Error(
        `Failed to create test relation: ${JSON.stringify(relationResponse.body)}. CI1=${ciId1}, CI2=${ciId2}, RelType=${relTypeId}`,
      );
    }

    return {
      relationId: relationResponse.body.data.rel_id,
      ciId1,
      ciId2,
      relTypeId,
    };
  }

  describe('GET /api/relations', () => {
    it('should return empty relations list initially', async () => {
      const response = await request(app).get('/api/relations').expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should support pagination parameters', async () => {
      const response = await request(app).get('/api/relations?page=1&limit=10').expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should support filtering by rel_type_id', async () => {
      const relTypeId = await createTestRelationType();

      const response = await request(app).get(`/api/relations?rel_type_id=${relTypeId}`).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should support pagination with limit and offset', async () => {
      // Créer quelques relations pour tester la pagination
      const relationIds: string[] = [];
      for (let i = 0; i < 3; i++) {
        const relation = await createTestRelation();
        relationIds.push(relation.relationId);
      }

      // Test avec limit basique
      const limitResponse = await request(app).get('/api/relations?limit=10').expect(200);
      expect(limitResponse.body).toHaveProperty('success', true);
      expect(limitResponse.body).toHaveProperty('data');
      expect(limitResponse.body).toHaveProperty('meta');
      expect(limitResponse.body.meta).toHaveProperty('limit', 10);
      expect(limitResponse.body.meta).toHaveProperty('page', 1);
      
      // Test de pagination avec page paramètre 
      const page1Response = await request(app).get('/api/relations?limit=5&page=1').expect(200);
      expect(page1Response.body.meta).toHaveProperty('limit', 5);
      expect(page1Response.body.meta).toHaveProperty('page', 1);
      
      // Test avec offset
      const offsetResponse = await request(app).get('/api/relations?limit=5&offset=0').expect(200);
      expect(offsetResponse.body.meta).toHaveProperty('limit', 5);
      expect(offsetResponse.body.meta).toHaveProperty('page', 1);
    });

    it('should return correct pagination metadata', async () => {
      // Créer des relations de test
      for (let i = 0; i < 3; i++) {
        await createTestRelation();
      }

      const response = await request(app).get('/api/relations?limit=10&offset=0').expect(200);
      
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('meta');
      expect(response.body.meta).toHaveProperty('total');
      expect(response.body.meta).toHaveProperty('page');
      expect(response.body.meta).toHaveProperty('limit', 10);
      expect(response.body.meta).toHaveProperty('totalPages');
      
      // Vérifier que le calcul de page est correct
      expect(response.body.meta.page).toBe(1); // Page 1 avec offset 0
      expect(response.body.meta.totalPages).toBeGreaterThanOrEqual(1);
    });

    it('should handle page parameter correctly', async () => {
      // Test avec le paramètre page (page 2 avec limit 5)
      const response = await request(app).get('/api/relations?page=2&limit=5').expect(200);
      
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('meta');
      expect(response.body.meta).toHaveProperty('page', 2);
      expect(response.body.meta).toHaveProperty('limit', 5);
    });

    it('should use default pagination values when not specified', async () => {
      const response = await request(app).get('/api/relations').expect(200);
      
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('meta');
      expect(response.body.meta).toHaveProperty('limit', 20); // Default limit
      expect(response.body.meta).toHaveProperty('page', 1); // Default page
    });

    it('should correctly paginate filtered results', async () => {
      // Créer des relations avec le même type
      const relTypeId = await createTestRelationType();
      const ciId1 = await createTestCI();
      const ciId2 = await createTestCI();
      const ciId3 = await createTestCI();
      const ciId4 = await createTestCI();
      
      // Créer plusieurs relations du même type
      for (let i = 0; i < 3; i++) {
        await request(app).post('/api/relations').send({
          rel_type_id: relTypeId,
          src_ci_id: ciId1,
          dst_ci_id: i === 0 ? ciId2 : i === 1 ? ciId3 : ciId4,
          status: 'identified',
          confidence: 0.9,
        });
      }

      // Test de pagination avec filtre
      const response = await request(app)
        .get(`/api/relations?rel_type_id=${relTypeId}&limit=2&offset=0`)
        .expect(200);
      
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('meta');
      expect(response.body.data.length).toBeLessThanOrEqual(2);
      
      // Vérifier que toutes les relations ont le bon type
      for (const relation of response.body.data) {
        expect(relation.rel_type_id).toBe(relTypeId);
      }
    });
  });

  describe('POST /api/relations', () => {
    it('should create a new relation', async () => {
      const ciId1 = await createTestCI();
      const ciId2 = await createTestCI();
      const relTypeId = await createTestRelationType();

      const newRelation = {
        rel_type_id: relTypeId,
        src_ci_id: ciId1,
        dst_ci_id: ciId2,
        status: 'identified',
        confidence: 0.9,
      };

      const response = await request(app).post('/api/relations').send(newRelation).expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('rel_id');
      expect(response.body.data.src_ci_id).toBe(newRelation.src_ci_id);
      expect(response.body.data.dst_ci_id).toBe(newRelation.dst_ci_id);
      expect(response.body.data.status).toBe(newRelation.status);
    });

    it('should validate required fields', async () => {
      const ciId = await createTestCI();

      const invalidRelation = {
        src_ci_id: ciId,
        // Manque rel_type_id et dst_ci_id
      };

      const response = await request(app).post('/api/relations').send(invalidRelation).expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('errors');
    });

    it('should validate that CI exist', async () => {
      const relTypeId = await createTestRelationType();
      const validCIId = await createTestCI();

      const invalidRelation = {
        rel_type_id: relTypeId,
        src_ci_id: '99999', // CI inexistant
        dst_ci_id: validCIId,
        status: 'identified',
      };

      const response = await request(app).post('/api/relations').send(invalidRelation).expect(400);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/relations/:id', () => {
    it('should return relation by ID', async () => {
      const { relationId, ciId1, ciId2 } = await createTestRelation();

      const response = await request(app).get(`/api/relations/${relationId}`).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data.rel_id).toBe(relationId);
      expect(response.body.data.src_ci_id).toBe(ciId1);
      expect(response.body.data.dst_ci_id).toBe(ciId2);
    });

    it('should return 404 for non-existent relation', async () => {
      const response = await request(app).get('/api/relations/99999').expect(404);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('PUT /api/relations/:id', () => {
    it('should update a relation', async () => {
      const { relationId } = await createTestRelation();

      const updateData = {
        status: 'retired',
        confidence: 0.5,
      };

      const response = await request(app).put(`/api/relations/${relationId}`).send(updateData).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data.status).toBe(updateData.status);
      expect(Number(response.body.data.confidence)).toBe(updateData.confidence);
    });

    it('should return 404 for non-existent relation', async () => {
      const response = await request(app).put('/api/relations/99999').send({ status: 'retired' }).expect(404);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/ci/:id/relations', () => {
    it('should return relations for a CI', async () => {
      const { ciId1 } = await createTestRelation();

      const response = await request(app).get(`/api/ci/${ciId1}/relations`).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data.ci_id).toBe(ciId1);
      expect(response.body.data).toHaveProperty('outgoing_relations');
      expect(response.body.data).toHaveProperty('incoming_relations');
      expect(Array.isArray(response.body.data.outgoing_relations)).toBe(true);
      expect(Array.isArray(response.body.data.incoming_relations)).toBe(true);
    });

    it('should return 404 for non-existent CI', async () => {
      const response = await request(app).get('/api/ci/99999/relations').expect(404);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('GET /api/ci/:id/relations/transitive', () => {
    it('should return transitive relations for a CI', async () => {
      const { ciId1 } = await createTestRelation();

      const response = await request(app).get(`/api/ci/${ciId1}/relations/transitive`).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('direct');
      expect(response.body.data).toHaveProperty('transitive');
      expect(Array.isArray(response.body.data.transitive)).toBe(true);
    });

    it('should support depth parameter', async () => {
      const { ciId1 } = await createTestRelation();

      const response = await request(app).get(`/api/ci/${ciId1}/relations/transitive?depth=2`).expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('direct');
      expect(response.body.data).toHaveProperty('transitive');
      expect(Array.isArray(response.body.data.transitive)).toBe(true);
    });

    it('should return 404 for non-existent CI', async () => {
      const response = await request(app).get('/api/ci/99999/relations/transitive').expect(404);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('DELETE /api/relations/:id', () => {
    it('should delete a relation', async () => {
      const { relationId } = await createTestRelation();

      const response = await request(app).delete(`/api/relations/${relationId}`).expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Vérifier que la relation a été supprimée
      const getResponse = await request(app).get(`/api/relations/${relationId}`).expect(404);

      expect(getResponse.body).toHaveProperty('success', false);
    });

    it('should return 404 for non-existent relation', async () => {
      const response = await request(app).delete('/api/relations/99999').expect(404);

      expect(response.body).toHaveProperty('success', false);
    });
  });
});
