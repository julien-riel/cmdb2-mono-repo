import jwt from 'jsonwebtoken';
import jwksClient from 'jwks-client';
import { OIDCConfig, AuthenticatedUser, InvalidTokenError, TokenExpiredError } from '../types/auth';
import { logger } from '../config/logger';

/**
 * Service centralisé pour la validation des tokens JWT
 * Gère la récupération des clés JWKS et la validation des tokens
 */
export class JWTService {
  private jwksClient: ReturnType<typeof jwksClient>;
  private keyCache = new Map<string, string>();

  constructor(private config: OIDCConfig) {
    // Configuration du client JWKS simplifiée pour éviter les erreurs de cache
    this.jwksClient = jwksClient({
      jwksUri: config.jwksUri,
      cache: false, // Désactiver le cache pour éviter les erreurs
      rateLimit: false, // Désactiver le rate limiting en dev
      timeout: 30000, // 30 secondes de timeout
      strictSsl: false, // Désactiver pour le développement local
    });

    logger.info('JWTService initialisé', {
      jwksUri: config.jwksUri,
      issuer: config.issuer,
      audience: config.audience,
      algorithms: config.algorithms,
    });
  }

  /**
   * Valide un token JWT et retourne les informations utilisateur
   */
  async validateToken(token: string): Promise<AuthenticatedUser> {
    try {
      // Debug: log token information
      logger.debug('Validation du token JWT', {
        tokenLength: token ? token.length : 0,
        tokenPrefix: token ? token.substring(0, 50) : 'null/undefined',
        tokenType: typeof token,
      });

      // 1. Décoder le header pour obtenir le 'kid' (Key ID)
      const decoded = jwt.decode(token, { complete: true });

      if (!decoded || !decoded.header) {
        logger.debug('Échec du décodage JWT', {
          decoded: decoded,
          hasHeader: decoded ? !!decoded.header : false,
        });
        throw new InvalidTokenError('Token JWT invalide - header manquant');
      }

      const { kid } = decoded.header;

      if (!kid) {
        throw new InvalidTokenError('Token JWT invalide - kid manquant dans le header');
      }

      // 2. Récupérer la clé publique correspondante
      const signingKey = await this.getSigningKey(kid);

      // 3. Vérifier et décoder le token avec la clé publique
      const payload = jwt.verify(token, signingKey, {
        issuer: this.config.issuer,
        audience: this.config.audience,
        algorithms: this.config.algorithms as jwt.Algorithm[],
        clockTolerance: 30, // 30 secondes de tolérance pour l'horloge
      }) as any;

      // 4. Construire l'objet utilisateur à partir des claims
      const user: AuthenticatedUser = {
        sub: payload.sub,
        name: payload.name,
        email: payload.email,
        preferred_username: payload.preferred_username,
        given_name: payload.given_name,
        family_name: payload.family_name,
        roles: this.extractRoles(payload),
        scope: payload.scope,
        iss: payload.iss,
        aud: payload.aud,
        exp: payload.exp,
        iat: payload.iat,
        nbf: payload.nbf,
        jti: payload.jti,
        azp: payload.azp,
        session_state: payload.session_state,
      };

      logger.debug('Token JWT validé avec succès', {
        sub: user.sub,
        name: user.name,
        email: user.email,
        roles: user.roles,
        exp: user.exp,
      });

      return user;
    } catch (error) {
      this.handleJWTError(error);
      throw error; // Cette ligne ne sera jamais atteinte, mais TypeScript l'exige
    }
  }

  /**
   * Récupère la clé de signature depuis JWKS avec mise en cache
   */
  private async getSigningKey(kid: string): Promise<string> {
    try {
      // Vérifier le cache local d'abord
      if (this.keyCache.has(kid)) {
        logger.debug('Clé JWKS trouvée dans le cache', { kid });
        return this.keyCache.get(kid)!;
      }

      let signingKey: string;

      try {
        // Essayer d'utiliser le client JWKS d'abord
        logger.debug('Récupération de la clé via jwks-client', { kid });
        const key = await this.jwksClient.getSigningKey(kid);
        signingKey = key.getPublicKey();
        logger.debug('Clé récupérée via jwks-client', { kid });
      } catch (clientError) {
        // Fallback: récupération manuelle des clés JWKS
        logger.debug('Échec du client JWKS, tentative manuelle', {
          kid,
          error: clientError instanceof Error ? clientError.message : String(clientError),
        });
        signingKey = await this.fetchJWKSManually(kid);
      }

      // Mettre en cache pour les prochaines utilisations
      this.keyCache.set(kid, signingKey);

      logger.debug('Clé JWKS récupérée et mise en cache', { kid });

      return signingKey;
    } catch (error) {
      logger.error('Erreur lors de la récupération de la clé JWKS', {
        kid,
        error: error instanceof Error ? error.message : String(error),
        jwksUri: this.config.jwksUri,
      });

      throw new InvalidTokenError(`Impossible de récupérer la clé de signature: ${kid}`);
    }
  }

