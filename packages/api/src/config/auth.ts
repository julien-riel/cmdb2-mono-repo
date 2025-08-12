import { OIDCConfig } from '../types/auth';
import { loadEnvironmentConfig } from './environment';

// Charger la configuration d'environnement appropriée
const envConfig = loadEnvironmentConfig();

/**
 * Configuration complète de l'authentification
 */
export interface AuthConfig {
  oidc: OIDCConfig;
  jwt: {
    skipValidation: boolean; // Pour le développement
    cacheTtl: number; // TTL du cache JWKS en secondes
  };
  rateLimit: {
    windowMs: number; // Fenêtre de temps pour le rate limiting
    max: number; // Nombre maximum de requêtes par fenêtre
  };
}

/**
 * Configuration d'authentification par défaut
 */
export const authConfig: AuthConfig = {
  oidc: {
    issuer: envConfig.OIDC_ISSUER,
    jwksUri: envConfig.OIDC_JWKS_URI,
    audience: envConfig.OIDC_AUDIENCE,
    algorithms: envConfig.OIDC_ALGORITHMS.split(',').map(alg => alg.trim()),
    cacheTtl: envConfig.JWT_CACHE_TTL,
  },
  jwt: {
    skipValidation: envConfig.JWT_SKIP_VALIDATION,
    cacheTtl: envConfig.JWT_CACHE_TTL,
  },
  rateLimit: {
    windowMs: envConfig.AUTH_RATE_LIMIT_WINDOW_MS,
    max: envConfig.AUTH_RATE_LIMIT_MAX,
  },
};

/**
 * Valide la configuration d'authentification
 */
export function validateAuthConfig(): void {
  if (!authConfig.jwt.skipValidation) {
    if (!authConfig.oidc.issuer) {
      throw new Error('OIDC_ISSUER est requis quand JWT_SKIP_VALIDATION=false');
    }
    if (!authConfig.oidc.jwksUri) {
      throw new Error('OIDC_JWKS_URI est requis quand JWT_SKIP_VALIDATION=false');
    }
    if (!authConfig.oidc.audience) {
      throw new Error('OIDC_AUDIENCE est requis quand JWT_SKIP_VALIDATION=false');
    }
  }
}
