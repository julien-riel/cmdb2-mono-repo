#!/usr/bin/env node

/**
 * Script de validation et test de performance pour les données à grande échelle
 * 
 * Ce script vérifie l'intégrité des données générées par populate-large-scale-data.js
 * et effectue des tests de performance sur diverses requêtes CMDB.
 */

const axios = require('axios');

const API_BASE_URL = process.env.API_URL || 'http://localhost:3000/api';
const SKIP_JWT = process.env.SKIP_JWT === 'true';

// Configuration de l'authentification
const headers = {};
if (!SKIP_JWT && process.env.JWT_TOKEN) {
  headers.Authorization = `Bearer ${process.env.JWT_TOKEN}`;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers,
  timeout: 30000,
});

const results = {
  integrity: {
    totalCIs: 0,
    totalRelations: 0,
    cisByClass: {},
    relationsByType: {},
    orphanedCIs: 0,
    errors: [],
  },
  performance: {
    tests: [],
    summary: {
      averageResponseTime: 0,
      slowestQuery: null,
      fastestQuery: null,
    },
  },
};

/**
 * Fonction utilitaire pour mesurer le temps d'exécution
 */
async function measureTime(name, fn) {
  console.log(`⏱️ Démarrage du test: ${name}`);
  const startTime = Date.now();
  
  try {
    const result = await fn();
    const duration = Date.now() - startTime;
    
    const testResult = {
      name,
      duration,
      success: true,
      result: result || 'OK',
      timestamp: new Date().toISOString(),
    };
    
    results.performance.tests.push(testResult);
    console.log(`✅ ${name}: ${duration}ms`);
    return result;
    
  } catch (error) {
    const duration = Date.now() - startTime;
    
    const testResult = {
      name,
      duration,
      success: false,
      error: error.message,
      timestamp: new Date().toISOString(),
    };
    
    results.performance.tests.push(testResult);
    console.error(`❌ ${name}: ${duration}ms - ${error.message}`);
    return null;
  }
}

/**
 * Fonction utilitaire pour les appels API
 */
async function apiCall(method, endpoint, data = null) {
  try {
    const response = await api[method](endpoint, data);
    return response.data;
  } catch (error) {
    console.error(`Erreur API ${method.toUpperCase()} ${endpoint}:`, error.response?.data?.message || error.message);
    throw error;
  }
}

/**
 * Tests d'intégrité des données
 */
async function runIntegrityChecks() {
  console.log('\n' + '='.repeat(60));
  console.log('🔍 TESTS D\'INTÉGRITÉ DES DONNÉES');
  console.log('='.repeat(60));

  // 1. Vérifier le nombre total de CIs
  await measureTime('Comptage total des CIs', async () => {
    const response = await apiCall('get', '/ci?limit=1');
    results.integrity.totalCIs = response.pagination.total;
    return `${results.integrity.totalCIs} CIs trouvés`;
  });

  // 2. Vérifier le nombre total de relations
  await measureTime('Comptage total des relations', async () => {
    const response = await apiCall('get', '/relations?limit=1');
    results.integrity.totalRelations = response.pagination.total;
    return `${results.integrity.totalRelations} relations trouvées`;
  });

  // 3. Répartition par classe
  await measureTime('Répartition des CIs par classe', async () => {
    const classes = await apiCall('get', '/classes');
    for (const cls of classes.data) {
      const ciResponse = await apiCall('get', `/ci?class_id=${cls.class_id}&limit=1`);
      results.integrity.cisByClass[cls.name] = ciResponse.pagination.total;
    }
    return `${Object.keys(results.integrity.cisByClass).length} classes analysées`;
  });

  // 4. Répartition par type de relation
  await measureTime('Répartition des relations par type', async () => {
    const relTypes = await apiCall('get', '/relation-types');
    for (const relType of relTypes.data) {
      const relResponse = await apiCall('get', `/relations?rel_type_id=${relType.rel_type_id}&limit=1`);
      results.integrity.relationsByType[relType.name] = relResponse.pagination.total;
    }
    return `${Object.keys(results.integrity.relationsByType).length} types de relations analysés`;
  });

  // 5. Vérifier les CIs orphelins (sans relations)
  await measureTime('Détection des CIs orphelins', async () => {
    const response = await apiCall('get', '/ci?limit=100');
    let orphanCount = 0;
    
    for (const ci of response.data.slice(0, 50)) { // Test sur 50 CIs échantillon
      try {
        const relations = await apiCall('get', `/ci/${ci.ci_id}/relations?limit=1`);
        if (relations.pagination.total === 0) {
          orphanCount++;
        }
      } catch (error) {
        // Ignore les erreurs pour les CIs individuels
      }
    }
    
    results.integrity.orphanedCIs = orphanCount;
    return `${orphanCount} CIs orphelins détectés (sur échantillon de 50)`;
  });
}

/**
 * Tests de performance
 */
