import { Request, Response, NextFunction } from 'express';
import { APIResponse } from '../types';
import { logger } from '../config/logger';

/**
 * Middleware de gestion d'erreurs globale
 */
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  // _next: NextFunction,
): void => {
  // Log l'erreur
  logger.error('Erreur non gérée:', {
    message: error.message,
    stack: error.stack,
    method: req.method,
    url: req.originalUrl,
    body: req.body,
    query: req.query,
    params: req.params,
  });

  // Déterminer le code de statut HTTP
  let statusCode = 500;
  let message = 'Erreur interne du serveur';

  // Gestion des erreurs spécifiques
  if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'Données invalides';
  } else if (error.name === 'NotFoundError') {
    statusCode = 404;
    message = 'Ressource non trouvée';
  } else if (error.name === 'UnauthorizedError') {
    statusCode = 401;
    message = 'Non autorisé';
  } else if (error.name === 'ForbiddenError') {
    statusCode = 403;
    message = 'Accès interdit';
  } else if (error.name === 'ConflictError') {
    statusCode = 409;
    message = 'Conflit de données';
  }

  // Gestion des erreurs OpenAPI Validator
  let openApiErrors: string[] = [];
  if ((error as any).status) {
    // express-openapi-validator génère des erreurs avec une propriété status
    statusCode = (error as any).status;

    if (statusCode === 400) {
      message = 'Erreur de validation de la requête';
      // Si l'erreur contient des détails, les utiliser
      if ((error as any).errors) {
        openApiErrors = (error as any).errors.map((err: any) => err.message || err.toString());
      }
    } else if (statusCode === 404) {
      message = 'Endpoint non défini dans le schéma OpenAPI';
    } else if (statusCode === 500) {
      message = 'Erreur de validation de la réponse';
    }
  }

  // Construire la réponse d'erreur
  const response: APIResponse = {
    success: false,
    message,
    errors: openApiErrors.length > 0 ? openApiErrors : [error.message],
  };

  // En mode développement, inclure la stack trace
  if (process.env.NODE_ENV === 'development') {
    response.data = {
      stack: error.stack,
      name: error.name,
    };
  }

  res.status(statusCode).json(response);
};

/**
 * Middleware pour gérer les routes non trouvées
 */
export const notFoundHandler = (req: Request, res: Response): void => {
  const response: APIResponse = {
    success: false,
    message: 'Endpoint non trouvé',
    errors: [`Route ${req.method} ${req.originalUrl} n'existe pas`],
  };

  res.status(404).json(response);
};

/**
 * Wrapper pour les fonctions async pour capturer les erreurs
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Middleware de gestion des timeouts
 */
export const timeoutHandler = (timeoutMs: number = 30000) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Définir un timeout pour la requête
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        const response: APIResponse = {
          success: false,
          message: 'Timeout de la requête',
          errors: ['La requête a pris trop de temps à traiter'],
        };

        res.status(408).json(response);
      }
    }, timeoutMs);

    // Nettoyer le timeout quand la réponse est envoyée
    res.on('finish', () => {
      clearTimeout(timeout);
    });

    next();
  };
};

/**
 * Middleware de validation des paramètres numériques
 */
export const validateNumericParams = (paramNames: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const errors: string[] = [];

    for (const paramName of paramNames) {
      const value = req.params[paramName];

      if (value !== undefined) {
        const numValue = parseInt(value);

        if (isNaN(numValue) || numValue <= 0) {
          errors.push(`Le paramètre '${paramName}' doit être un nombre positif`);
        }
      }
    }

    if (errors.length > 0) {
      const response: APIResponse = {
        success: false,
        message: 'Paramètres invalides',
        errors,
      };

      res.status(400).json(response);
      return;
    }

    next();
  };
};

/**
 * Middleware de validation des paramètres de pagination
 */
export const validatePaginationParams = (req: Request, res: Response, next: NextFunction) => {
  const errors: string[] = [];

  // Valider limit
  if (req.query.limit !== undefined) {
    const limit = parseInt(req.query.limit as string);
    if (isNaN(limit) || limit < 1 || limit > 100) {
      errors.push('limit doit être un nombre entre 1 et 100');
    }
  }

  // Valider offset
  if (req.query.offset !== undefined) {
    const offset = parseInt(req.query.offset as string);
    if (isNaN(offset) || offset < 0) {
      errors.push('offset doit être un nombre positif ou zéro');
    }
  }

  if (errors.length > 0) {
    const response: APIResponse = {
      success: false,
      message: 'Paramètres de pagination invalides',
      errors,
    };

    res.status(400).json(response);
    return;
  }

  next();
};
