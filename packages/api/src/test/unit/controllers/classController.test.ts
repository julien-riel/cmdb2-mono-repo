import request from 'supertest';
import { createTestSuite, cleanupTestSuite } from '../../setup/init';

describe('ClassController', () => {
  let app: any;

  beforeAll(async () => {
    const suite = await createTestSuite('class_controller');
    app = suite.app.getApp();
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  describe('GET /api/classes', () => {
    it('devrait retourner toutes les classes', async () => {
      const response = await request(app).get('/api/classes').expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/classes/:id', () => {
    it('devrait retourner une classe spécifique', async () => {
      // Récupérer d'abord toutes les classes pour obtenir un ID valide
      const classesResponse = await request(app).get('/api/classes').expect(200);

      expect(classesResponse.body.success).toBe(true);
      const classes = classesResponse.body.data;
      expect(Array.isArray(classes)).toBe(true);
      expect(classes.length).toBeGreaterThan(0);

      const firstClass = classes[0];
      expect(firstClass).toBeDefined();

      const response = await request(app).get(`/api/classes/${firstClass.class_id}`).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.class_id).toBe(firstClass.class_id);
    });

    it('devrait retourner 404 pour une classe inexistante', async () => {
      const response = await request(app).get('/api/classes/99999').expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Classe non trouvée');
    });

    it('devrait retourner 400 pour un ID invalide', async () => {
      const response = await request(app).get('/api/classes/invalid').expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('class ID invalide: doit contenir uniquement des chiffres');
    });
  });

  describe('GET /api/classes/hierarchy', () => {
    it('devrait retourner la hiérarchie des classes', async () => {
      const response = await request(app).get('/api/classes/hierarchy').expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('GET /api/classes/:id/attributes', () => {
    it("devrait retourner les attributs d'une classe", async () => {
      // Récupérer d'abord toutes les classes pour obtenir un ID valide
      const classesResponse = await request(app).get('/api/classes').expect(200);

      const firstClass = classesResponse.body.data[0];
      expect(firstClass).toBeDefined();

      const response = await request(app).get(`/api/classes/${firstClass.class_id}/attributes`).expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('devrait retourner 400 pour un ID de classe invalide', async () => {
      const response = await request(app).get('/api/classes/invalid/attributes').expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('class ID invalide: doit contenir uniquement des chiffres');
    });
  });
});

describe('ClassController - Attribute Operations', () => {
  let app: any;
  let testClassId: number;

  beforeAll(async () => {
    const suite = await createTestSuite('class_attributes');
    app = suite.app.getApp();

    // Créer une classe de test pour les attributs
    const classResponse = await request(app)
      .post('/api/classes')
      .send({
        name: `TestClassForAttributes_${Date.now()}`,
        description: 'Classe pour tester les attributs',
        is_abstract: false,
      })
      .expect(201);

    testClassId = classResponse.body.data.class_id;
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  describe('POST /api/classes/:id/attributes', () => {
    it('devrait créer un nouvel attribut pour une classe', async () => {
      const newAttribute = {
        name: 'testAttribute',
        data_type: 'string',
        is_required: true,
        is_multi: false,
        description: 'Attribut de test',
        units: 'GB',
      };

      const response = await request(app).post(`/api/classes/${testClassId}/attributes`).send(newAttribute).expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(newAttribute.name);
      expect(response.body.data.data_type).toBe(newAttribute.data_type);
      expect(response.body.data.is_required).toBe(newAttribute.is_required);
      expect(response.body.data.is_multi).toBe(newAttribute.is_multi);
      expect(response.body.data.description).toBe(newAttribute.description);
      expect(response.body.data.units).toBe(newAttribute.units);
      expect(response.body.data.class_id).toBe(testClassId);
    });

    it('devrait créer un attribut avec valeurs autorisées', async () => {
      const newAttribute = {
        name: 'statusAttribute',
        data_type: 'string',
        is_required: false,
        allowed_values: ['active', 'inactive', 'pending'],
      };

      const response = await request(app).post(`/api/classes/${testClassId}/attributes`).send(newAttribute).expect(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(newAttribute.name);
      expect(response.body.data.allowed_values).toEqual(newAttribute.allowed_values);
    });

    it('devrait créer un attribut multi-valeurs', async () => {
      const newAttribute = {
        name: 'tagsAttribute',
        data_type: 'string',
        is_required: false,
        is_multi: true,
        description: 'Tags multiples',
      };

      const response = await request(app).post(`/api/classes/${testClassId}/attributes`).send(newAttribute).expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.is_multi).toBe(true);
    });

    it('devrait rejeter un attribut avec nom invalide', async () => {
      const invalidAttribute = {
        name: '123invalid', // Doit commencer par une lettre
        data_type: 'string',
      };

      const response = await request(app)
        .post(`/api/classes/${testClassId}/attributes`)
        .send(invalidAttribute)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Erreur de validation de la requête');
    });

    it('devrait rejeter un attribut avec type de données invalide', async () => {
      const invalidAttribute = {
        name: 'testAttr',
        data_type: 'invalid_type',
      };

      const response = await request(app)
        .post(`/api/classes/${testClassId}/attributes`)
        .send(invalidAttribute)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('devrait rejeter un attribut sans nom requis', async () => {
      const invalidAttribute = {
        data_type: 'string',
      };

      const response = await request(app)
        .post(`/api/classes/${testClassId}/attributes`)
        .send(invalidAttribute)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('devrait retourner 400 pour un ID de classe invalide', async () => {
      const attribute = {
        name: 'testAttr',
        data_type: 'string',
      };

      const response = await request(app).post('/api/classes/invalid/attributes').send(attribute).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('class ID invalide: doit contenir uniquement des chiffres');
    });

    it('devrait retourner 409 pour un attribut avec nom existant', async () => {
      const attribute = {
        name: 'duplicateAttribute',
        data_type: 'string',
      };

      // Créer le premier attribut
      await request(app).post(`/api/classes/${testClassId}/attributes`).send(attribute).expect(201);

      // Tenter de créer un doublon
      const response = await request(app).post(`/api/classes/${testClassId}/attributes`).send(attribute).expect(409);

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/classes/attributes/:attrId', () => {
    let attributeId: number;

    beforeEach(async () => {
      // Créer un attribut pour les tests de mise à jour
      const attributeResponse = await request(app)
        .post(`/api/classes/${testClassId}/attributes`)
        .send({
          name: `updateTestAttr_${Date.now()}`,
          data_type: 'string',
          is_required: false,
          description: 'Attribut à mettre à jour',
        });

      if (attributeResponse.status !== 201) {
        throw new Error(`Expected 201 but got ${attributeResponse.status}: ${JSON.stringify(attributeResponse.body)}`);
      }

      attributeId = attributeResponse.body.data.attr_id;
    });

    it('devrait mettre à jour un attribut existant', async () => {
      const updateData = {
        name: 'updatedAttributeName',
        description: 'Description mise à jour',
        is_required: true,
        units: 'MB',
      };

      const response = await request(app).put(`/api/classes/attributes/${attributeId}`).send(updateData).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(updateData.name);
      expect(response.body.data.description).toBe(updateData.description);
      expect(response.body.data.is_required).toBe(updateData.is_required);
      expect(response.body.data.units).toBe(updateData.units);
    });

    it('devrait mettre à jour les valeurs autorisées', async () => {
      const updateData = {
        allowed_values: ['option1', 'option2', 'option3'],
      };

      const response = await request(app).put(`/api/classes/attributes/${attributeId}`).send(updateData).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.allowed_values).toEqual(updateData.allowed_values);
    });

    it('devrait pouvoir supprimer les valeurs autorisées (null)', async () => {
      const updateData = {
        allowed_values: null,
      };

      const response = await request(app).put(`/api/classes/attributes/${attributeId}`).send(updateData).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.allowed_values).toBeNull();
    });

    it('devrait retourner 404 pour un attribut inexistant', async () => {
      const updateData = {
        name: 'newName',
      };

      const response = await request(app).put('/api/classes/attributes/99999').send(updateData).expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Attribut non trouvé');
    });

    it("devrait retourner 400 pour un ID d'attribut invalide", async () => {
      const updateData = {
        name: 'newName',
      };

      const response = await request(app).put('/api/classes/attributes/invalid').send(updateData).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('attribute ID invalide: doit contenir uniquement des chiffres');
    });

    it('devrait rejeter une mise à jour avec nom invalide', async () => {
      const updateData = {
        name: '123invalid', // Doit commencer par une lettre
      };

      const response = await request(app).put(`/api/classes/attributes/${attributeId}`).send(updateData).expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/classes/attributes/:attrId', () => {
    let attributeId: number;

    beforeEach(async () => {
      // Créer un attribut pour les tests de suppression
      const attributeResponse = await request(app)
        .post(`/api/classes/${testClassId}/attributes`)
        .send({
          name: `deleteTestAttr_${Date.now()}`,
          data_type: 'string',
          is_required: false,
          description: 'Attribut à supprimer',
        })
        .expect(201);

      attributeId = attributeResponse.body.data.attr_id;
    });

    it('devrait supprimer un attribut existant', async () => {
      const response = await request(app).delete(`/api/classes/attributes/${attributeId}`).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Attribut supprimé avec succès');

      // Vérifier que la mise à jour de l'attribut supprimé retourne 404
      await request(app).put(`/api/classes/attributes/${attributeId}`).send({ name: 'shouldNotWork' }).expect(404);
    });

    it('devrait retourner 404 pour un attribut inexistant', async () => {
      const response = await request(app).delete('/api/classes/attributes/99999').expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Attribut non trouvé');
    });

    it("devrait retourner 400 pour un ID d'attribut invalide", async () => {
      const response = await request(app).delete('/api/classes/attributes/invalid').expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('attribute ID invalide: doit contenir uniquement des chiffres');
    });
  });
});

describe('ClassController - Operations CRUD', () => {
  let app: any;

  beforeAll(async () => {
    const suite = await createTestSuite('class_controller_crud');
    app = suite.app.getApp();
  });

  afterAll(async () => {
    await cleanupTestSuite();
  });

  describe('POST /api/classes', () => {
    it('devrait créer une nouvelle classe', async () => {
      const newClass = {
        name: `TestClass_${Date.now()}`,
        description: 'Classe de test',
        is_abstract: false,
      };

      const response = await request(app).post('/api/classes').send(newClass).expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(newClass.name);
      expect(response.body.data.description).toBe(newClass.description);
      expect(response.body.data.is_abstract).toBe(newClass.is_abstract);
    });

    it('devrait rejeter une classe avec un nom invalide', async () => {
      const invalidClass = {
        name: '123InvalidName', // Doit commencer par une lettre
        description: 'Classe avec nom invalide',
      };

      const response = await request(app).post('/api/classes').send(invalidClass).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Erreur de validation de la requête');
    });

    it('devrait rejeter une classe sans nom', async () => {
      const invalidClass = {
        description: 'Classe sans nom',
      };

      const response = await request(app).post('/api/classes').send(invalidClass).expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Erreur de validation de la requête');
    });
  });

  describe('PUT /api/classes/:id', () => {
    let createdClassId: number;

    beforeEach(async () => {
      // Créer une classe pour les tests de mise à jour
      const newClass = {
        name: `ClassToUpdate_${Date.now()}`,
        description: 'Classe à mettre à jour',
      };

      const response = await request(app).post('/api/classes').send(newClass).expect(201);

      createdClassId = response.body.data.class_id;
    });

    it('devrait mettre à jour une classe existante', async () => {
      const updateData = {
        name: 'UpdatedClassName',
        description: 'Description mise à jour',
      };

      const response = await request(app).put(`/api/classes/${createdClassId}`).send(updateData).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(updateData.name);
      expect(response.body.data.description).toBe(updateData.description);
    });

    it('devrait retourner 404 pour une classe inexistante', async () => {
      const updateData = {
        name: 'NewName',
      };

      const response = await request(app).put('/api/classes/99999').send(updateData).expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Classe non trouvée');
    });
  });

  describe('DELETE /api/classes/:id', () => {
    let createdClassId: number;

    beforeEach(async () => {
      // Créer une classe pour les tests de suppression
      const newClass = {
        name: `ClassToDelete_${Date.now()}`,
        description: 'Classe à supprimer',
      };

      const response = await request(app).post('/api/classes').send(newClass).expect(201);

      createdClassId = response.body.data.class_id;
    });

    it('devrait supprimer une classe existante', async () => {
      const response = await request(app).delete(`/api/classes/${createdClassId}`).expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Classe supprimée avec succès');

      // Vérifier que la classe n'existe plus
      await request(app).get(`/api/classes/${createdClassId}`).expect(404);
    });

    it('devrait retourner 404 pour une classe inexistante', async () => {
      const response = await request(app).delete('/api/classes/99999').expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Classe non trouvée');
    });
  });
});