async function runPerformanceTests() {
  console.log('\n' + '='.repeat(60));
  console.log('⚡ TESTS DE PERFORMANCE');
  console.log('='.repeat(60));

  // 1. Recherche basique de CIs
  await measureTime('Recherche CIs (100 premiers)', async () => {
    const response = await apiCall('get', '/ci?limit=100');
    return `${response.data.length} CIs récupérés`;
  });

  // 2. Recherche de CIs avec pagination
  await measureTime('Recherche CIs avec pagination (offset 500)', async () => {
    const response = await apiCall('get', '/ci?limit=50&offset=500');
    return `${response.data.length} CIs récupérés`;
  });

  // 3. Recherche par classe spécifique
  await measureTime('Recherche CIs par classe (VirtualMachine)', async () => {
    const classes = await apiCall('get', '/classes');
    const vmClass = classes.data.find(c => c.name === 'VirtualMachine');
    if (vmClass) {
      const response = await apiCall('get', `/ci?class_id=${vmClass.class_id}&limit=100`);
      return `${response.data.length} VMs trouvées`;
    }
    return 'Classe VirtualMachine non trouvée';
  });

  // 4. Recherche par nom (partiel)
  await measureTime('Recherche CIs par nom (pattern)', async () => {
    const response = await apiCall('get', '/ci?search=SRV-&limit=50');
    return `${response.data.length} serveurs trouvés`;
  });

  // 5. Récupération d'un CI avec ses attributs
  await measureTime('Récupération CI avec attributs', async () => {
    const ciResponse = await apiCall('get', '/ci?limit=1');
    if (ciResponse.data.length > 0) {
      const ci = await apiCall('get', `/ci/${ciResponse.data[0].ci_id}`);
      return `CI ${ci.data.name} avec ${Object.keys(ci.data.attributes || {}).length} attributs`;
    }
    return 'Aucun CI trouvé';
  });

  // 6. Relations directes d'un CI
  await measureTime('Relations directes d\'un CI', async () => {
    const ciResponse = await apiCall('get', '/ci?limit=10');
    if (ciResponse.data.length > 0) {
      // Trouver un CI avec des relations
      for (const ci of ciResponse.data) {
        const relations = await apiCall('get', `/ci/${ci.ci_id}/relations?limit=50`);
        if (relations.data.length > 0) {
          return `${relations.data.length} relations trouvées pour ${ci.name}`;
        }
      }
    }
    return 'Aucune relation trouvée dans l\'échantillon';
  });

  // 7. Relations transitives (test de performance critique)
  await measureTime('Relations transitives (profondeur 2)', async () => {
    const ciResponse = await apiCall('get', '/ci?limit=5');
    if (ciResponse.data.length > 0) {
      const relations = await apiCall('get', `/ci/${ciResponse.data[0].ci_id}/relations/transitive?depth=2&limit=100`);
      return `${relations.data.length} relations transitives trouvées`;
    }
    return 'Aucun CI trouvé';
  });

  // 8. Relations transitives profondes (test de stress)
  await measureTime('Relations transitives (profondeur 4)', async () => {
    const ciResponse = await apiCall('get', '/ci?limit=1');
    if (ciResponse.data.length > 0) {
      const relations = await apiCall('get', `/ci/${ciResponse.data[0].ci_id}/relations/transitive?depth=4&limit=200`);
      return `${relations.data.length} relations transitives profondes trouvées`;
    }
    return 'Aucun CI trouvé';
  });

  // 9. Recherche de relations par type
  await measureTime('Recherche relations par type (RunsOn)', async () => {
    const relTypes = await apiCall('get', '/relation-types');
    const runsOnType = relTypes.data.find(rt => rt.name === 'RunsOn');
    if (runsOnType) {
      const relations = await apiCall('get', `/relations?rel_type_id=${runsOnType.rel_type_id}&limit=100`);
      return `${relations.data.length} relations RunsOn trouvées`;
    }
    return 'Type de relation RunsOn non trouvé';
  });

  // 10. Historique d'un CI (test système d'historisation)
  await measureTime('Historique d\'un CI', async () => {
    const ciResponse = await apiCall('get', '/ci?limit=5');
    if (ciResponse.data.length > 0) {
      for (const ci of ciResponse.data) {
        try {
          const history = await apiCall('get', `/ci/${ci.ci_id}/history?limit=10`);
          if (history.data.length > 0) {
            return `${history.data.length} entrées d'historique pour ${ci.name}`;
          }
        } catch (error) {
          // Continue avec le CI suivant
        }
      }
    }
    return 'Aucun historique trouvé dans l\'échantillon';
  });

  // 11. Test de charge - requêtes multiples parallèles
  await measureTime('Test de charge (10 requêtes parallèles)', async () => {
    const promises = [];
    for (let i = 0; i < 10; i++) {
      promises.push(apiCall('get', `/ci?limit=20&offset=${i * 20}`));
    }
    const results = await Promise.all(promises);
    const totalCIs = results.reduce((sum, result) => sum + result.data.length, 0);
    return `${totalCIs} CIs récupérés en parallèle`;
  });

  // 12. Test hiérarchie des classes
  await measureTime('Hiérarchie des classes', async () => {
    const hierarchy = await apiCall('get', '/classes/hierarchy');
    return `${hierarchy.data.length} classes dans la hiérarchie`;
  });
}

/**
 * Calcul des statistiques de performance
 */
