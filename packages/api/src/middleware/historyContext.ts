/**
 * Middleware pour enrichir le contexte d'historisation avec les informations utilisateur
 */

import { Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthenticatedRequest } from '../types/auth';
import { HistoryContext } from '../types/history';

/**
 * Middleware qui enrichit la requête avec un contexte d'historisation
 * basé sur les informations d'authentification de l'utilisateur
 */
export const enrichHistoryContext = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  try {
    // Créer le contexte d'historique à partir des informations utilisateur
    const historyContext: HistoryContext = {
      user_id: req.user?.sub,
      user_name: req.user?.name || req.user?.preferred_username || req.user?.email || 'anonymous',
      request_id: uuidv4(),
      source_system: 'cmdb-api',
      api_endpoint: req.originalUrl,
      transaction_id: uuidv4(),
    };

    // Ajouter le contexte à la requête
    req.historyContext = historyContext;

    next();
  } catch (error) {
    // En cas d'erreur, créer un contexte minimal
    const fallbackContext: HistoryContext = {
      user_id: 'unknown',
      user_name: 'unknown',
      request_id: uuidv4(),
      source_system: 'cmdb-api',
      api_endpoint: req.originalUrl,
      transaction_id: uuidv4(),
    };

    req.historyContext = fallbackContext;
    next();
  }
};

/**
 * Middleware facultatif qui enrichit le contexte d'historique même sans authentification
 * Utile pour les endpoints publics qui peuvent quand même avoir besoin d'historisation
 */
export const enrichHistoryContextOptional = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  try {
    // Si pas déjà enrichi par le middleware d'auth
    if (!req.historyContext) {
      const historyContext: HistoryContext = {
        user_id: req.user?.sub || 'anonymous',
        user_name: req.user?.name || req.user?.preferred_username || req.user?.email || 'anonymous',
        request_id: uuidv4(),
        source_system: 'cmdb-api',
        api_endpoint: req.originalUrl,
        transaction_id: uuidv4(),
      };

      req.historyContext = historyContext;
    }

    next();
  } catch (error) {
    // En cas d'erreur, créer un contexte minimal
    const fallbackContext: HistoryContext = {
      user_id: 'anonymous',
      user_name: 'anonymous',
      request_id: uuidv4(),
      source_system: 'cmdb-api',
      api_endpoint: req.originalUrl,
      transaction_id: uuidv4(),
    };

    req.historyContext = fallbackContext;
    next();
  }
};
