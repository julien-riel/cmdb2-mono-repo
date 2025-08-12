import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';
import { AuthConfig } from '../config/auth';
import { APIResponse } from '../types';
import { logger } from '../config/logger';

/**
 * Crée un middleware de rate limiting pour l'authentification
 */
export const createAuthRateLimit = (config: AuthConfig) => {
  return rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,

    // Headers standards
    standardHeaders: true,
    legacyHeaders: false,

    // Fonction de skip (bypasser pour certaines conditions)
    skip: (req: Request): boolean => {
      // Bypasser en développement ou en mode test si configuré
      if (
        (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') &&
        process.env.SKIP_RATE_LIMIT === 'true'
      ) {
        return true;
      }

      // Bypasser pour les endpoints de santé
      if (req.path.includes('/health') || req.path.includes('/api/')) {
        return req.path === '/api/health' || req.path === '/api/';
      }

      return false;
    },

    // Callback en cas de dépassement
    handler: (req: Request, res: Response) => {
      logger.warn("Rate limit d'authentification dépassé", {
        ip: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        endpoint: req.originalUrl,
        method: req.method,
        limit: config.rateLimit.max,
        windowMs: config.rateLimit.windowMs,
      });

      const response: APIResponse = {
        success: false,
        message: "Trop de tentatives d'authentification",
        errors: [
          `Limite de ${config.rateLimit.max} requêtes par ${config.rateLimit.windowMs / 1000 / 60} minutes dépassée`,
        ],
      };

      res.status(429).json(response);
    },
  });
};

/**
 * Rate limiting spécifique pour les tentatives d'authentification échouées
 */
export const createFailedAuthRateLimit = () => {
  return rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Seulement 5 tentatives échouées par fenêtre

    standardHeaders: true,
    legacyHeaders: false,

    // Seulement compter les échecs d'authentification
    skipSuccessfulRequests: true,

    handler: (req: Request, res: Response) => {
      logger.error("Rate limit pour échecs d'authentification dépassé", {
        ip: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        endpoint: req.originalUrl,
      });

      const response: APIResponse = {
        success: false,
        message: "Trop de tentatives d'authentification échouées",
        errors: ['Veuillez attendre avant de réessayer'],
      };

      res.status(429).json(response);
    },
  });
};

/**
 * Rate limiting global pour l'API
 */
export const createGlobalRateLimit = () => {
  return rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // 1000 requêtes par fenêtre par IP

    standardHeaders: true,
    legacyHeaders: false,

    skip: (req: Request): boolean => {
      // Bypasser en mode test
      if (process.env.NODE_ENV === 'test' && process.env.SKIP_RATE_LIMIT === 'true') {
        return true;
      }

      // Bypasser pour les endpoints de santé
      return req.path === '/api/health' || req.path === '/api/';
    },

    handler: (req: Request, res: Response) => {
      logger.warn('Rate limit global dépassé', {
        ip: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        endpoint: req.originalUrl,
      });

      const response: APIResponse = {
        success: false,
        message: 'Trop de requêtes',
        errors: ['Limite globale de requêtes dépassée'],
      };

      res.status(429).json(response);
    },
  });
};

/**
 * Middleware pour logger les tentatives d'authentification
 */
export const logAuthAttempts = (req: Request, res: Response, next: Function) => {
  const originalSend = res.send;

  res.send = function (data: any) {
    // Log seulement les tentatives d'auth (présence d'Authorization header)
    if (req.headers.authorization || req.headers['x-api-key']) {
      const isSuccess = res.statusCode < 400;

      logger.info(`Tentative d'authentification ${isSuccess ? 'réussie' : 'échouée'}`, {
        success: isSuccess,
        statusCode: res.statusCode,
        ip: req.ip || req.connection.remoteAddress,
        userAgent: req.headers['user-agent'],
        endpoint: req.originalUrl,
        method: req.method,
        hasAuthorization: !!req.headers.authorization,
        hasApiKey: !!req.headers['x-api-key'],
      });
    }

    return originalSend.call(this, data);
  };

  next();
};

/**
 * Utilitaire pour obtenir les statistiques de rate limiting
 */
export const getRateLimitStats = () => {
  // Cette fonction pourrait être étendue pour retourner des statistiques
  // depuis un store Redis ou en mémoire selon la configuration
  return {
    message: 'Rate limit stats not implemented yet',
    suggestion: 'Consider implementing with Redis store for production',
  };
};
