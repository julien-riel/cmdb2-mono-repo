import { Request, Response } from 'express';
import { ApiResponseHelper } from '../utils/apiResponse';
import { RelationService } from '../services/RelationService';
import {
  RelationQueryFilters,
  CIRelationCreateRequest,
  CIRelationUpdateRequest,
  RelationTypeCreateRequest,
  RelationTypeUpdateRequest,
} from '../types/relations';
import { APIResponse } from '../types';
import { AuthenticatedRequest } from '../types/auth';
import { logger } from '../config/logger';
import { validateStringId, validateOptionalStringIdForFilter } from '../utils/validation';

export class RelationController {
  /**
   * GET /api/relations
   * Récupère toutes les relations avec filtres et pagination
   */
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const page = req.query.page ? parseInt(req.query.page as string) : undefined;
      const offset = page ? (page - 1) * limit : (req.query.offset ? parseInt(req.query.offset as string) : 0);

      const filters: RelationQueryFilters = {
        rel_type_id: req.query.rel_type_id
          ? validateOptionalStringIdForFilter(req.query.rel_type_id as string, 'rel_type_id')
          : undefined,
        src_ci_id: req.query.src_ci_id
          ? validateOptionalStringIdForFilter(req.query.src_ci_id as string, 'src_ci_id')
          : undefined,
        dst_ci_id: req.query.dst_ci_id
          ? validateOptionalStringIdForFilter(req.query.dst_ci_id as string, 'dst_ci_id')
          : undefined,
        status: req.query.status as string,
        src_class_id: req.query.src_class_id
          ? validateOptionalStringIdForFilter(req.query.src_class_id as string, 'src_class_id')
          : undefined,
        dst_class_id: req.query.dst_class_id
          ? validateOptionalStringIdForFilter(req.query.dst_class_id as string, 'dst_class_id')
          : undefined,
        limit,
        offset,
      };

      const result = await RelationService.getAll(filters);

