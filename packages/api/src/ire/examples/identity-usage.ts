/**
 * Exemples d'utilisation d'IdentityService
 * Démontre les fonctionnalités principales du moteur d'identification
 */

import { DatabaseConnection } from '../../config/database';
import { IdentityService } from '../services/IdentityService';
import { IdentifyRequest, IdentityScope } from '../types/identity';

export class IdentityServiceExamples {
  private identityService: IdentityService;

  constructor(db: DatabaseConnection) {
    this.identityService = new IdentityService(db);
  }

  /**
   * Exemple 1: Identification simple par numéro de série
   */
  async exampleSimpleIdentification(): Promise<void> {
    console.log('=== Exemple 1: Identification simple ===');
    
    const request: IdentifyRequest = {
      class_id: 1, // Server
      attributes: {
        serial_number: 'SN123456789'
      },
      source: 'discovery-tool'
    };

    const result = await this.identityService.identify(request);
    
    if (result.success) {
      console.log(`✓ CI identifié: ${result.ci_id}`);
      console.log(`  Règle utilisée: ${result.rule_applied?.name}`);
      console.log(`  Score de confiance: ${result.confidence_score?.toFixed(3)}`);
    } else {
      console.log(`✗ Échec: ${result.error}`);
      if (result.suggestions) {
        console.log('  Suggestions:', result.suggestions);
      }
    }
    console.log('');
  }

  /**
   * Exemple 2: Identification avec plusieurs attributs
   */
  async exampleMultiAttributeIdentification(): Promise<void> {
    console.log('=== Exemple 2: Identification multi-attributs ===');
    
    const request: IdentifyRequest = {
      class_id: 1, // Server
      attributes: {
        serial_number: 'SN123456789',
        hostname: 'server001.production.company.com',
        mac_address: '00:1B:44:11:3A:B7'
      },
      source: 'cmdb-import'
    };

    const result = await this.identityService.identify(request);
    
    if (result.success) {
      console.log(`✓ CI identifié avec haute confiance: ${result.ci_id}`);
      console.log(`  Règle: ${result.rule_applied?.name}`);
      console.log(`  Attributs matchés: ${result.rule_applied?.attributes.join(', ')}`);
      console.log(`  Score: ${result.confidence_score?.toFixed(3)}`);
    } else {
      console.log(`✗ Échec: ${result.error}`);
    }
    console.log('');
  }

  /**
   * Exemple 3: Identification avec scope site
   */
  async exampleScopedIdentification(): Promise<void> {
    console.log('=== Exemple 3: Identification avec scope ===');
    
    const request: IdentifyRequest = {
      class_id: 1, // Server
      attributes: {
        serial_number: 'SN987654321' // Serial potentiellement dupliqué entre sites
      },
      scope: 'site',
      scope_value: 'datacenter-paris',
      source: 'site-discovery'
    };

    const result = await this.identityService.identify(request);
    
    if (result.success) {
      console.log(`✓ CI identifié dans le site 'datacenter-paris': ${result.ci_id}`);
      console.log(`  Le scope a permis de résoudre l'ambiguïté`);
    } else {
      console.log(`✗ Aucun CI trouvé dans le site spécifié: ${result.error}`);
    }
    console.log('');
  }

  /**
   * Exemple 4: Gestion de l'ambiguïté
   */
  async exampleAmbiguityHandling(): Promise<void> {
    console.log('=== Exemple 4: Gestion d\'ambiguïté ===');
    
    const request: IdentifyRequest = {
      class_id: 1, // Server
      attributes: {
        hostname: 'server' // Hostname trop générique
      },
      strict_mode: true, // Échoue en cas d'ambiguïté
      source: 'monitoring-tool'
    };

    const result = await this.identityService.identify(request);
    
    if (!result.success && result.ambiguous_matches) {
      console.log(`⚠ Ambiguïté détectée: ${result.ambiguous_matches.length} CIs correspondent`);
      console.log(`  Score d'ambiguïté: ${result.confidence_score?.toFixed(3)}`);
      console.log('  CIs candidates:');
      
      for (const match of result.ambiguous_matches.slice(0, 3)) {
        console.log(`    - CI ${match.ci_id}: ${match.identifier_value}`);
      }
      
      console.log('  Suggestions de résolution:');
      result.suggestions?.forEach(suggestion => {
        console.log(`    • ${suggestion}`);
      });
    }
    console.log('');
  }

