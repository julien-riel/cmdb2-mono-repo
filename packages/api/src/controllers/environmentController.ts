import { Request, Response } from 'express';
import { CIService } from '../services/CIService';
import { ApiResponseHelper } from '../utils/apiResponse';
import { logger } from '../config/logger';

export class EnvironmentController {
  /**
   * GET /api/environments
   * Récupère tous les environnements
   */
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const environments = await CIService.getEnvironments();
      ApiResponseHelper.sendSuccess(res, environments, 'Environments retrieved successfully');
    } catch (error) {
      logger.error('Erreur dans EnvironmentController.getAll:', error);
      ApiResponseHelper.handleControllerError(res, error, 'Error retrieving environments');
    }
  }

  /**
   * GET /api/environments/:id
   * Récupère un environnement par ID
   */
  static async getById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const environments = await CIService.getEnvironments();
      const environment = environments.find(env => env.env_id.toString() === id);

      if (!environment) {
        ApiResponseHelper.sendNotFound(res, 'Environment', id);
        return;
      }

      ApiResponseHelper.sendSuccess(res, environment, 'Environment retrieved successfully');
    } catch (error) {
      logger.error('Erreur dans EnvironmentController.getById:', error);
      ApiResponseHelper.handleControllerError(res, error, 'Error retrieving environment');
    }
  }
}
