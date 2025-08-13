/**
 * Tests unitaires pour IdentityService
 */

import { Pool } from 'pg';
import { DatabaseConnection } from '../../../config/database';
import { IdentityService } from '../../../ire/services/IdentityService';
import { IdentifyRequest, IdentityScope, IREIdentityRule, CIIdentifier } from '../../../ire/types/identity';
import { IREIdentityRuleModel } from '../../../ire/models/IREIdentityRuleModel';
import { CIIdentifierModel } from '../../../ire/models/CIIdentifierModel';

// Mocks
jest.mock('../../../ire/models/IREIdentityRuleModel');
jest.mock('../../../ire/models/CIIdentifierModel');

describe('IdentityService', () => {
  let identityService: IdentityService;
  let mockDb: DatabaseConnection;
  let mockRuleModel: jest.Mocked<IREIdentityRuleModel>;
  let mockIdentifierModel: jest.Mocked<CIIdentifierModel>;
  let mockPool: any;

  // Données de test
  const sampleRule: IREIdentityRule = {
    rule_id: 1,
    class_id: 1,
    name: 'Server by Serial',
    priority: 1,
    is_active: true,
    attributes: ['serial_number'],
    normalizers: {
      serial_number: { type: 'serial', options: { case: 'upper' } }
    },
    scope: 'global',
    description: 'Identify server by serial number',
    created_at: new Date(),
    updated_at: new Date()
  };

  const sampleIdentifier: CIIdentifier = {
    identifier_id: 1,
    ci_id: 100,
    rule_id: 1,
    identifier_value: 'SN12345',
    normalized_value: 'SN12345',
    source_data: { serial_number: 'SN12345' },
    is_active: true,
    created_at: new Date()
  };

  const sampleRequest: IdentifyRequest = {
    class_id: 1,
    attributes: {
      serial_number: 'sn12345'
    }
  };

  beforeEach(() => {
    // Mock de la base de données
    mockPool = {
      query: jest.fn(),
      connect: jest.fn(),
      end: jest.fn()
    };

    mockDb = {
      getPool: jest.fn().mockReturnValue(mockPool)
    } as any;

    // Mock des modèles
    mockRuleModel = new IREIdentityRuleModel(mockDb) as jest.Mocked<IREIdentityRuleModel>;
    mockIdentifierModel = new CIIdentifierModel(mockDb) as jest.Mocked<CIIdentifierModel>;

    // Configuration des mocks
    (IREIdentityRuleModel as jest.Mock).mockImplementation(() => mockRuleModel);
    (CIIdentifierModel as jest.Mock).mockImplementation(() => mockIdentifierModel);

    identityService = new IdentityService(mockDb);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('identify() - Identification simple', () => {
    it('devrait identifier un CI par serial number avec succès', async () => {
      // Arrange
      mockRuleModel.findActiveRulesForClass.mockResolvedValue([sampleRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      
      // Mock pour getCIInfo
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{
          name: 'Server-001',
          class_name: 'Server',
          site: 'DC1',
          environment: 'prod'
        }]
      });

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(true);
      expect(result.ci_id).toBe(100);
      expect(result.rule_applied).toEqual(sampleRule);
      expect(result.identifiers_found).toHaveLength(1);
      expect(result.confidence_score).toBeGreaterThan(0.8);
      expect(result.error).toBeUndefined();
    });

    it('devrait échouer quand aucune règle active existe', async () => {
      // Arrange
      mockRuleModel.findActiveRulesForClass.mockResolvedValue([]);

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('No active identification rules found');
      expect(result.ci_id).toBeUndefined();
    });

    it('devrait échouer quand aucun CI correspondant trouvé', async () => {
      // Arrange
      mockRuleModel.findActiveRulesForClass.mockResolvedValue([sampleRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([]);

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('No matching CI found');
      expect(result.suggestions).toBeDefined();
      expect(result.suggestions!.length).toBeGreaterThan(0);
    });

    it('devrait ignorer les règles avec des attributs manquants', async () => {
      // Arrange
      const ruleWithMissingAttr: IREIdentityRule = {
        ...sampleRule,
        rule_id: 2,
        attributes: ['serial_number', 'hostname'],
        name: 'Server by Serial and Hostname'
      };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([ruleWithMissingAttr, sampleRule]);
      mockIdentifierModel.findByNormalizedValue
        .mockResolvedValue([sampleIdentifier]); // Seulement la deuxième règle est testée

      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
      });

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(true);
      expect(result.rule_applied).toEqual(sampleRule);
      expect(mockIdentifierModel.findByNormalizedValue).toHaveBeenCalledTimes(1);
    });
  });

  describe('identify() - Gestion des scopes', () => {
    const siteRule: IREIdentityRule = {
      ...sampleRule,
      rule_id: 2,
      scope: 'site',
      scope_value: 'DC1'
    };

    it('devrait appliquer le scope site correctement', async () => {
      // Arrange
      const requestWithScope: IdentifyRequest = {
        ...sampleRequest,
        scope: 'site',
        scope_value: 'DC1'
      };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([siteRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      
      // Mock pour CI dans le bon site
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{
          name: 'Server-001',
          class_name: 'Server',
          site: 'DC1',
          environment: 'prod'
        }]
      });

      // Act
      const result = await identityService.identify(requestWithScope);

      // Assert
      expect(result.success).toBe(true);
      expect(mockRuleModel.findActiveRulesForClass).toHaveBeenCalledWith(1, 'site', 'DC1');
    });

    it('devrait filtrer les CIs hors du scope site', async () => {
      // Arrange
      const requestWithScope: IdentifyRequest = {
        ...sampleRequest,
        scope: 'site',
        scope_value: 'DC1'
      };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([siteRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      
      // Mock pour CI dans le mauvais site
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{
          name: 'Server-001',
          class_name: 'Server',
          site: 'DC2', // Site différent
          environment: 'prod'
        }]
      });

      // Act
      const result = await identityService.identify(requestWithScope);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('No matching CI found');
    });

    it('devrait traiter le scope global sans filtrage', async () => {
      // Arrange
      const globalRule: IREIdentityRule = {
        ...sampleRule,
        scope: 'global'
      };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([globalRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{
          name: 'Server-001',
          class_name: 'Server',
          site: 'any',
          environment: 'any'
        }]
      });

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(true);
      expect(result.ci_id).toBe(100);
    });
  });

  describe('identify() - Détection d\'ambiguïté', () => {
    it('devrait détecter une ambiguïté avec plusieurs CIs différents', async () => {
      // Arrange
      const identifier1 = { ...sampleIdentifier, identifier_id: 1, ci_id: 100 };
      const identifier2 = { ...sampleIdentifier, identifier_id: 2, ci_id: 200 };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([sampleRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([identifier1, identifier2]);
      
      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({
          rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
        })
        .mockResolvedValueOnce({
          rows: [{ name: 'Server-002', class_name: 'Server', site: '', environment: '' }]
        });

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Ambiguous match');
      expect(result.ambiguous_matches).toHaveLength(2);
      expect(result.confidence_score).toBeDefined();
      expect(result.suggestions).toBeDefined();
      expect(result.suggestions!.length).toBeGreaterThan(0);
    });

    it('devrait réussir quand le même CI est trouvé par plusieurs règles', async () => {
      // Arrange
      const rule1 = { ...sampleRule, rule_id: 1, priority: 1 };
      const rule2 = { ...sampleRule, rule_id: 2, priority: 2, attributes: ['hostname'] };
      
      const identifier1 = { ...sampleIdentifier, identifier_id: 1, rule_id: 1, ci_id: 100 };
      const identifier2 = { ...sampleIdentifier, identifier_id: 2, rule_id: 2, ci_id: 100 }; // Même CI

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([rule1, rule2]);
      mockIdentifierModel.findByNormalizedValue
        .mockResolvedValueOnce([identifier1])
        .mockResolvedValueOnce([identifier2]);
      
      mockPool.query
        .mockResolvedValue({
          rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
        });

      // Requête avec les deux attributs
      const requestMultiAttr: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'sn12345',
          hostname: 'server001'
        }
      };

      // Act
      const result = await identityService.identify(requestMultiAttr);

      // Assert
      expect(result.success).toBe(true);
      expect(result.ci_id).toBe(100);
      expect(result.rule_applied!.rule_id).toBe(1); // Règle de priorité plus élevée
    });

    it('devrait arrêter à la première règle en cas de correspondance unique', async () => {
      // Arrange
      const rule1 = { ...sampleRule, rule_id: 1, priority: 1 };
      const rule2 = { ...sampleRule, rule_id: 2, priority: 2, name: 'Second Rule' };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([rule1, rule2]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
      });

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(true);
      expect(result.rule_applied!.rule_id).toBe(1);
      expect(mockIdentifierModel.findByNormalizedValue).toHaveBeenCalledTimes(1); // Seulement la première règle testée
    });
  });

  describe('identify() - Calcul des scores de confiance', () => {
    it('devrait calculer un score plus élevé pour les règles prioritaires', async () => {
      // Arrange
      const highPriorityRule = { ...sampleRule, priority: 1 };
      const lowPriorityRule = { ...sampleRule, rule_id: 2, priority: 5, name: 'Low Priority' };

      // Test avec règle haute priorité
      mockRuleModel.findActiveRulesForClass.mockResolvedValue([highPriorityRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
      });

      const result1 = await identityService.identify(sampleRequest);
      const highPriorityScore = result1.confidence_score!;

      // Reset mocks
      jest.clearAllMocks();
      mockRuleModel.findActiveRulesForClass.mockResolvedValue([lowPriorityRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
      });

      const result2 = await identityService.identify(sampleRequest);
      const lowPriorityScore = result2.confidence_score!;

      // Assert
      expect(highPriorityScore).toBeGreaterThan(lowPriorityScore);
    });

    it('devrait calculer un score plus élevé pour plus d\'attributs matchés', async () => {
      // Arrange
      const singleAttrRule = { ...sampleRule };
      const multiAttrRule: IREIdentityRule = { 
        ...sampleRule, 
        rule_id: 2, 
        attributes: ['serial_number', 'hostname', 'model'],
        normalizers: {
          serial_number: { type: 'serial' },
          hostname: { type: 'fqdn' },
          model: { type: 'text' }
        }
      };

      const multiAttrRequest: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'sn12345',
          hostname: 'server001.domain.com',
          model: 'PowerEdge'
        }
      };

      // Test avec règle multi-attributs
      mockRuleModel.findActiveRulesForClass.mockResolvedValue([multiAttrRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
      });

      const result1 = await identityService.identify(multiAttrRequest);
      const multiAttrScore = result1.confidence_score!;

      // Reset et test avec règle simple
      jest.clearAllMocks();
      mockRuleModel.findActiveRulesForClass.mockResolvedValue([singleAttrRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([sampleIdentifier]);
      (mockPool.query as jest.Mock).mockResolvedValue({
        rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
      });

      const result2 = await identityService.identify(sampleRequest);
      const singleAttrScore = result2.confidence_score!;

      // Assert
      expect(multiAttrScore).toBeGreaterThan(singleAttrScore);
    });
  });

  describe('identify() - Génération de suggestions', () => {
    it('devrait suggérer les attributs manquants', async () => {
      // Arrange
      const ruleWithManyAttrs: IREIdentityRule = {
        ...sampleRule,
        attributes: ['serial_number', 'hostname', 'model'],
        normalizers: {
          serial_number: { type: 'serial' },
          hostname: { type: 'fqdn' },
          model: { type: 'text' }
        }
      };

      const partialRequest: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'sn12345'
          // hostname et model manquants
        }
      };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([ruleWithManyAttrs]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([]);

      // Act
      const result = await identityService.identify(partialRequest);

      // Assert
      expect(result.success).toBe(false);
      expect(result.suggestions).toBeDefined();
      expect(result.suggestions!.some(s => s.includes('hostname'))).toBe(true);
      expect(result.suggestions!.some(s => s.includes('model'))).toBe(true);
    });

    it('devrait fournir des suggestions génériques quand toutes les règles échouent', async () => {
      // Arrange
      mockRuleModel.findActiveRulesForClass.mockResolvedValue([sampleRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([]);

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(false);
      expect(result.suggestions).toBeDefined();
      expect(result.suggestions!.length).toBeGreaterThan(0);
      expect(result.suggestions!.some(s => s.includes('format') || s.includes('normalization'))).toBe(true);
    });

    it('devrait suggérer des actions pour résoudre l\'ambiguïté', async () => {
      // Arrange
      const identifier1 = { ...sampleIdentifier, identifier_id: 1, ci_id: 100 };
      const identifier2 = { ...sampleIdentifier, identifier_id: 2, ci_id: 200 };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([sampleRule]);
      mockIdentifierModel.findByNormalizedValue.mockResolvedValue([identifier1, identifier2]);
      
      (mockPool.query as jest.Mock)
        .mockResolvedValueOnce({
          rows: [{ name: 'Server-001', class_name: 'Server', site: '', environment: '' }]
        })
        .mockResolvedValueOnce({
          rows: [{ name: 'Server-002', class_name: 'Server', site: '', environment: '' }]
        });

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(false);
      expect(result.suggestions).toBeDefined();
      expect(result.suggestions!.some(s => s.includes('different CIs match'))).toBe(true);
      expect(result.suggestions!.some(s => s.includes('specific attributes') || s.includes('scopes'))).toBe(true);
    });
  });

  describe('identify() - Gestion des erreurs', () => {
    it('devrait gérer les erreurs de normalisation', async () => {
      // Arrange
      const invalidRule: IREIdentityRule = {
        ...sampleRule,
        normalizers: {
          serial_number: { type: 'uuid' } // UUID normalizer sur une valeur non-UUID
        }
      };

      mockRuleModel.findActiveRulesForClass.mockResolvedValue([invalidRule]);

      const invalidRequest: IdentifyRequest = {
        class_id: 1,
        attributes: {
          serial_number: 'invalid-uuid-format'
        }
      };

      // Act
      const result = await identityService.identify(invalidRequest);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('No matching CI found'); // Règle échouée silencieusement
    });

    it('devrait gérer les erreurs de base de données', async () => {
      // Arrange
      mockRuleModel.findActiveRulesForClass.mockRejectedValue(new Error('Database error'));

      // Act
      const result = await identityService.identify(sampleRequest);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Identification failed');
      expect(result.error).toContain('Database error');
    });

    it('devrait valider les paramètres d\'entrée', async () => {
      // Test class_id manquant
      const invalidRequest1 = { ...sampleRequest, class_id: 0 };
      const result1 = await identityService.identify(invalidRequest1);
      expect(result1.success).toBe(false);
      expect(result1.error).toContain('class_id');

      // Test attributs vides
      const invalidRequest2 = { ...sampleRequest, attributes: {} };
      const result2 = await identityService.identify(invalidRequest2);
      expect(result2.success).toBe(false);
      expect(result2.error).toContain('Attributes are required');

      // Test scope invalide
      const invalidRequest3: IdentifyRequest = { 
        ...sampleRequest, 
        scope: 'invalid-scope' as any 
      };
      const result3 = await identityService.identify(invalidRequest3);
      expect(result3.success).toBe(false);
      expect(result3.error).toContain('Invalid scope');

      // Test scope sans scope_value
      const invalidRequest4: IdentifyRequest = { 
        ...sampleRequest, 
        scope: 'site'
        // scope_value manquant
      };
      const result4 = await identityService.identify(invalidRequest4);
      expect(result4.success).toBe(false);
      expect(result4.error).toContain('scope_value is required');
    });
  });
});