/**
 * Service d'identification IRE
 * Implémente le cœur du moteur d'identification avec gestion des règles,
 * scopes d'unicité et détection d'ambiguïté
 */

import { Pool } from 'pg';
import { DatabaseConnection } from '../../config/database';
import { 
  IdentifyRequest,
  IdentificationResult,
  IdentificationCandidate,
  IdentificationContext,
  IREIdentityRule,
  CIIdentifier,
  IdentityScope,
  NormalizersConfig
} from '../types/identity';
import { IREIdentityRuleModel } from '../models/IREIdentityRuleModel';
import { CIIdentifierModel } from '../models/CIIdentifierModel';
import { applyNormalizers } from '../utils/normalizers';

export class IdentityService {
  private db: DatabaseConnection;
  private ruleModel: IREIdentityRuleModel;
  private identifierModel: CIIdentifierModel;

  constructor(db: DatabaseConnection) {
    this.db = db;
    this.ruleModel = new IREIdentityRuleModel(db);
    this.identifierModel = new CIIdentifierModel(db);
  }

  /**
   * Identifie un CI basé sur ses attributs
   */
  async identify(request: IdentifyRequest): Promise<IdentificationResult> {
    const startTime = performance.now();
    
    try {
      // Validation des paramètres d'entrée
      this.validateRequest(request);
      // 1. Récupération des règles actives pour la classe, triées par priorité
      const rules = await this.ruleModel.findActiveRulesForClass(
        request.class_id,
        request.scope,
        request.scope_value
      );

      if (rules.length === 0) {
        return {
          success: false,
          error: `No active identification rules found for class ${request.class_id}`
        };
      }

      // 2. Test des règles par ordre de priorité
      const allCandidates: IdentificationCandidate[] = [];

      for (const rule of rules) {
        const candidates = await this.testRule(rule, request.attributes, request.scope, request.scope_value);
        
        if (candidates.length > 0) {
          allCandidates.push(...candidates);
          
          // Si on trouve une correspondance unique sur une règle haute priorité
          if (candidates.length === 1 && !request.strict_mode) {
            const duration = performance.now() - startTime;
            return {
              success: true,
              ci_id: candidates[0].ci_id,
              rule_applied: rule,
              identifiers_found: [candidates[0].identifier],
              confidence_score: candidates[0].confidence_score,
              suggestions: [],
              ambiguous_matches: []
            };
          }
        }
      }

      // 3. Analyse des résultats
      if (allCandidates.length === 0) {
        return {
          success: false,
          error: 'No matching CI found with the provided attributes',
          suggestions: this.generateSuggestions(rules, request.attributes)
        };
      }

      // 4. Gestion des correspondances multiples
      if (allCandidates.length > 1) {
        const uniqueCIs = this.removeDuplicateCIs(allCandidates);
        
        if (uniqueCIs.length === 1) {
          // Même CI trouvé par plusieurs règles - succès
          const bestCandidate = uniqueCIs[0];
          return {
            success: true,
            ci_id: bestCandidate.ci_id,
            rule_applied: rules.find(r => r.rule_id === bestCandidate.rule_id),
            identifiers_found: [bestCandidate.identifier],
            confidence_score: bestCandidate.confidence_score
          };
        } else {
          // Ambiguïté réelle - plusieurs CIs différents
          return {
            success: false,
            error: 'Ambiguous match: multiple CIs found',
            ambiguous_matches: allCandidates.map(c => c.identifier),
            confidence_score: this.calculateAmbiguityScore(allCandidates),
            suggestions: this.generateAmbiguityResolutionSuggestions(allCandidates)
          };
        }
      }

      // 5. Correspondance unique
      const candidate = allCandidates[0];
      return {
        success: true,
        ci_id: candidate.ci_id,
        rule_applied: rules.find(r => r.rule_id === candidate.rule_id),
        identifiers_found: [candidate.identifier],
        confidence_score: candidate.confidence_score
      };

    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown identification error';
      return {
        success: false,
        error: `Identification failed: ${message}`
      };
    }
  }

