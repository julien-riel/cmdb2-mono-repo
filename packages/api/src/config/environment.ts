/**
 * Utilitaire pour charger la configuration d'environnement appropriée
 */

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { logger } from './logger';

export interface EnvironmentConfig {
  NODE_ENV: string;
  PORT: number;

  // Base de données
  DB_HOST: string;
  DB_PORT: number;
  DB_NAME: string;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_SCHEMA: string;

  // Logging
  LOG_LEVEL: string;

  // CORS
  CORS_ORIGIN: string;

  // Authentification
  OIDC_ISSUER: string;
  OIDC_JWKS_URI: string;
  OIDC_AUDIENCE: string;
  OIDC_ALGORITHMS: string;
  JWT_SKIP_VALIDATION: boolean;
  JWT_CACHE_TTL: number;
  SKIP_JWT: boolean;

  // Rate limiting
  AUTH_RATE_LIMIT_WINDOW_MS: number;
  AUTH_RATE_LIMIT_MAX: number;
}

/**
 * Charge la configuration d'environnement appropriée
 */
export function loadEnvironmentConfig(): EnvironmentConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';

  // Charger le fichier .env par défaut
  const defaultEnvPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(defaultEnvPath)) {
    dotenv.config({ path: defaultEnvPath });
  }

  // Charger le fichier spécifique à l'environnement (sans override pour que les variables d'environnement aient la priorité)
  const envSpecificPath = path.resolve(process.cwd(), `.env.${nodeEnv}`);
  if (fs.existsSync(envSpecificPath)) {
    logger.info(`📁 Chargement de la configuration: .env.${nodeEnv}`);
    dotenv.config({ path: envSpecificPath, override: false });
  } else {
    logger.warn(`⚠️  Fichier .env.${nodeEnv} non trouvé, utilisation de la configuration par défaut`);
  }

  // Parse DATABASE_URL if provided (takes precedence over individual variables)
  let dbHost = process.env.DB_HOST || 'localhost';
  let dbPort = parseInt(process.env.DB_PORT || '5432');
  let dbName = process.env.DB_NAME || 'cmdb';
  let dbUser = process.env.DB_USER || 'postgres';
  let dbPassword = process.env.DB_PASSWORD || 'password';

  if (process.env.DATABASE_URL) {
    try {
      const url = new URL(process.env.DATABASE_URL);
      dbHost = url.hostname;
      dbPort = parseInt(url.port || '5432');
      dbName = url.pathname.slice(1); // Remove leading slash
      dbUser = url.username;
      dbPassword = decodeURIComponent(url.password);
      logger.info(`📦 Using DATABASE_URL for database configuration`);
    } catch (error) {
      logger.error('❌ Invalid DATABASE_URL format', error);
    }
  }

  // Validation et conversion des types
  const config: EnvironmentConfig = {
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: parseInt(process.env.PORT || '3000'),

    // Base de données
    DB_HOST: dbHost,
    DB_PORT: dbPort,
    DB_NAME: dbName,
    DB_USER: dbUser,
    DB_PASSWORD: dbPassword,
    DB_SCHEMA: process.env.DB_SCHEMA || 'cmdb',

    // Logging
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',

    // CORS
    CORS_ORIGIN: process.env.CORS_ORIGIN || '*',

    // Authentification
    OIDC_ISSUER: process.env.OIDC_ISSUER || 'https://your-oidc-provider.com',
    OIDC_JWKS_URI: process.env.OIDC_JWKS_URI || 'https://your-oidc-provider.com/.well-known/jwks.json',
    OIDC_AUDIENCE: process.env.OIDC_AUDIENCE || 'your-client-id',
    OIDC_ALGORITHMS: process.env.OIDC_ALGORITHMS || 'RS256',
    JWT_SKIP_VALIDATION: process.env.JWT_SKIP_VALIDATION === 'true',
    JWT_CACHE_TTL: parseInt(process.env.JWT_CACHE_TTL || '3600'),
    SKIP_JWT: process.env.SKIP_JWT === 'true',

    // Rate limiting
    AUTH_RATE_LIMIT_WINDOW_MS: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS || '900000'),
    AUTH_RATE_LIMIT_MAX: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '100'),
  };

  // Validation de la configuration en production
  if (nodeEnv === 'production') {
    validateProductionConfig(config);
  }

  return config;
}

/**
 * Valide la configuration pour la production
 */
function validateProductionConfig(config: EnvironmentConfig): void {
  const errors: string[] = [];

  // Vérifications de sécurité obligatoires en production
  if (config.JWT_SKIP_VALIDATION) {
    errors.push('JWT_SKIP_VALIDATION ne peut pas être true en production');
  }

  if (config.SKIP_JWT) {
    errors.push('SKIP_JWT ne peut pas être true en production');
  }

  if (config.CORS_ORIGIN === '*') {
    errors.push('CORS_ORIGIN ne peut pas être "*" en production');
  }

  if (config.OIDC_ISSUER.includes('localhost') || config.OIDC_ISSUER.includes('your-oidc-provider')) {
    errors.push('OIDC_ISSUER doit être configuré avec un fournisseur réel en production');
  }

  if (config.DB_PASSWORD === 'password' || config.DB_PASSWORD.length < 8) {
    errors.push('DB_PASSWORD doit être sécurisé en production');
  }

  if (errors.length > 0) {
    logger.error('❌ Erreurs de configuration de production:');
    errors.forEach(error => logger.error(`  - ${error}`));
    throw new Error('Configuration de production invalide');
  }

  logger.info('✅ Configuration de production validée');
}

/**
 * Affiche un résumé de la configuration chargée
 */
export function displayConfigSummary(config: EnvironmentConfig): void {
  logger.info('\n📋 Configuration chargée:');
  logger.info(`  🌍 Environnement: ${config.NODE_ENV}`);
  logger.info(`  🚪 Port: ${config.PORT}`);
  logger.info(`  🗃️  Base de données: ${config.DB_HOST}:${config.DB_PORT}/${config.DB_NAME}`);
  logger.info(`  📝 Log level: ${config.LOG_LEVEL}`);
  logger.info(`  🔐 JWT Skip Validation: ${config.JWT_SKIP_VALIDATION}`);
  logger.info(`  🌐 CORS Origin: ${config.CORS_ORIGIN}`);

  if (!config.JWT_SKIP_VALIDATION) {
    logger.info(`  🔑 OIDC Issuer: ${config.OIDC_ISSUER}`);
    logger.info(`  🎫 OIDC Audience: ${config.OIDC_AUDIENCE}`);
    logger.info(`  ⏱️  JWT Cache TTL: ${config.JWT_CACHE_TTL}s`);
    logger.info(`  🚦 Rate Limit: ${config.AUTH_RATE_LIMIT_MAX} req/${config.AUTH_RATE_LIMIT_WINDOW_MS}ms`);
  } else {
    logger.warn('  ⚠️  Mode développement: Authentification JWT désactivée');
  }
}
