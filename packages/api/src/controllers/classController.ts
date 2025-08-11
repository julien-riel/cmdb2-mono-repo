import { Request, Response } from 'express';
import { ClassService } from '../services/ClassService';
import { logger } from '../config/logger';
import {
  ClassCreateRequest,
  ClassUpdateRequest,
  AttributeCreateRequest,
  AttributeUpdateRequest,
} from '../models/ClassModel';
import { APIResponse } from '../types';
import { AuthenticatedRequest, getDisplayName } from '../types/auth';
import { validateStringId, formatIdForApi } from '../utils/validation';
import { ApiResponseHelper } from '../utils/apiResponse';

export class ClassController {
  /**
   * GET /api/classes
   * Récupère toutes les classes
   */
  static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const classes = await ClassService.getAllClasses();

      // Convertir les IDs numériques en strings pour l'API (seulement si ce sont des nombres)
      const formattedClasses = classes.map(cls => ({
        ...cls,
        class_id: typeof cls.class_id === 'number' ? formatIdForApi(cls.class_id) : cls.class_id,
        parent_class_id: cls.parent_class_id
          ? typeof cls.parent_class_id === 'number'
            ? formatIdForApi(cls.parent_class_id)
            : cls.parent_class_id
          : undefined,
      }));

      ApiResponseHelper.sendSuccess(res, formattedClasses, 'Classes retrieved successfully');
    } catch (error) {
      logger.error('Erreur dans ClassController.getAll:', error);
      ApiResponseHelper.handleControllerError(res, error, 'Erreur lors de la récupération des classes');
    }
  }

  /**
   * GET /api/classes/:id
   * Récupère une classe par son ID
   */
  static async getById(req: Request, res: Response): Promise<void> {
    logger.debug('🔍 ClassController.getById called with ID:', req.params.id);
    try {
      const classIdNum = validateStringId(req.params.id, 'class ID');
      const classId = classIdNum.toString();

      const ciClass = await ClassService.getClassById(classId);

      if (!ciClass) {
        const response: APIResponse = {
          success: false,
          message: 'Classe non trouvée',
        };
        res.status(404).json(response);
        return;
      }

      // Convertir les IDs numériques en strings pour l'API (seulement si ce sont des nombres)
      const formattedClass = {
        ...ciClass,
        class_id: typeof ciClass.class_id === 'number' ? formatIdForApi(ciClass.class_id) : ciClass.class_id,
        parent_class_id: ciClass.parent_class_id
          ? typeof ciClass.parent_class_id === 'number'
            ? formatIdForApi(ciClass.parent_class_id)
            : ciClass.parent_class_id
          : undefined,
      };

      const response: APIResponse = {
        success: true,
        data: formattedClass,
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.getById:', error);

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
        message: 'Erreur lors de la récupération de la classe',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/classes
   * Crée une nouvelle classe
   */
  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    logger.debug('➕ ClassController.create called with data:', req.body);
    try {
      const data: ClassCreateRequest = req.body;

      const newClass = await ClassService.createClass(data);

      logger.info(`Classe créée avec succès: ${newClass.name} (ID: ${newClass.class_id})`, {
        user: req.user ? getDisplayName(req.user) : 'unknown',
        classId: newClass.class_id,
        className: newClass.name,
      });

      // Convertir les IDs numériques en strings pour l'API (seulement si ce sont des nombres)
      const formattedClass = {
        ...newClass,
        class_id: typeof newClass.class_id === 'number' ? formatIdForApi(newClass.class_id) : newClass.class_id,
        parent_class_id: newClass.parent_class_id
          ? typeof newClass.parent_class_id === 'number'
            ? formatIdForApi(newClass.parent_class_id)
            : newClass.parent_class_id
          : undefined,
      };

      const response: APIResponse = {
        success: true,
        message: 'Classe créée avec succès',
        data: formattedClass,
      };

      res.status(201).json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.create:', error);

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la création de la classe',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      const statusCode = error instanceof Error && error.message.includes('existe déjà') ? 409 : 400;
      res.status(statusCode).json(response);
    }
  }

  /**
   * PUT /api/classes/:id
   * Met à jour une classe
   */
  static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const classIdNum = validateStringId(req.params.id, 'class ID');
      const classId = classIdNum.toString();

      const data: ClassUpdateRequest = req.body;

      const updatedClass = await ClassService.updateClass(classId, data);

      if (!updatedClass) {
        const response: APIResponse = {
          success: false,
          message: 'Classe non trouvée',
        };
        res.status(404).json(response);
        return;
      }

      logger.info(`Classe mise à jour avec succès: ${updatedClass.name} (ID: ${updatedClass.class_id})`, {
        user: req.user ? getDisplayName(req.user) : 'unknown',
        classId: updatedClass.class_id,
        className: updatedClass.name,
      });

      // Convertir les IDs numériques en strings pour l'API (seulement si ce sont des nombres)
      const formattedClass = {
        ...updatedClass,
        class_id:
          typeof updatedClass.class_id === 'number' ? formatIdForApi(updatedClass.class_id) : updatedClass.class_id,
        parent_class_id: updatedClass.parent_class_id
          ? typeof updatedClass.parent_class_id === 'number'
            ? formatIdForApi(updatedClass.parent_class_id)
            : updatedClass.parent_class_id
          : undefined,
      };

      const response: APIResponse = {
        success: true,
        message: 'Classe mise à jour avec succès',
        data: formattedClass,
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.update:', error);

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
        message: 'Erreur lors de la mise à jour de la classe',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      const statusCode = error instanceof Error && error.message.includes('existe déjà') ? 409 : 400;
      res.status(statusCode).json(response);
    }
  }

  /**
   * DELETE /api/classes/:id
   * Supprime une classe
   */
  static async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const classIdNum = validateStringId(req.params.id, 'class ID');
      const classId = classIdNum.toString();

      const success = await ClassService.deleteClass(classId);

      if (!success) {
        const response: APIResponse = {
          success: false,
          message: 'Classe non trouvée',
        };
        res.status(404).json(response);
        return;
      }

      logger.info(`Classe supprimée avec succès (ID: ${classId})`, {
        user: req.user ? getDisplayName(req.user) : 'unknown',
        classId,
      });

      const response: APIResponse = {
        success: true,
        message: 'Classe supprimée avec succès',
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.delete:', error);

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
        message: 'Erreur lors de la suppression de la classe',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      const statusCode =
        error instanceof Error &&
        (error.message.includes('classes enfants') || error.message.includes('contient des CI'))
          ? 409
          : 400;
      res.status(statusCode).json(response);
    }
  }

  /**
   * GET /api/classes/:id/attributes
   * Récupère les attributs d'une classe
   */
  static async getAttributes(req: Request, res: Response): Promise<void> {
    try {
      const classIdNum = validateStringId(req.params.id, 'class ID');
      const classId = classIdNum.toString();

      // Vérifier que la classe existe
      const classData = await ClassService.getClassById(classId);

      if (!classData) {
        const response: APIResponse = {
          success: false,
          message: 'Classe non trouvée',
        };
        res.status(404).json(response);
        return;
      }

      const attributes = await ClassService.getClassAttributesWithInheritance(classId);

      // Convertir les IDs numériques en strings pour l'API (seulement si ce sont des nombres)
      const formattedAttributes = attributes.map(attr => ({
        ...attr,
        attr_id: typeof attr.attr_id === 'number' ? formatIdForApi(attr.attr_id) : attr.attr_id,
        class_id: typeof attr.class_id === 'number' ? formatIdForApi(attr.class_id) : attr.class_id,
      }));

      const response: APIResponse = {
        success: true,
        data: formattedAttributes,
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.getAttributes:', error);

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
        message: 'Erreur lors de la récupération des attributs',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(500).json(response);
    }
  }

  /**
   * POST /api/classes/:id/attributes
   * Ajoute un attribut à une classe
   */
  static async addAttribute(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const classIdNum = validateStringId(req.params.id, 'class ID');
      const classId = classIdNum.toString();
      logger.debug(`➕ ClassController.addAttribute called for class ${classId} with data:`, req.body);

      const data: AttributeCreateRequest = req.body;

      const newAttribute = await ClassService.addClassAttribute(classId, data);
      logger.debug(`🆔 Created attribute:`, newAttribute);

      logger.info(`Attribut ajouté avec succès: ${newAttribute.name} pour la classe ID ${classId}`, {
        user: req.user ? getDisplayName(req.user) : 'unknown',
        classId,
        attributeId: newAttribute.attr_id,
        attributeName: newAttribute.name,
      });

      // Convertir les IDs numériques en strings pour l'API (seulement si ce sont des nombres)
      const formattedAttribute = {
        ...newAttribute,
        attr_id: typeof newAttribute.attr_id === 'number' ? formatIdForApi(newAttribute.attr_id) : newAttribute.attr_id,
        class_id:
          typeof newAttribute.class_id === 'number' ? formatIdForApi(newAttribute.class_id) : newAttribute.class_id,
      };

      const response: APIResponse = {
        success: true,
        message: 'Attribut ajouté avec succès',
        data: formattedAttribute,
      };

      res.status(201).json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.addAttribute:', error);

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
        message: "Erreur lors de l'ajout de l'attribut",
        errors: [error instanceof Error ? error.message : String(error)],
      };

      const statusCode =
        error instanceof Error && (error.message.includes('existe déjà') || error.message.includes("n'existe pas"))
          ? 409
          : 400;
      res.status(statusCode).json(response);
    }
  }

  /**
   * PUT /api/classes/attributes/:attrId
   * Met à jour un attribut de classe
   */
  static async updateAttribute(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const attrIdNum = validateStringId(req.params.attrId, 'attribute ID');
      const attrId = attrIdNum.toString();
      logger.debug(`✏️ ClassController.updateAttribute called for attribute ${attrId} with data:`, req.body);

      const data: AttributeUpdateRequest = req.body;

      const updatedAttribute = await ClassService.updateClassAttribute(attrId, data);

      if (!updatedAttribute) {
        const response: APIResponse = {
          success: false,
          message: 'Attribut non trouvé',
        };
        res.status(404).json(response);
        return;
      }

      logger.info(`Attribut mis à jour avec succès: ${updatedAttribute.name} (ID: ${updatedAttribute.attr_id})`, {
        user: req.user ? getDisplayName(req.user) : 'unknown',
        attributeId: updatedAttribute.attr_id,
        attributeName: updatedAttribute.name,
      });

      // Convertir les IDs numériques en strings pour l'API (seulement si ce sont des nombres)
      const formattedAttribute = {
        ...updatedAttribute,
        attr_id:
          typeof updatedAttribute.attr_id === 'number'
            ? formatIdForApi(updatedAttribute.attr_id)
            : updatedAttribute.attr_id,
        class_id:
          typeof updatedAttribute.class_id === 'number'
            ? formatIdForApi(updatedAttribute.class_id)
            : updatedAttribute.class_id,
      };

      const response: APIResponse = {
        success: true,
        message: 'Attribut mis à jour avec succès',
        data: formattedAttribute,
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.updateAttribute:', error);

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
        message: "Erreur lors de la mise à jour de l'attribut",
        errors: [error instanceof Error ? error.message : String(error)],
      };

      const statusCode = error instanceof Error && error.message.includes('existe déjà') ? 409 : 400;
      res.status(statusCode).json(response);
    }
  }

  /**
   * DELETE /api/classes/attributes/:attrId
   * Supprime un attribut de classe
   */
  static async deleteAttribute(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const attrIdNum = validateStringId(req.params.attrId, 'attribute ID');
      const attrId = attrIdNum.toString();

      const success = await ClassService.deleteClassAttribute(attrId);

      if (!success) {
        const response: APIResponse = {
          success: false,
          message: 'Attribut non trouvé',
        };
        res.status(404).json(response);
        return;
      }

      logger.info(`Attribut supprimé avec succès (ID: ${attrId})`, {
        user: req.user ? getDisplayName(req.user) : 'unknown',
        attributeId: attrId,
      });

      const response: APIResponse = {
        success: true,
        message: 'Attribut supprimé avec succès',
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.deleteAttribute:', error);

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
        message: "Erreur lors de la suppression de l'attribut",
        errors: [error instanceof Error ? error.message : String(error)],
      };

      const statusCode = error instanceof Error && error.message.includes('contient des valeurs') ? 409 : 400;
      res.status(statusCode).json(response);
    }
  }

  /**
   * GET /api/classes/hierarchy
   * Récupère la hiérarchie des classes
   */
  static async getHierarchy(req: Request, res: Response): Promise<void> {
    logger.debug('🌳 ClassController.getHierarchy called');
    try {
      const hierarchy = await ClassService.getClassHierarchy();

      const response: APIResponse = {
        success: true,
        data: hierarchy,
      };

      res.json(response);
    } catch (error) {
      logger.error('Erreur dans ClassController.getHierarchy:', error);

      const response: APIResponse = {
        success: false,
        message: 'Erreur lors de la récupération de la hiérarchie des classes',
        errors: [error instanceof Error ? error.message : String(error)],
      };

      res.status(500).json(response);
    }
  }
}
