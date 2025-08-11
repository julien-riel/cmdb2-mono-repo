import { Request, Response } from 'express';
import { CIService } from '../services/CIService';
import { CIQueryFilters, CICreateRequest, CIUpdateRequest } from '../types/ci';
import { APIResponse } from '../types';
import { AuthenticatedRequest } from '../types/auth';
import { logger } from '../config/logger';
import { validateStringId, validateOptionalStringIdForFilter } from '../utils/validation';
import { ApiResponseHelper } from '../utils/apiResponse';

export class CIController {
  /**
   * GET /api/ci
   * Récupère tous les CI avec filtres et pagination
   */
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const page = req.query.page ? parseInt(req.query.page as string) : undefined;
      const offset = page ? (page - 1) * limit : (req.query.offset ? parseInt(req.query.offset as string) : 0);

      const filters: CIQueryFilters = {
        class_id: req.query.class_id
          ? validateOptionalStringIdForFilter(req.query.class_id as string, 'class_id')
          : undefined,
        class_name: req.query.class_name as string,
        status: req.query.status as any,
        env_id: req.query.env_id ? validateOptionalStringIdForFilter(req.query.env_id as string, 'env_id') : undefined,
        name: req.query.name as string,
        external_key: req.query.external_key as string,
        search: req.query.search as string,
        limit,
        offset,
      };

      const result = await CIService.getAll(filters);

      const response: APIResponse = {
        success: true,
        data: result.data,
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
        message: 'CI retrieved successfully',
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans CIController.getAll:', error);
      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la récupération des CI');
    }
  }

  /**
   * GET /api/ci/:id
   * Récupère un CI par son ID
   */
  static async getById(req: Request, res: Response): Promise<void> {
    try {
      const ciIdNum = validateStringId(req.params.id, 'CI ID');
      const ciId = ciIdNum.toString();

      const ci = await CIService.getById(ciId);

      if (!ci) {
        ApiResponseHelper.sendNotFound(res, 'CI', ciId);
        return;
      }

      ApiResponseHelper.sendSuccess(res, ci, 'CI retrieved successfully');
    } catch (error) {
      logger.error('Erreur dans CIController.getById:', error);

      if (error instanceof Error && error.message.includes('ID invalide')) {
        ApiResponseHelper.sendBadRequest(res, error.message);
        return;
      }

      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la récupération du CI');
    }
  }

  /**
   * POST /api/ci
   * Crée un nouveau CI
   */
  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const createData: CICreateRequest = req.body;

      // Validation basique
      if (!createData.class_id || !createData.name) {
        ApiResponseHelper.sendBadRequest(res, 'Données manquantes', ['class_id et name sont requis']);
        return;
      }

      const newCI = await CIService.create(createData, req.historyContext);
      ApiResponseHelper.sendSuccess(res, newCI, 'CI créé avec succès', 201);
    } catch (error) {
      logger.error('Erreur dans CIController.create:', error);

      // Check for validation errors that should return 400
      if (error instanceof Error) {
        if (
          error.message.includes("Impossible de créer une instance d'une classe abstraite") ||
          error.message.includes('Classe CI non trouvée') ||
          error.message.includes('Environnement non trouvé') ||
          error.message.includes('Un CI avec ce nom existe déjà dans cette classe') ||
          error.message.includes("Un CI avec l'external_key") ||
          error.message.includes('Attributs requis manquants') ||
          error.message.includes('ID invalide')
        ) {
          ApiResponseHelper.sendBadRequest(res, error.message);
          return;
        }
      }

      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la création du CI');
    }
  }

  /**
   * PUT /api/ci/:id
   * Met à jour un CI existant
   */
  static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const ciIdNum = validateStringId(req.params.id, 'CI ID');
      const ciId = ciIdNum.toString();

      const updateData: CIUpdateRequest = req.body;
      const updatedCI = await CIService.update(ciId, updateData, req.historyContext);

      ApiResponseHelper.sendSuccess(res, updatedCI, 'CI mis à jour avec succès');
    } catch (error) {
      logger.error('Erreur dans CIController.update:', error);

      if (error instanceof Error && error.message.includes('ID invalide')) {
        ApiResponseHelper.sendBadRequest(res, error.message);
        return;
      }

      if (error instanceof Error && error.message === 'CI non trouvé') {
        ApiResponseHelper.sendNotFound(res, 'CI');
        return;
      }

      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la mise à jour du CI');
    }
  }

  /**
   * DELETE /api/ci/:id
   * Supprime un CI
   */
  static async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const ciIdNum = validateStringId(req.params.id, 'CI ID');
      const ciId = ciIdNum.toString();

      await CIService.delete(ciId, req.historyContext);

      ApiResponseHelper.sendSuccess(res, null, 'CI supprimé avec succès');
    } catch (error) {
      logger.error('Erreur dans CIController.delete:', error);

      if (error instanceof Error && error.message.includes('ID invalide')) {
        ApiResponseHelper.sendBadRequest(res, error.message);
        return;
      }

      if (error instanceof Error && error.message === 'CI non trouvé') {
        ApiResponseHelper.sendNotFound(res, 'CI');
        return;
      }

      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la suppression du CI');
    }
  }

  /**
   * GET /api/ci/:id/history
   * Récupère l'historique d'un CI
   */
  static async getHistory(req: Request, res: Response): Promise<void> {
    try {
      const ciIdNum = validateStringId(req.params.id, 'CI ID');
      const ciId = ciIdNum.toString();
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;

      const history = await CIService.getHistory(ciId, limit);

      ApiResponseHelper.sendSuccess(res, history, 'History retrieved successfully');
    } catch (error) {
      logger.error('Erreur dans CIController.getHistory:', error);

      if (error instanceof Error && error.message.includes('ID invalide')) {
        ApiResponseHelper.sendBadRequest(res, error.message);
        return;
      }

      if (error instanceof Error && error.message === 'CI non trouvé') {
        ApiResponseHelper.sendNotFound(res, 'CI');
        return;
      }

      ApiResponseHelper.handleControllerError(res, error, "Erreur lors de la récupération de l'historique");
    }
  }

  /**
   * GET /api/ci/search
   * Recherche de CI par texte
   */
  static async search(req: Request, res: Response): Promise<void> {
    try {
      // Support both 'q' and 'search' parameters for flexibility
      const query = (req.query.q || req.query.search) as string;

      const filters: CIQueryFilters = {
        search: query,
        class_name: req.query.class_name as string,
        external_key: req.query.external_key as string,
        class_id: req.query.class_id
          ? validateOptionalStringIdForFilter(req.query.class_id as string, 'class_id')
          : undefined,
        env_id: req.query.env_id ? validateOptionalStringIdForFilter(req.query.env_id as string, 'env_id') : undefined,
        status: req.query.status as any,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        offset: req.query.page ? (parseInt(req.query.page as string) - 1) * 20 : 0,
      };

      // Use the same service method as getAll since it supports search
      const result = await CIService.getAll(filters);

      const response: APIResponse = {
        success: true,
        data: result.data,
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
        message: 'Search results retrieved successfully',
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans CIController.search:', error);
      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la recherche');
    }
  }
}
