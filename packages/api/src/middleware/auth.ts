import { Response, NextFunction } from 'express';
import {
  AuthenticatedRequest,
  UnauthorizedError,
  InvalidTokenError,
  TokenExtractionOptions,
  AuthenticatedUser,
} from '../types/auth';
import { JWTService } from '../services/JWTService';
import { APIResponse } from '../types';
import { logger } from '../config/logger';

/**
 * Middleware d'authentification JWT
 * Valide les tokens JWT et enrichit la requête avec les informations utilisateur
 */
export const authenticateJWT = (jwtService: JWTService, options: TokenExtractionOptions = {}) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 1. Extraction du token depuis la requête
      const token = extractTokenFromRequest(req, options);

      if (!token) {
        throw new UnauthorizedError("Token d'authentification manquant");
      }

      // 2. Validation du token JWT
      const user = await jwtService.validateToken(token);

      // 3. Vérification des claims obligatoires
      validateRequiredClaims(user);

      // 4. Enrichissement de la requête
      req.user = user;
      req.token = token;

      // 5. Log de l'authentification réussie
      logger.info('Authentification réussie', {
        userId: user.sub,
        userName: user.name || user.preferred_username,
        email: user.email,
        endpoint: req.originalUrl,
        method: req.method,
        userAgent: req.headers['user-agent'],
        ip: req.ip || req.connection.remoteAddress,
      });

      next();
    } catch (error) {
      handleAuthError(error, req, res);
    }
  };
};

/**
 * Middleware d'authentification optionnelle
 * N'échoue pas si le token est absent, mais valide s'il est présent
 */
export const authenticateJWTOptional = (jwtService: JWTService, options: TokenExtractionOptions = {}) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractTokenFromRequest(req, options);

      if (token) {
        const user = await jwtService.validateToken(token);
        validateRequiredClaims(user);

        req.user = user;
        req.token = token;

        logger.debug('Authentification optionnelle réussie', {
          userId: user.sub,
          endpoint: req.originalUrl,
        });
      }

      next();
    } catch (error) {
      // En mode optionnel, on log l'erreur mais on continue
      logger.warn('Authentification optionnelle échouée', {
        error: error instanceof Error ? error.message : String(error),
        endpoint: req.originalUrl,
      });

      next();
    }
  };
};

/**
 * Middleware de vérification des rôles
 * À utiliser après le middleware d'authentification
 */
export const requireRoles = (requiredRoles: string[], requireAll: boolean = false) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      const response: APIResponse = {
        success: false,
        message: 'Authentification requise',
        errors: ['Utilisateur non authentifié'],
      };
      res.status(401).json(response);
      return;
    }

    const userRoles = req.user.roles || [];
    const hasRequiredRoles = requireAll
      ? requiredRoles.every(role => userRoles.includes(role))
      : requiredRoles.some(role => userRoles.includes(role));

    if (!hasRequiredRoles) {
      logger.warn('Accès refusé - rôles insuffisants', {
        userId: req.user.sub,
        userRoles,
        requiredRoles,
        requireAll,
        endpoint: req.originalUrl,
      });

      const response: APIResponse = {
        success: false,
        message: 'Accès interdit',
        errors: [`Rôles requis: ${requiredRoles.join(requireAll ? ' ET ' : ' OU ')}`],
      };
      res.status(403).json(response);
      return;
    }

    next();
  };
};

/**
 * Middleware pour les endpoints publics (bypass de l'authentification)
 */
export const publicEndpoint = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  // Marquer la requête comme publique pour d'autres middlewares
  (req as any).isPublic = true;
  next();
};

/**
 * Extrait le token JWT de la requête
 * Supporte plusieurs formats: Authorization Bearer, X-API-Key
 */
function extractTokenFromRequest(req: AuthenticatedRequest, options: TokenExtractionOptions): string | null {
  const { allowApiKey = true, requireBearer = false } = options;

  // 1. Header Authorization: Bearer <token>
  const authHeader = req.headers.authorization;
  if (authHeader) {
    if (authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7); // Enlever "Bearer "
    } else if (!requireBearer) {
      // Accepter aussi sans le préfixe Bearer si pas strictement requis
      return authHeader;
    }
  }

  // 2. Header X-API-Key (si autorisé)
  if (allowApiKey) {
    const apiKeyHeader = req.headers['x-api-key'];
    if (apiKeyHeader && typeof apiKeyHeader === 'string') {
      return apiKeyHeader;
    }
  }

  // 3. Query parameter (déconseillé en production, mais utile pour dev/debug)
  if (process.env.NODE_ENV === 'development') {
    const tokenQuery = req.query.token;
    if (tokenQuery && typeof tokenQuery === 'string') {
      return tokenQuery;
    }
  }

  return null;
}

/**
 * Valide que les claims obligatoires sont présents
 */
function validateRequiredClaims(user: AuthenticatedUser): void {
  if (!user.sub) {
    throw new InvalidTokenError('Token invalide - subject (sub) manquant');
  }

  // Vérifier l'expiration
  if (user.exp && user.exp < Math.floor(Date.now() / 1000)) {
    throw new InvalidTokenError('Token expiré');
  }

  // Vérifier nbf (not before)
  if (user.nbf && user.nbf > Math.floor(Date.now() / 1000)) {
    throw new InvalidTokenError('Token pas encore valide');
  }
}

/**
 * Gère les erreurs d'authentification et retourne une réponse appropriée
 */
function handleAuthError(error: any, req: AuthenticatedRequest, res: Response): void {
  let statusCode = 401;
  let message = "Erreur d'authentification";
  let errorCode = 'AUTH_ERROR';

  if (error instanceof UnauthorizedError) {
    statusCode = 401;
    message = error.message;
    errorCode = error.code;
  } else if (error instanceof InvalidTokenError) {
    statusCode = 401;
    message = error.message;
    errorCode = error.code;
  } else if (error.name === 'ForbiddenError') {
    statusCode = 403;
    message = error.message || 'Accès interdit';
    errorCode = 'FORBIDDEN';
  }

  // Log de l'erreur d'authentification
  logger.warn("Erreur d'authentification", {
    error: error instanceof Error ? error.message : String(error),
    errorCode,
    statusCode,
    endpoint: req.originalUrl,
    method: req.method,
    userAgent: req.headers['user-agent'],
    ip: req.ip || req.connection.remoteAddress,
    authorization: req.headers.authorization ? 'présent' : 'absent',
  });

  const response: APIResponse = {
    success: false,
    message,
    errors: [error instanceof Error ? error.message : String(error)],
  };

  // En mode développement, inclure plus de détails
  if (process.env.NODE_ENV === 'development') {
    response.data = {
      errorCode,
      stack: error instanceof Error ? error.stack : undefined,
    };
  }

  res.status(statusCode).json(response);
}

/**
 * Utilitaire pour créer un middleware d'authentification avec configuration personnalisée
 */
export function createAuthMiddleware(
  jwtService: JWTService,
  config: {
    optional?: boolean;
    allowApiKey?: boolean;
    requireBearer?: boolean;
    roles?: string[];
    requireAllRoles?: boolean;
  },
) {
  const { optional = false, roles, requireAllRoles = false, ...tokenOptions } = config;

  const authMiddleware = optional
    ? authenticateJWTOptional(jwtService, tokenOptions)
    : authenticateJWT(jwtService, tokenOptions);

  if (roles && roles.length > 0) {
    return [authMiddleware, requireRoles(roles, requireAllRoles)];
  }

  return authMiddleware;
}