  /**
   * Teste une règle d'identification contre des attributs
   */
  private async testRule(
    rule: IREIdentityRule,
    attributes: Record<string, any>,
    scope?: IdentityScope,
    scopeValue?: string
  ): Promise<IdentificationCandidate[]> {
    try {
      // 1. Vérification que tous les attributs requis sont présents
      const missingAttributes = rule.attributes.filter(attr => 
        attributes[attr] === undefined || attributes[attr] === null || attributes[attr] === ''
      );
      
      if (missingAttributes.length > 0) {
        return []; // Règle non applicable
      }

      // 2. Extraction et normalisation des attributs de la règle
      const ruleAttributes: Record<string, any> = {};
      for (const attr of rule.attributes) {
        ruleAttributes[attr] = attributes[attr];
      }

      // 3. Application des normalizers
      const normalizedValues = applyNormalizers(ruleAttributes, rule.normalizers);
      
      // 4. Création de la valeur d'identification composite
      const identifierValue = this.buildIdentifierValue(rule.attributes, ruleAttributes);
      const normalizedIdentifier = this.buildIdentifierValue(rule.attributes, normalizedValues);

      // 5. Recherche dans la base de données
      const identifiers = await this.identifierModel.findByNormalizedValue(
        rule.rule_id,
        normalizedIdentifier,
        true // activeOnly
      );

      // 6. Application des scopes si nécessaire
      const scopedIdentifiers = await this.applyScopeFiltering(
        identifiers,
        rule.scope,
        rule.scope_value || scopeValue
      );

      // 7. Construction des candidats
      const candidates: IdentificationCandidate[] = [];
      
      for (const identifier of scopedIdentifiers) {
        // Récupération des informations du CI
        const ciInfo = await this.getCIInfo(identifier.ci_id);
        
        const candidate: IdentificationCandidate = {
          ci_id: identifier.ci_id,
          ci_name: ciInfo.name,
          rule_id: rule.rule_id,
          rule_name: rule.name,
          identifier,
          confidence_score: this.calculateConfidenceScore(rule, ruleAttributes, normalizedValues),
          match_details: {
            matched_attributes: rule.attributes,
            source_values: ruleAttributes,
            normalized_values: normalizedValues
          }
        };
        
        candidates.push(candidate);
      }

      return candidates;

    } catch (error) {
      console.error(`Error testing rule ${rule.name} (${rule.rule_id}):`, error);
      return []; // Règle échouée, continuer avec les suivantes
    }
  }

  /**
   * Application du filtrage par scope
   */
  private async applyScopeFiltering(
    identifiers: CIIdentifier[],
    ruleScope: IdentityScope,
    scopeValue?: string
  ): Promise<CIIdentifier[]> {
    if (ruleScope === 'global') {
      return identifiers; // Pas de filtrage pour le scope global
    }

    if (!scopeValue) {
      return identifiers; // Pas de valeur de scope fournie
    }

    // Filtrage par scope (nécessite une requête pour récupérer les infos du CI)
    const scopedIdentifiers: CIIdentifier[] = [];
    
    for (const identifier of identifiers) {
      const ciInfo = await this.getCIInfo(identifier.ci_id);
      
      let matchesScope = false;
      
      switch (ruleScope) {
        case 'site':
          matchesScope = ciInfo.site === scopeValue;
          break;
        case 'environment':
          matchesScope = ciInfo.environment === scopeValue;
          break;
      }
      
      if (matchesScope) {
        scopedIdentifiers.push(identifier);
      }
    }

    return scopedIdentifiers;
  }

  /**
   * Récupère les informations de base d'un CI
   */
  private async getCIInfo(ciId: number): Promise<{
    name: string;
    site?: string;
    environment?: string;
    class_name: string;
  }> {
    const pool = this.db.getPool();
    
    const query = `
      SELECT 
        ci.name,
        ci.ci_id,
        cc.name as class_name,
        COALESCE(site_attr.val_string, '') as site,
        COALESCE(env_attr.val_string, '') as environment
      FROM cmdb.ci ci
      JOIN cmdb.ci_class cc ON ci.class_id = cc.class_id
      LEFT JOIN (
        SELECT ciav.ci_id, ciav.val_string
        FROM cmdb.ci_attr_val ciav
        JOIN cmdb.ci_attr_def ciad ON ciav.attr_def_id = ciad.attr_def_id
        WHERE ciad.name = 'site'
      ) site_attr ON ci.ci_id = site_attr.ci_id
      LEFT JOIN (
        SELECT ciav.ci_id, ciav.val_string
        FROM cmdb.ci_attr_val ciav
        JOIN cmdb.ci_attr_def ciad ON ciav.attr_def_id = ciad.attr_def_id
        WHERE ciad.name = 'environment'
      ) env_attr ON ci.ci_id = env_attr.ci_id
      WHERE ci.ci_id = $1
    `;

    const result = await pool.query(query, [ciId]);
    
    if (result.rows.length === 0) {
      throw new Error(`CI with ID ${ciId} not found`);
    }

    const row = result.rows[0];
    return {
      name: row.name,
      site: row.site,
      environment: row.environment,
      class_name: row.class_name
    };
  }