  /**
   * Récupération manuelle des clés JWKS en cas de problème avec le client
   */
  private async fetchJWKSManually(kid: string): Promise<string> {
    try {
      logger.debug('Récupération manuelle des clés JWKS', { kid, jwksUri: this.config.jwksUri });

      const response = await fetch(this.config.jwksUri);
      if (!response.ok) {
        throw new Error(`Erreur HTTP ${response.status}: ${response.statusText}`);
      }

      const jwks: any = await response.json();
      logger.debug('JWKS récupéré', { keysCount: jwks.keys?.length });

      if (!jwks.keys || !Array.isArray(jwks.keys)) {
        throw new Error('Format JWKS invalide: pas de tableau "keys"');
      }

      const key = jwks.keys.find((k: any) => k.kid === kid);
      if (!key) {
        throw new Error(`Clé avec kid "${kid}" non trouvée dans JWKS`);
      }

      logger.debug('Clé trouvée dans JWKS', { kid, kty: key.kty, use: key.use });

      // Construire la clé publique PEM à partir de la clé RSA
      if (key.kty === 'RSA' && key.x5c && key.x5c[0]) {
        const cert = key.x5c[0];
        const pemKey = `-----BEGIN CERTIFICATE-----\n${cert.match(/.{1,64}/g)?.join('\n') || cert}\n-----END CERTIFICATE-----`;
        logger.debug('Clé PEM construite à partir du certificat');
        return pemKey;
      } else if (key.kty === 'RSA' && key.n && key.e) {
        // Fallback: construction manuelle de la clé RSA (plus complexe, non implémenté ici)
        logger.warn(
          'Construction de clé RSA à partir de n/e non implémentée, utilisation du certificat x5c uniquement',
        );
        throw new Error('Impossible de construire la clé publique RSA sans certificat x5c');
      } else {
        throw new Error(`Type de clé non supporté: ${key.kty}`);
      }
    } catch (error) {
      logger.error('Erreur lors de la récupération manuelle JWKS', {
        kid,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Extrait les rôles/groupes du payload JWT
   * Supporte différents formats selon le fournisseur OIDC
   */
  private extractRoles(payload: any): string[] {
    const roles: string[] = [];

    // Microsoft Azure AD
    if (payload.roles && Array.isArray(payload.roles)) {
      roles.push(...payload.roles);
    }

    // Groups claim (Azure AD, autres)
    if (payload.groups && Array.isArray(payload.groups)) {
      roles.push(...payload.groups);
    }

    // Keycloak resource access
    if (payload.resource_access) {
      Object.values(payload.resource_access as any).forEach((resource: any) => {
        if (resource.roles && Array.isArray(resource.roles)) {
          roles.push(...resource.roles);
        }
      });
    }

    // Keycloak realm access
    if (payload.realm_access && payload.realm_access.roles) {
      roles.push(...payload.realm_access.roles);
    }

    // Auth0 custom claims
    if (payload['https://cmdb.local/roles'] && Array.isArray(payload['https://cmdb.local/roles'])) {
      roles.push(...payload['https://cmdb.local/roles']);
    }

    // Scope-based roles (format: "role:admin role:user")
    if (payload.scope && typeof payload.scope === 'string') {
      const scopeRoles = payload.scope
        .split(' ')
        .filter((scope: string) => scope.startsWith('role:'))
        .map((scope: string) => scope.replace('role:', ''));
      roles.push(...scopeRoles);
    }

    // Supprimer les doublons et retourner
    return [...new Set(roles)];
  }

  /**
   * Gère les différents types d'erreurs JWT et les convertit en erreurs métier
   */
  private handleJWTError(error: any): never {
    if (error instanceof jwt.TokenExpiredError) {
      logger.warn('Token JWT expiré', {
        expiredAt: error.expiredAt,
        now: new Date(),
      });
      throw new TokenExpiredError('Token expiré');
    }

    if (error instanceof jwt.JsonWebTokenError) {
      logger.warn('Token JWT invalide', {
        message: error.message,
        name: error.name,
      });
      throw new InvalidTokenError(`Token invalide: ${error.message}`);
    }

    if (error instanceof jwt.NotBeforeError) {
      logger.warn('Token JWT pas encore valide', {
        date: error.date,
        now: new Date(),
      });
      throw new InvalidTokenError('Token pas encore valide');
    }

    // Erreurs réseau ou JWKS
    if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      logger.error('Erreur de connexion au serveur JWKS', {
        code: error.code,
        message: error.message,
        jwksUri: this.config.jwksUri,
      });
      throw new InvalidTokenError("Serveur d'authentification indisponible");
    }

    // Autres erreurs
    logger.error('Erreur inattendue lors de la validation JWT', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    throw new InvalidTokenError('Erreur de validation du token');
  }

  /**
   * Nettoie le cache des clés (utile pour la rotation des clés)
   */
  clearKeyCache(): void {
    this.keyCache.clear();
    logger.info('Cache des clés JWKS vidé');
  }

  /**
   * Retourne les statistiques du cache
   */
  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.keyCache.size,
      keys: Array.from(this.keyCache.keys()),
    };
  }

  /**
   * Vérifie si le service est correctement configuré
   */
  isConfigured(): boolean {
    return !!(this.config.issuer && this.config.jwksUri && this.config.audience && this.config.algorithms.length > 0);
  }
}