  /**
   * Exemple 5: Identification avec fallback sur plusieurs règles
   */
  async exampleRuleFallback(): Promise<void> {
    console.log('=== Exemple 5: Fallback entre règles ===');
    
    // Première tentative avec attributs incomplets
    const incompleteRequest: IdentifyRequest = {
      class_id: 1, // Server
      attributes: {
        serial_number: 'SN111222333',
        // hostname manquant pour la règle prioritaire
      },
      source: 'partial-discovery'
    };

    const result1 = await this.identityService.identify(incompleteRequest);
    console.log('Tentative avec attributs incomplets:');
    if (result1.success) {
      console.log(`✓ Fallback réussi avec règle: ${result1.rule_applied?.name}`);
    } else {
      console.log(`✗ Aucun fallback possible: ${result1.error}`);
      if (result1.suggestions) {
        console.log('  Attributs manquants suggérés:');
        result1.suggestions.forEach(s => console.log(`    • ${s}`));
      }
    }

    // Seconde tentative avec attributs complets
    const completeRequest: IdentifyRequest = {
      class_id: 1,
      attributes: {
        serial_number: 'SN111222333',
        hostname: 'complete-server.domain.com'
      },
      source: 'complete-discovery'
    };

    const result2 = await this.identityService.identify(completeRequest);
    console.log('Tentative avec attributs complets:');
    if (result2.success) {
      console.log(`✓ Succès avec règle prioritaire: ${result2.rule_applied?.name}`);
    }
    console.log('');
  }

  /**
   * Exemple 6: Cas d'erreur et récupération
   */
  async exampleErrorHandling(): Promise<void> {
    console.log('=== Exemple 6: Gestion d\'erreurs ===');
    
    // Test avec class_id invalide
    const invalidRequest: IdentifyRequest = {
      class_id: 999, // Classe inexistante
      attributes: {
        serial_number: 'SN123456789'
      },
      source: 'error-test'
    };

    const result = await this.identityService.identify(invalidRequest);
    
    if (!result.success) {
      console.log(`✗ Erreur attendue: ${result.error}`);
    }

    // Test avec attributs vides
    const emptyRequest: IdentifyRequest = {
      class_id: 1,
      attributes: {},
      source: 'error-test'
    };

    const result2 = await this.identityService.identify(emptyRequest);
    
    if (!result2.success) {
      console.log(`✗ Validation échouée: ${result2.error}`);
    }
    console.log('');
  }

  /**
   * Exemple 7: Performance et mesure
   */
  async examplePerformanceMeasurement(): Promise<void> {
    console.log('=== Exemple 7: Mesure de performance ===');
    
    const requests: IdentifyRequest[] = [
      {
        class_id: 1,
        attributes: { serial_number: 'PERF001' },
        source: 'perf-test'
      },
      {
        class_id: 1,
        attributes: { serial_number: 'PERF002' },
        source: 'perf-test'
      },
      {
        class_id: 1,
        attributes: { serial_number: 'PERF003' },
        source: 'perf-test'
      }
    ];

    const startTime = performance.now();
    const promises = requests.map(req => this.identityService.identify(req));
    const results = await Promise.all(promises);
    const endTime = performance.now();

    const totalTime = endTime - startTime;
    const avgTime = totalTime / requests.length;

    console.log(`Traitement de ${requests.length} identifications:`);
    console.log(`  Temps total: ${totalTime.toFixed(2)}ms`);
    console.log(`  Temps moyen: ${avgTime.toFixed(2)}ms par identification`);
    console.log(`  Objectif Sprint 3: <50ms par identification`);
    
    if (avgTime < 50) {
      console.log('  ✓ Objectif de performance atteint');
    } else {
      console.log('  ⚠ Objectif de performance non atteint');
    }

    const successCount = results.filter(r => r.success).length;
    console.log(`  Taux de succès: ${successCount}/${requests.length}`);
    console.log('');
  }

  /**
   * Lance tous les exemples
   */
  async runAllExamples(): Promise<void> {
    console.log('🚀 Exemples d\'utilisation d\'IdentityService\n');
    
    try {
      await this.exampleSimpleIdentification();
      await this.exampleMultiAttributeIdentification();
      await this.exampleScopedIdentification();
      await this.exampleAmbiguityHandling();
      await this.exampleRuleFallback();
      await this.exampleErrorHandling();
      await this.examplePerformanceMeasurement();
      
      console.log('✅ Tous les exemples exécutés avec succès');
    } catch (error) {
      console.error('❌ Erreur lors de l\'exécution des exemples:', error);
      throw error;
    }
  }
}