  /**
   * Construction de la valeur d'identification composite
   */
  private buildIdentifierValue(attributes: string[], values: Record<string, any>): string {
    return attributes
      .map(attr => String(values[attr] || ''))
      .join('|');
  }

  /**
   * Calcul du score de confiance
   */
  private calculateConfidenceScore(
    rule: IREIdentityRule,
    sourceValues: Record<string, any>,
    normalizedValues: Record<string, any>
  ): number {
    let score = 0.8; // Score de base pour une règle

    // Bonus pour les règles de priorité élevée (priorité plus faible = score plus élevé)
    const priorityBonus = Math.max(0, (10 - rule.priority) / 10 * 0.1);
    score += priorityBonus;

    // Bonus pour le nombre d'attributs matchés
    const attributeBonus = rule.attributes.length * 0.02;
    score += attributeBonus;

    // Pénalité si normalisation a beaucoup changé la valeur
    for (const attr of rule.attributes) {
      const original = String(sourceValues[attr] || '');
      const normalized = normalizedValues[attr] || '';
      
      if (original !== normalized) {
        score -= 0.05; // Légère pénalité pour normalisation
      }
    }

    return Math.min(1.0, Math.max(0.0, score));
  }

  /**
   * Supprime les candidats en double (même CI)
   */
  private removeDuplicateCIs(candidates: IdentificationCandidate[]): IdentificationCandidate[] {
    const uniqueCIs = new Map<number, IdentificationCandidate>();
    
    for (const candidate of candidates) {
      const existing = uniqueCIs.get(candidate.ci_id);
      
      if (!existing || candidate.confidence_score > existing.confidence_score) {
        uniqueCIs.set(candidate.ci_id, candidate);
      }
    }
    
    return Array.from(uniqueCIs.values());
  }

  /**
   * Calcul du score d'ambiguïté
   */
  private calculateAmbiguityScore(candidates: IdentificationCandidate[]): number {
    const scores = candidates.map(c => c.confidence_score);
    const maxScore = Math.max(...scores);
    const avgScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    
    // Score d'ambiguïté basé sur l'écart entre le meilleur et la moyenne
    return maxScore - avgScore;
  }

  /**
   * Génère des suggestions pour résoudre l'absence de correspondance
   */
  private generateSuggestions(
    rules: IREIdentityRule[], 
    attributes: Record<string, any>
  ): string[] {
    const suggestions: string[] = [];
    
    for (const rule of rules) {
      const missingAttributes = rule.attributes.filter(attr => 
        attributes[attr] === undefined || attributes[attr] === null || attributes[attr] === ''
      );
      
      if (missingAttributes.length > 0) {
        suggestions.push(
          `Rule '${rule.name}' requires missing attributes: ${missingAttributes.join(', ')}`
        );
      }
    }
    
    if (suggestions.length === 0) {
      suggestions.push('Check attribute values format and normalization requirements');
    }
    
    return suggestions;
  }

  /**
   * Génère des suggestions pour résoudre l'ambiguïté
   */
  private generateAmbiguityResolutionSuggestions(candidates: IdentificationCandidate[]): string[] {
    const suggestions: string[] = [];
    
    // Regroupement par CI
    const ciGroups = new Map<number, IdentificationCandidate[]>();
    candidates.forEach(candidate => {
      const group = ciGroups.get(candidate.ci_id) || [];
      group.push(candidate);
      ciGroups.set(candidate.ci_id, group);
    });
    
    suggestions.push(`${ciGroups.size} different CIs match the provided attributes:`);
    
    for (const [ciId, ciCandidates] of ciGroups) {
      const candidate = ciCandidates[0]; // Premier candidat pour ce CI
      suggestions.push(`- CI ${ciId} (${candidate.ci_name}) via rule '${candidate.rule_name}'`);
    }
    
    suggestions.push('Consider adding more specific attributes or using scopes to narrow the search');
    
    return suggestions;
  }

  /**
   * Valide une requête d'identification
   */
  private validateRequest(request: IdentifyRequest): void {
    if (!request.class_id || request.class_id <= 0) {
      throw new Error('Valid class_id is required');
    }
    
    if (!request.attributes || Object.keys(request.attributes).length === 0) {
      throw new Error('Attributes are required for identification');
    }
    
    if (request.scope && !['global', 'environment', 'site'].includes(request.scope)) {
      throw new Error('Invalid scope value');
    }
    
    if (request.scope && request.scope !== 'global' && !request.scope_value) {
      throw new Error('scope_value is required when scope is not global');
    }
  }
}