function calculatePerformanceStats() {
  const successfulTests = results.performance.tests.filter(t => t.success);
  
  if (successfulTests.length === 0) {
    return;
  }

  const totalTime = successfulTests.reduce((sum, test) => sum + test.duration, 0);
  results.performance.summary.averageResponseTime = Math.round(totalTime / successfulTests.length);

  results.performance.summary.slowestQuery = successfulTests.reduce((slowest, test) => 
    test.duration > slowest.duration ? test : slowest
  );

  results.performance.summary.fastestQuery = successfulTests.reduce((fastest, test) => 
    test.duration < fastest.duration ? test : fastest
  );
}

/**
 * Affichage du rapport final
 */
function displayReport() {
  console.log('\n' + '='.repeat(60));
  console.log('📊 RAPPORT FINAL DE VALIDATION');
  console.log('='.repeat(60));

  // Intégrité des données
  console.log('\n🔍 INTÉGRITÉ DES DONNÉES:');
  console.log(`📦 Total CIs: ${results.integrity.totalCIs.toLocaleString()}`);
  console.log(`🔗 Total Relations: ${results.integrity.totalRelations.toLocaleString()}`);
  console.log(`🏷️ CIs orphelins: ${results.integrity.orphanedCIs}`);

  console.log('\n📋 Répartition par classe:');
  Object.entries(results.integrity.cisByClass)
    .sort(([,a], [,b]) => b - a)
    .forEach(([className, count]) => {
      console.log(`  - ${className}: ${count.toLocaleString()}`);
    });

  console.log('\n🔗 Répartition par type de relation:');
  Object.entries(results.integrity.relationsByType)
    .sort(([,a], [,b]) => b - a)
    .forEach(([relType, count]) => {
      console.log(`  - ${relType}: ${count.toLocaleString()}`);
    });

  // Performance
  console.log('\n⚡ PERFORMANCE:');
  const successfulTests = results.performance.tests.filter(t => t.success);
  const failedTests = results.performance.tests.filter(t => !t.success);
  
  console.log(`✅ Tests réussis: ${successfulTests.length}`);
  console.log(`❌ Tests échoués: ${failedTests.length}`);
  console.log(`📊 Temps de réponse moyen: ${results.performance.summary.averageResponseTime}ms`);
  
  if (results.performance.summary.fastestQuery) {
    console.log(`⚡ Requête la plus rapide: ${results.performance.summary.fastestQuery.name} (${results.performance.summary.fastestQuery.duration}ms)`);
  }
  
  if (results.performance.summary.slowestQuery) {
    console.log(`🐌 Requête la plus lente: ${results.performance.summary.slowestQuery.name} (${results.performance.summary.slowestQuery.duration}ms)`);
  }

  // Tests détaillés
  console.log('\n📋 DÉTAIL DES TESTS:');
  results.performance.tests.forEach(test => {
    const status = test.success ? '✅' : '❌';
    const result = test.success ? test.result : test.error;
    console.log(`  ${status} ${test.name}: ${test.duration}ms - ${result}`);
  });

  // Recommendations
  console.log('\n💡 RECOMMANDATIONS:');
  
  if (results.performance.summary.averageResponseTime > 1000) {
    console.log('⚠️ Temps de réponse moyen élevé (>1s) - Considérer l\'optimisation des index');
  }
  
  if (results.integrity.orphanedCIs > 10) {
    console.log('⚠️ Nombreux CIs orphelins détectés - Vérifier la logique de création des relations');
  }
  
  const slowTests = successfulTests.filter(t => t.duration > 5000);
  if (slowTests.length > 0) {
    console.log(`⚠️ ${slowTests.length} requêtes très lentes (>5s) détectées`);
  }

  if (failedTests.length === 0 && results.integrity.totalCIs >= 10000) {
    console.log('🎉 Excellent! Le système gère correctement la charge avec 10K+ CIs');
  }

  // Export des résultats
  console.log('\n💾 Sauvegarde du rapport...');
  const reportFile = `validation-report-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
  require('fs').writeFileSync(reportFile, JSON.stringify(results, null, 2));
  console.log(`📄 Rapport sauvegardé: ${reportFile}`);
}

/**
 * Fonction principale
 */
async function main() {
  console.log('🔍 VALIDATION ET PERFORMANCE - DONNÉES CMDB À GRANDE ÉCHELLE');
  console.log(`📡 API: ${API_BASE_URL}`);
  console.log(`🔐 Skip JWT: ${SKIP_JWT}`);

  try {
    // Vérification de la connexion API
    await apiCall('get', '/health');
    console.log('✅ Connexion API établie');

    // Tests d'intégrité
    await runIntegrityChecks();

    // Tests de performance
    await runPerformanceTests();

    // Calcul des statistiques
    calculatePerformanceStats();

    // Affichage du rapport
    displayReport();

    console.log('\n🎉 VALIDATION TERMINÉE AVEC SUCCÈS!');

  } catch (error) {
    console.error('\n❌ ERREUR LORS DE LA VALIDATION:', error.message);
    process.exit(1);
  }
}

// Vérifier si le script est exécuté directement
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { main, results };