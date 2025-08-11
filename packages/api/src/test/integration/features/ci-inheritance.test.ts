/**
 * Tests d'intégration pour l'héritage des attributs des Configuration Items
 * Vérifie que les classes héritent correctement des attributs de leurs classes parentes
 */

import request from 'supertest';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('CI Inheritance Tests', () => {
  let app: any;
  let serverClassId: number;
  let computeNodeClassId: number;
  let configurationItemClassId: number;
  let environments: any[];

  beforeAll(async () => {
    // Créer l'application de test avec la BD initialisée pour cette suite
    const suite = await createTestSuite('ci_inheritance');
    app = suite.app.getApp();

    // Récupérer les classes nécessaires pour les tests d'héritage
    const classesResponse = await request(app).get('/api/classes');
    const classes = classesResponse.body.data;

    const serverClass = classes.find((cls: any) => cls.name === 'Server');
    const computeNodeClass = classes.find((cls: any) => cls.name === 'ComputeNode');
    const configItemClass = classes.find((cls: any) => cls.name === 'ConfigurationItem');

    expect(serverClass).toBeDefined();
    expect(computeNodeClass).toBeDefined();
    expect(configItemClass).toBeDefined();

    serverClassId = serverClass.class_id;
    computeNodeClassId = computeNodeClass.class_id;
    configurationItemClassId = configItemClass.class_id;

    // Récupérer les environnements
    const envResponse = await request(app).get('/api/environments');
    environments = envResponse.body.data;
  });

  afterAll(async () => {
    // Nettoyer la base de données de cette suite
    await cleanupTestSuite();
  });

  describe('Attribute Inheritance Structure', () => {
    it('should have ConfigurationItem as abstract root class', async () => {
      const classesResponse = await request(app).get('/api/classes');
      const configItemClass = classesResponse.body.data.find((cls: any) => cls.name === 'ConfigurationItem');

      expect(configItemClass).toBeDefined();
      expect(configItemClass.is_abstract).toBe(true);
      expect(configItemClass.description).toContain('Racine de tous les CI');
    });

    it('should have ComputeNode as abstract intermediate class', async () => {
      const classesResponse = await request(app).get('/api/classes');
      const computeNodeClass = classesResponse.body.data.find((cls: any) => cls.name === 'ComputeNode');

      expect(computeNodeClass).toBeDefined();
      expect(computeNodeClass.is_abstract).toBe(true);
    });

    it('should have Server as concrete class', async () => {
      const classesResponse = await request(app).get('/api/classes');
      const serverClass = classesResponse.body.data.find((cls: any) => cls.name === 'Server');

      expect(serverClass).toBeDefined();
      expect(serverClass.is_abstract).toBe(false);
    });
  });

  describe('ConfigurationItem Base Attributes', () => {
    it('should have base attributes defined for ConfigurationItem', async () => {
      const response = await request(app).get(`/api/classes/${configurationItemClassId}/attributes`).expect(200);

      const attributes = response.body.data;
      expect(Array.isArray(attributes)).toBe(true);
      expect(attributes.length).toBeGreaterThan(0);

      // Vérifier que les attributs de base sont présents
      const expectedBaseAttributes = ['created_by', 'description', 'criticality', 'owner', 'cost_center', 'tags'];

      for (const expectedAttr of expectedBaseAttributes) {
        const foundAttr = attributes.find((attr: any) => attr.name === expectedAttr);
        expect(foundAttr).toBeDefined();
        expect(foundAttr.class_id).toBe(configurationItemClassId);
      }

      // Vérifier les types de données
      const createdByAttr = attributes.find((attr: any) => attr.name === 'created_by');
      expect(createdByAttr.data_type).toBe('string');
      expect(createdByAttr.is_required).toBe(false);

      const descriptionAttr = attributes.find((attr: any) => attr.name === 'description');
      expect(descriptionAttr.data_type).toBe('text');

      const criticalityAttr = attributes.find((attr: any) => attr.name === 'criticality');
      expect(criticalityAttr.data_type).toBe('string');

      const ownerAttr = attributes.find((attr: any) => attr.name === 'owner');
      expect(ownerAttr.data_type).toBe('ref');

      const tagsAttr = attributes.find((attr: any) => attr.name === 'tags');
      expect(tagsAttr.data_type).toBe('json');
    });
  });

  describe('Attribute Inheritance Chain', () => {
    it('should inherit attributes from ConfigurationItem to ComputeNode', async () => {
      const response = await request(app).get(`/api/classes/${computeNodeClassId}/attributes`).expect(200);

      const attributes = response.body.data;

      // ComputeNode devrait avoir ses propres attributs + ceux de ConfigurationItem
      const expectedConfigItemAttrs = ['created_by', 'description', 'criticality', 'owner', 'cost_center', 'tags'];
      const expectedComputeNodeAttrs = ['manufacturer', 'model', 'serial_number'];

      // Vérifier les attributs hérités de ConfigurationItem
      for (const expectedAttr of expectedConfigItemAttrs) {
        const foundAttr = attributes.find((attr: any) => attr.name === expectedAttr);
        expect(foundAttr).toBeDefined();
      }

      // Vérifier les attributs propres à ComputeNode
      for (const expectedAttr of expectedComputeNodeAttrs) {
        const foundAttr = attributes.find((attr: any) => attr.name === expectedAttr);
        expect(foundAttr).toBeDefined();
        expect(foundAttr.class_id).toBe(computeNodeClassId);
      }
    });

    it('should inherit attributes from ConfigurationItem and ComputeNode to Server', async () => {
      const response = await request(app).get(`/api/classes/${serverClassId}/attributes`).expect(200);

      const attributes = response.body.data;

      // Server devrait avoir tous les attributs de la chaîne d'héritage
      const expectedConfigItemAttrs = ['created_by', 'description', 'criticality', 'owner', 'cost_center', 'tags'];
      const expectedComputeNodeAttrs = ['manufacturer', 'model', 'serial_number'];
      const expectedServerAttrs = ['fqdn', 'ip_addresses', 'os_name', 'cpu_count', 'memory_gb'];

      // Vérifier les attributs hérités de ConfigurationItem
      for (const expectedAttr of expectedConfigItemAttrs) {
        const foundAttr = attributes.find((attr: any) => attr.name === expectedAttr);
        expect(foundAttr).toBeDefined();
      }

      // Vérifier les attributs hérités de ComputeNode
      for (const expectedAttr of expectedComputeNodeAttrs) {
        const foundAttr = attributes.find((attr: any) => attr.name === expectedAttr);
        expect(foundAttr).toBeDefined();
      }

      // Vérifier les attributs propres à Server
      for (const expectedAttr of expectedServerAttrs) {
        const foundAttr = attributes.find((attr: any) => attr.name === expectedAttr);
        expect(foundAttr).toBeDefined();
        expect(foundAttr.class_id).toBe(serverClassId);
      }

      // Vérifier qu'on a bien tous les niveaux d'attributs
      const totalExpected =
        expectedConfigItemAttrs.length + expectedComputeNodeAttrs.length + expectedServerAttrs.length;
      expect(attributes.length).toBeGreaterThanOrEqual(totalExpected);
    });
  });

  describe('Abstract Class Validation', () => {
    it('should not allow creating CI with abstract ConfigurationItem class', async () => {
      const ciData = {
        class_id: configurationItemClassId,
        name: 'test-abstract-ci',
        status: 'identified',
        env_id: environments[0].env_id.toString(),
      };

      const response = await request(app).post('/api/ci').send(ciData).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeDefined();
    });

    it('should not allow creating CI with abstract ComputeNode class', async () => {
      const ciData = {
        class_id: computeNodeClassId,
        name: 'test-abstract-compute-node',
        status: 'identified',
        env_id: environments[0].env_id.toString(),
      };

      const response = await request(app).post('/api/ci').send(ciData).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe('CRUD Operations with Inherited Attributes', () => {
    let testServerId: number;

    it('should create Server CI with inherited and specific attributes', async () => {
      const timestamp = Date.now();
      const serverData = {
        class_id: serverClassId.toString(),
        name: `test-server-inheritance-${timestamp}`,
        external_key: `srv-inherit-${timestamp}`,
        status: 'identified',
        env_id: environments[0].env_id.toString(),
        attributes: {
          // Attributs de ConfigurationItem (hérités)
          created_by: 'test-user',
          description: 'Serveur de test pour héritage',
          criticality: 'MEDIUM',
          cost_center: 'IT-001',
          tags: ['test', 'inheritance', 'server'],

          // Attributs de ComputeNode (hérités)
          manufacturer: 'Dell',
          model: 'PowerEdge R750',
          serial_number: 'SN123456789',

          // Attributs de Server (spécifiques)
          fqdn: `test-server-${timestamp}.example.com`,
          ip_addresses: '192.168.1.100',
          os_name: 'Ubuntu Server',
          cpu_count: 8,
          memory_gb: 32,
        },
      };

      const response = await request(app).post('/api/ci').send(serverData).expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.name).toBe(serverData.name);

      testServerId = response.body.data.ci_id;
    });

    it('should read Server CI with all inherited attributes', async () => {
      const response = await request(app).get(`/api/ci/${testServerId}`).expect(200);

      expect(response.body.success).toBe(true);
      const ciData = response.body.data;

      expect(ciData.attributes).toBeDefined();
      expect(Array.isArray(ciData.attributes)).toBe(true);

      // Vérifier les attributs de ConfigurationItem
      const createdByAttr = ciData.attributes.find((attr: any) => attr.name === 'created_by');
      expect(createdByAttr).toBeDefined();
      expect(createdByAttr.value).toBe('test-user');

      const descriptionAttr = ciData.attributes.find((attr: any) => attr.name === 'description');
      expect(descriptionAttr).toBeDefined();
      expect(descriptionAttr.value).toBe('Serveur de test pour héritage');

      const tagsAttr = ciData.attributes.find((attr: any) => attr.name === 'tags');
      expect(tagsAttr).toBeDefined();
      expect(tagsAttr.value).toEqual(['test', 'inheritance', 'server']);

      // Vérifier les attributs de ComputeNode
      const manufacturerAttr = ciData.attributes.find((attr: any) => attr.name === 'manufacturer');
      expect(manufacturerAttr).toBeDefined();
      expect(manufacturerAttr.value).toBe('Dell');

      // Vérifier les attributs de Server
      const fqdnAttr = ciData.attributes.find((attr: any) => attr.name === 'fqdn');
      expect(fqdnAttr).toBeDefined();
      expect(fqdnAttr.value).toContain('test-server-');
    });

    it('should update Server CI with inherited attributes', async () => {
      const updateData = {
        attributes: {
          // Modifier un attribut hérité de ConfigurationItem
          criticality: 'HIGH',
          description: 'Serveur critique mis à jour',

          // Modifier un attribut hérité de ComputeNode
          manufacturer: 'HP',

          // Modifier un attribut spécifique à Server
          memory_gb: 64,
        },
      };

      const response = await request(app).put(`/api/ci/${testServerId}`).send(updateData).expect(200);

      expect(response.body.success).toBe(true);

      // Vérifier que les modifications ont été appliquées
      const getResponse = await request(app).get(`/api/ci/${testServerId}`).expect(200);

      const attributes = getResponse.body.data.attributes;

      const criticalityAttr = attributes.find((attr: any) => attr.name === 'criticality');
      expect(criticalityAttr.value).toBe('HIGH');

      const manufacturerAttr = attributes.find((attr: any) => attr.name === 'manufacturer');
      expect(manufacturerAttr.value).toBe('HP');

      const memoryAttr = attributes.find((attr: any) => attr.name === 'memory_gb');
      expect(memoryAttr.value).toBe(64);
    });

    it('should delete Server CI and clean up all attributes', async () => {
      const response = await request(app).delete(`/api/ci/${testServerId}`).expect(200);

      expect(response.body.success).toBe(true);

      // Vérifier que le CI a été supprimé
      const getResponse = await request(app).get(`/api/ci/${testServerId}`).expect(404);

      expect(getResponse.body.success).toBe(false);
    });
  });

  describe('Attribute Validation with Inheritance', () => {
    it('should validate required attributes across inheritance chain', async () => {
      // Créer un Server sans l'attribut requis 'fqdn'
      const timestamp = Date.now();
      const serverData = {
        class_id: serverClassId.toString(),
        name: `test-server-validation-${timestamp}`,
        status: 'identified',
        env_id: environments[0].env_id.toString(),
        attributes: {
          // Fournir des attributs mais omettre 'fqdn' qui est requis pour Server
          description: 'Test de validation',
          manufacturer: 'Dell',
          // fqdn manquant (requis)
        },
      };

      const response = await request(app).post('/api/ci').send(serverData).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeDefined();

      // Vérifier que l'erreur mentionne l'attribut manquant requis
      const errorMessage = response.body.message.toLowerCase();
      expect(errorMessage).toContain('fqdn');
    });
  });
});
