#!/usr/bin/env node

/**
 * Script de validation de configuration pour le déploiement
 * Usage: npm run config:validate
 */

/* eslint-disable no-console */

import { loadEnvironmentConfig } from '../src/config/environment';
import { validateAuthConfig, authConfig } from '../src/config/auth';
import { JWTService } from '../src/services/JWTService';

async function validateConfiguration(): Promise<void> {
  console.log('🔍 Validation complète de la configuration CMDB API');
  console.log('===================================================');

  try {
    // 1. Charger la configuration
    console.log('\n📁 Chargement de la configuration...');
    const config = loadEnvironmentConfig();
    console.log('✅ Configuration chargée');

    // 2. Valider la configuration d'authentification
    console.log("\n🔐 Validation de l'authentification...");
    validateAuthConfig();
    console.log("✅ Configuration d'authentification valide");

    // 3. Tester la connectivité OIDC (si activée)
    if (!authConfig.jwt.skipValidation) {
      console.log('\n🌐 Test de connectivité OIDC...');

      try {
        const jwtService = new JWTService(authConfig.oidc);

        if (jwtService.isConfigured()) {
          console.log('✅ Service JWT configuré correctement');

          // Afficher les stats du cache
          const stats = jwtService.getCacheStats();
          console.log(`📊 Cache JWKS: ${stats.size} clés en cache`);
        } else {
          console.log('⚠️  Service JWT non configuré (configuration incomplète)');
        }
      } catch (error) {
        console.log(`❌ Erreur de connectivité OIDC: ${(error as Error).message}`);

        if (config.NODE_ENV === 'production') {
          throw new Error('Connectivité OIDC requise en production');
        } else {
          console.log('⚠️  Ignoré en environnement non-production');
        }
      }
    } else {
      console.log('⚠️  Authentification JWT désactivée - aucun test OIDC');
    }

    // 4. Vérifier les variables critiques selon l'environnement
    console.log("\n🎯 Validation spécifique à l'environnement...");

    const criticalChecks: string[] = [];

    switch (config.NODE_ENV) {
      case 'production':
        if (config.JWT_SKIP_VALIDATION) {
          criticalChecks.push('JWT_SKIP_VALIDATION ne doit pas être true en production');
        }
        if (config.CORS_ORIGIN === '*') {
          criticalChecks.push('CORS_ORIGIN ne doit pas être "*" en production');
        }
        if (config.LOG_LEVEL === 'debug') {
          criticalChecks.push('LOG_LEVEL ne devrait pas être "debug" en production');
        }
        break;

      case 'test':
        if (config.JWT_SKIP_VALIDATION) {
          console.log("⚠️  JWT_SKIP_VALIDATION=true détecté en test - assurez-vous que c'est intentionnel");
        }
        break;

      case 'development':
        if (!config.JWT_SKIP_VALIDATION) {
          console.log('ℹ️  JWT_SKIP_VALIDATION=false en développement - authentification active');
        }
        break;
    }

    if (criticalChecks.length > 0) {
      console.log('❌ Problèmes critiques détectés:');
      criticalChecks.forEach(check => console.log(`  - ${check}`));
      throw new Error("Configuration non conforme pour l'environnement");
    }

    console.log(`✅ Configuration validée pour l'environnement ${config.NODE_ENV}`);

    // 5. Résumé de sécurité
    console.log('\n🛡️  Résumé de sécurité:');
    console.log(`  Authentication: ${config.JWT_SKIP_VALIDATION ? '❌ Désactivée' : '✅ Activée'}`);
    console.log(`  CORS: ${config.CORS_ORIGIN === '*' ? '⚠️  Permissif' : '✅ Restreint'}`);
    console.log(`  Rate Limiting: ✅ ${config.AUTH_RATE_LIMIT_MAX} req/${config.AUTH_RATE_LIMIT_WINDOW_MS}ms`);
    console.log(`  Logs: ${config.LOG_LEVEL}`);

    console.log('\n🎉 Validation terminée avec succès !');
    console.log('Votre configuration est prête pour le déploiement.');
  } catch (error) {
    console.error('\n💥 Échec de la validation:');
    console.error((error as Error).message);
    console.error('\nCorrigez les problèmes avant le déploiement.');
    process.exit(1);
  }
}

// Exécuter la validation
validateConfiguration().catch(error => {
  console.error('Erreur inattendue:', error);
  process.exit(1);
});
