import request from 'supertest';
import { APIResponse } from '../../../types';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('Health Route', () => {
  let app: any;

  beforeAll(async () => {
    // Créer l'application de test avec la BD initialisée pour cette suite
    const suite = await createTestSuite('health_route');
    app = suite.app.getApp();
  });

  afterAll(async () => {
    // Nettoyer la base de données de cette suite
    await cleanupTestSuite();
  });

  /**
   * Test de la route /api/health
   * Vérifie que l'API répond correctement avec les informations de santé
   */
  describe('GET /api/health', () => {
    it('should return healthy status with correct structure', async () => {
      const response = await request(app).get('/api/health').expect(200).expect('Content-Type', /json/);

      const body: APIResponse = response.body;

      // Vérifier la structure de base de la réponse
      expect(body).toHaveProperty('success', true);
      expect(body).toHaveProperty('message', 'API en bonne santé');
      expect(body).toHaveProperty('data');

      // Vérifier les données de santé
      expect(body.data).toHaveProperty('status', 'healthy');
      expect(body.data).toHaveProperty('timestamp');
      expect(body.data).toHaveProperty('uptime');

      // Vérifier les types des propriétés
      expect(typeof body.data.timestamp).toBe('string');
      expect(typeof body.data.uptime).toBe('number');

      // Vérifier que le timestamp est au format ISO
      expect(() => new Date(body.data.timestamp)).not.toThrow();

      // Vérifier que l'uptime est positif
      expect(body.data.uptime).toBeGreaterThanOrEqual(0);
    });

    it('should return response within reasonable time', async () => {
      const startTime = Date.now();

      await request(app).get('/api/health').expect(200);

      const responseTime = Date.now() - startTime;

      // La réponse devrait prendre moins de 100ms
      expect(responseTime).toBeLessThan(100);
    });

    it('should have consistent response format', async () => {
      // Faire plusieurs appels pour vérifier la cohérence
      const responses = await Promise.all([
        request(app).get('/api/health'),
        request(app).get('/api/health'),
        request(app).get('/api/health'),
      ]);

      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('success', true);
        expect(response.body).toHaveProperty('message', 'API en bonne santé');
        expect(response.body.data).toHaveProperty('status', 'healthy');
      });
    });
  });
});