      const response: APIResponse = {
        success: true,
        data: result.data,
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans RelationController.getAll:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la récupération des relations',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/relations/:id
   * Récupère une relation par son ID
   */
  static async getById(req: Request, res: Response): Promise<void> {
    try {
      const relIdNum = validateStringId(req.params.id, 'relation ID');
      const relId = relIdNum.toString();

      const relation = await RelationService.getById(relId);

      if (!relation) {
        ApiResponseHelper.sendNotFound(res, 'Relation non trouvée');
        return;
      }

      ApiResponseHelper.sendSuccess(res, relation, 'Operation successful');
    } catch (error) {
      logger.error('Erreur dans RelationController.getById:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la récupération de la relation',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(500).json(response);
    }
  }

  /**
   * GET /api/ci/:id/relations
   * Récupère les relations d'un CI spécifique
   */
  static async getByCIId(req: Request, res: Response): Promise<void> {
    try {
      const ciIdNum = validateStringId(req.params.id, 'CI ID');
      const ciId = ciIdNum.toString();

      const relationGraph = await RelationService.getByCIId(ciId);

      ApiResponseHelper.sendSuccess(res, relationGraph, 'Operation successful');
    } catch (error) {
      logger.error('Erreur dans RelationController.getByCIId:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      // Si l'erreur indique que le CI n'est pas trouvé, retourner 404
      if (error instanceof Error && error.message.includes('CI non trouvé')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(404).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la récupération des relations du CI',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/relations
   * Crée une nouvelle relation
   */
  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const createData: CIRelationCreateRequest = req.body;

      // Validation basique
      if (!createData.rel_type_id || !createData.src_ci_id || !createData.dst_ci_id) {
        const response: APIResponse = {
          success: false,
          message: 'Données manquantes',
          errors: ['rel_type_id, src_ci_id et dst_ci_id sont requis'],
        };
        res.status(400).json(response);
        return;
      }

      const newRelation = await RelationService.create(createData, req.historyContext);

      const response: APIResponse = {
        success: true,
        data: newRelation,
        message: 'Relation créée avec succès',
      };

      res.status(201).json(response);
    } catch (error) {
      logger.error('Error in controller:', error);

      // Check for validation errors that should return 400
      if (error instanceof Error) {
        if (
          error.message.includes('CI non trouvé') ||
          error.message.includes('CI source non trouvé') ||
          error.message.includes('CI destination non trouvé') ||
          error.message.includes('not found') ||
          error.message.includes('non trouvée') ||
          error.message.includes('Type de relation non trouvé') ||
          error.message.includes('existe déjà') ||
          error.message.includes('ID invalide') ||
          error.message.includes('invalid') ||
          error.message.includes('requis') ||
          error.message.includes('required')
        ) {
          const response: APIResponse = {
            success: false,
            message: error.message,
            errors: [error.message],
          };
          res.status(400).json(response);
          return;
        }
      }

      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la création de la relation');
    }
  }

  /**
   * PUT /api/relations/:id
   * Met à jour une relation existante
   */
  static async update(req: Request, res: Response): Promise<void> {
    try {
      const relIdNum = validateStringId(req.params.id, 'relation ID');
      const relId = relIdNum.toString();

      const updateData: CIRelationUpdateRequest = req.body;
      const updatedRelation = await RelationService.update(relId, updateData);

      if (!updatedRelation) {
        ApiResponseHelper.sendNotFound(res, 'Relation non trouvée');
        return;
      }

      ApiResponseHelper.sendSuccess(res, updatedRelation, 'Relation mise à jour avec succès');
    } catch (error) {
      logger.error('Erreur dans RelationController.update:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      // Si l'erreur indique que la relation n'est pas trouvée, retourner 404
      if (error instanceof Error && error.message.includes('Relation non trouvée')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(404).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la mise à jour de la relation',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(400).json(response);
    }
  }

  /**
   * DELETE /api/relations/:id
   * Supprime une relation
   */
  static async delete(req: Request, res: Response): Promise<void> {
    try {
      const relIdNum = validateStringId(req.params.id, 'relation ID');
      const relId = relIdNum.toString();

      const deleted = await RelationService.delete(relId);

      if (!deleted) {
        ApiResponseHelper.sendNotFound(res, 'Relation non trouvée');
        return;
      }

      ApiResponseHelper.sendSuccess(res, null, 'Relation supprimée avec succès');
    } catch (error) {
      logger.error('Erreur dans RelationController.delete:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      // Si l'erreur indique que la relation n'est pas trouvée, retourner 404
      if (error instanceof Error && error.message.includes('Relation non trouvée')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(404).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la suppression de la relation',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(400).json(response);
    }
  }

  /**
   * GET /api/ci/:id/relations/transitive
   * Récupère les relations transitives d'un CI
   */
  static async getTransitiveRelations(req: Request, res: Response): Promise<void> {
    try {
      const ciIdNum = validateStringId(req.params.id, 'CI ID');
      const ciId = ciIdNum.toString();
      const depth = req.query.depth ? parseInt(req.query.depth as string) : 2;

      if (depth < 1 || depth > 5) {
        ApiResponseHelper.sendBadRequest(res, 'La profondeur doit être entre 1 et 5');
        return;
      }

      const transitiveRelations = await RelationService.findTransitiveRelations(ciId, depth);

      ApiResponseHelper.sendSuccess(res, transitiveRelations, 'Operation successful');
    } catch (error) {
      logger.error('Erreur dans RelationController.getTransitiveRelations:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      // Si l'erreur indique que le CI n'est pas trouvé, retourner 404
      if (error instanceof Error && error.message.includes('CI non trouvé')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(404).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la récupération des relations transitives',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(500).json(response);
    }
  }
}

export class RelationTypeController {
  /**
   * GET /api/relation-types
   * Récupère tous les types de relations
   */
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const relationTypes = await RelationService.getRelationTypes();

      ApiResponseHelper.sendSuccess(res, relationTypes, 'Operation successful');
    } catch (error) {
      logger.error('Error in controller:', error);
      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la récupération des types de relations');
    }
  }

  /**
   * GET /api/relation-types/:id
   * Récupère un type de relation par son ID
   */
  static async getById(req: Request, res: Response): Promise<void> {
    try {
      const relTypeIdNum = validateStringId(req.params.id, 'relation type ID');
      const relTypeId = relTypeIdNum.toString();

      const relationType = await RelationService.getRelationTypeById(relTypeId);

      if (!relationType) {
        const response: APIResponse = {
          success: false,
          message: 'Type de relation non trouvé',
        };
        res.status(404).json(response);
        return;
      }

      ApiResponseHelper.sendSuccess(res, relationType, 'Operation successful');
    } catch (error) {
      logger.error('Erreur dans RelationTypeController.getById:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la récupération du type de relation',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/relation-types
   * Crée un nouveau type de relation
   */
  static async create(req: Request, res: Response): Promise<void> {
    try {
      const createData: RelationTypeCreateRequest = req.body;

      // Validation basique
      if (!createData.name) {
        const response: APIResponse = {
          success: false,
          message: 'Données manquantes',
          errors: ['name est requis'],
        };
        res.status(400).json(response);
        return;
      }

      const newRelationType = await RelationService.createRelationType(createData);

      const response: APIResponse = {
        success: true,
        data: newRelationType,
        message: 'Type de relation créé avec succès',
      };

      res.status(201).json(response);
    } catch (error) {
      logger.error('Error in controller:', error);

      // Check for validation errors that should return 400
      if (error instanceof Error) {
        if (
          error.message.includes('déjà') ||
          error.message.includes('existe') ||
          error.message.includes('unique') ||
          error.message.includes('duplicate') ||
          error.message.includes('ID invalide')
        ) {
          const response: APIResponse = {
            success: false,
            message: error.message,
            errors: [error.message],
          };
          res.status(400).json(response);
          return;
        }
      }

      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la création du type de relation');
    }
  }

  /**
   * PUT /api/relation-types/:id
   * Met à jour un type de relation existant
   */
  static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const relTypeIdNum = validateStringId(req.params.id, 'relation type ID');
      const relTypeId = relTypeIdNum.toString();

      const updateData: RelationTypeUpdateRequest = req.body;

      const updatedRelationType = await RelationService.updateRelationType(relTypeId, updateData);

      if (!updatedRelationType) {
        const response: APIResponse = {
          success: false,
          message: 'Type de relation non trouvé',
        };
        res.status(404).json(response);
        return;
      }

      ApiResponseHelper.sendSuccess(res, updatedRelationType, 'Type de relation mis à jour avec succès');
    } catch (error) {
      logger.error('Erreur dans RelationTypeController.update:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la mise à jour du type de relation',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      const statusCode = error instanceof Error && error.message.includes('existe déjà') ? 409 : 400;
      res.status(statusCode).json(response);
    }
  }

  /**
   * DELETE /api/relation-types/:id
   * Supprime un type de relation
   */
  static async delete(req: Request, res: Response): Promise<void> {
    try {
      const relTypeIdNum = validateStringId(req.params.id, 'relation type ID');
      const relTypeId = relTypeIdNum.toString();

      const deleted = await RelationService.deleteRelationType(relTypeId);

      if (!deleted) {
        const response: APIResponse = {
          success: false,
          message: 'Type de relation non trouvé',
        };
        res.status(404).json(response);
        return;
      }

      ApiResponseHelper.sendSuccess(res, null, 'Type de relation supprimé avec succès');
    } catch (error) {
      logger.error('Erreur dans RelationTypeController.delete:', error);

      // Si c'est une erreur de validation d'ID, retourner 400
      if (error instanceof Error && error.message.includes('ID invalide')) {
        const response: APIResponse = {
          success: false,
          message: error.message,
        };
        res.status(400).json(response);
        return;
      }

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la suppression du type de relation',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(400).json(response);
    }
  }
}
