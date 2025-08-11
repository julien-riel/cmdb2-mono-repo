#!/usr/bin/env node

/**
 * Script utilitaire pour la configuration d'environnement
 * Usage: npm run config:setup [dev|test|prod]
 */

/* eslint-disable no-console */

import { loadEnvironmentConfig, displayConfigSummary } from '../src/config/environment';
import { validateAuthConfig } from '../src/config/auth';

const environment = process.argv[2] || 'development';

console.log('🔧 Configuration CMDB API - Authentification JWT');
console.log('================================================');

try {
  // Définir l'environnement
  process.env.NODE_ENV = environment;

  console.log(`\n🌍 Chargement de l'environnement: ${environment}`);

  // Charger la configuration
  const config = loadEnvironmentConfig();

  // Afficher le résumé
  displayConfigSummary(config);

  // Valider la configuration d'authentification
  console.log("\n🔍 Validation de la configuration d'authentification...");
  validateAuthConfig();
  console.log("✅ Configuration d'authentification validée");

  // Conseils selon l'environnement
  console.log('\n💡 Conseils pour cet environnement:');

  switch (environment) {
    case 'development':
      console.log('  📚 Mode développement:');
      console.log('    - Authentification JWT désactivée par défaut');
      console.log('    - CORS permissif pour faciliter les tests');
      console.log('    - Logs détaillés activés');
      console.log("    - Pour tester l'auth: mettez JWT_SKIP_VALIDATION=false dans .env.development");
      break;

    case 'test':
      console.log('  🧪 Mode test/staging:');
      console.log('    - Authentification JWT activée');
      console.log('    - Configurez votre fournisseur OIDC de test');
      console.log('    - Vérifiez que les endpoints sont accessibles');
      console.log('    - Testez les différents rôles utilisateur');
      break;

    case 'production':
      console.log('  🚀 Mode production:');
      console.log('    - Authentification JWT obligatoire');
      console.log('    - Utilisez des secrets pour les variables sensibles');
      console.log("    - Configurez le monitoring des erreurs d'auth");
      console.log("    - Mettez en place l'alerte en cas de problème JWKS");
      break;

    default:
      console.log('  ❓ Environnement personnalisé - vérifiez votre configuration');
  }

  console.log('\n✅ Configuration terminée avec succès !');
} catch (error) {
  console.error('\n❌ Erreur lors de la configuration:');
  console.error((error as Error).message);
  process.exit(1);
}
