import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { APIResponse } from '../types';
import { CIStatus, AttributeDataType } from '../types/ci';
import { RelationCardinality } from '../types/relations';
// import { IdentityScope } from '../ire/types/identity';

/**
 * Middleware de validation générique utilisant Joi
 */
export const validate = (schema: Joi.ObjectSchema, target: 'body' | 'query' | 'params' = 'body') => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error } = schema.validate(req[target]);

    if (error) {
      const response: APIResponse = {
        success: false,
        message: 'Erreur de validation de la requête',
        errors: error.details.map(detail => detail.message),
      };

      res.status(400).json(response);
      return;
    }

    next();
  };
};

/**
 * Pattern de validation pour les IDs string (uniquement des chiffres)
 */
const stringIdPattern = /^\d+$/;

/**
 * Schémas de validation pour les CI
 */
export const ciValidationSchemas = {
  create: Joi.object({
    class_id: Joi.string().pattern(stringIdPattern).required(),
    name: Joi.string().min(1).max(255).required(),
    external_key: Joi.string().max(255).optional(),
    status: Joi.string()
      .valid(...Object.values(CIStatus))
      .optional(),
    env_id: Joi.string().pattern(stringIdPattern).optional(),
    org_id: Joi.number().integer().positive().optional(),
    attributes: Joi.object().optional(),
  }),

  update: Joi.object({
    name: Joi.string().min(1).max(255).optional(),
    external_key: Joi.string().max(255).optional(),
    status: Joi.string()
      .valid(...Object.values(CIStatus))
      .optional(),
    env_id: Joi.string().pattern(stringIdPattern).optional(),
    org_id: Joi.number().integer().positive().optional(),
    attributes: Joi.object().optional(),
  }),

  query: Joi.object({
    class_id: Joi.string().pattern(stringIdPattern).optional(),
    class_name: Joi.string().optional(),
    status: Joi.string()
      .valid(...Object.values(CIStatus))
      .optional(),
    env_id: Joi.string().pattern(stringIdPattern).optional(),
    name: Joi.string().optional(),
    external_key: Joi.string().optional(),
    search: Joi.string().optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
    offset: Joi.number().integer().min(0).optional(),
  }),

  search: Joi.object({
    q: Joi.string().min(1).required(),
    class_id: Joi.string().pattern(stringIdPattern).optional(),
    env_id: Joi.string().pattern(stringIdPattern).optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
    offset: Joi.number().integer().min(0).optional(),
  }),
};

/**
 * Schémas de validation pour les relations
 */
export const relationValidationSchemas = {
  create: Joi.object({
    rel_type_id: Joi.string().pattern(stringIdPattern).required(),
    src_ci_id: Joi.string().pattern(stringIdPattern).required(),
    dst_ci_id: Joi.string().pattern(stringIdPattern).required(),
    status: Joi.string().optional(),
    valid_from: Joi.date().optional(),
    valid_to: Joi.date().optional(),
    discovered_by: Joi.string().optional(),
    confidence: Joi.number().min(0).max(1).optional(),
  }),

  update: Joi.object({
    status: Joi.string().optional(),
    valid_from: Joi.date().optional(),
    valid_to: Joi.date().optional(),
    discovered_by: Joi.string().optional(),
    confidence: Joi.number().min(0).max(1).optional(),
  }),

  query: Joi.object({
    rel_type_id: Joi.string().pattern(stringIdPattern).optional(),
    src_ci_id: Joi.string().pattern(stringIdPattern).optional(),
    dst_ci_id: Joi.string().pattern(stringIdPattern).optional(),
    status: Joi.string().optional(),
    src_class_id: Joi.string().pattern(stringIdPattern).optional(),
    dst_class_id: Joi.string().pattern(stringIdPattern).optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
    offset: Joi.number().integer().min(0).optional(),
  }),

  transitiveQuery: Joi.object({
    depth: Joi.number().integer().min(1).max(5).optional(),
  }),
};

/**
 * Schémas de validation pour les types de relations
 */
export const relationTypeValidationSchemas = {
  create: Joi.object({
    name: Joi.string().min(1).max(255).required(),
    src_class_id: Joi.string().pattern(stringIdPattern).optional(),
    dst_class_id: Joi.string().pattern(stringIdPattern).optional(),
    cardinality: Joi.string()
      .valid(...Object.values(RelationCardinality))
      .optional(),
    is_directional: Joi.boolean().required(),
    description: Joi.string().optional(),
  }),

  update: Joi.object({
    name: Joi.string().min(1).max(255).optional(),
    src_class_id: Joi.string().pattern(stringIdPattern).allow(null).optional(),
    dst_class_id: Joi.string().pattern(stringIdPattern).allow(null).optional(),
    cardinality: Joi.string()
      .valid(...Object.values(RelationCardinality))
      .allow(null)
      .optional(),
    is_directional: Joi.boolean().optional(),
    description: Joi.string().allow(null).optional(),
  }),
};

/**
 * Schémas de validation pour les classes
 */
export const classValidationSchemas = {
  create: Joi.object({
    name: Joi.string()
      .pattern(/^[a-zA-Z][a-zA-Z0-9_]*$/)
      .min(1)
      .max(100)
      .required(),
    description: Joi.string().max(500).optional(),
    is_abstract: Joi.boolean().optional(),
    parent_class_id: Joi.string().pattern(stringIdPattern).optional(),
  }),

  update: Joi.object({
    name: Joi.string()
      .pattern(/^[a-zA-Z][a-zA-Z0-9_]*$/)
      .min(1)
      .max(100)
      .optional(),
    description: Joi.string().max(500).allow(null).optional(),
    is_abstract: Joi.boolean().optional(),
    parent_class_id: Joi.string().pattern(stringIdPattern).allow(null).optional(),
  }),
};

/**
 * Schémas de validation pour les attributs
 */
export const attributeValidationSchemas = {
  definition: Joi.object({
    name: Joi.string().min(1).max(255).required(),
    data_type: Joi.string()
      .valid(...Object.values(AttributeDataType))
      .required(),
    is_required: Joi.boolean().optional(),
    is_multi: Joi.boolean().optional(),
    allowed_values: Joi.array().items(Joi.string()).optional(),
    units: Joi.string().optional(),
    description: Joi.string().optional(),
  }),

  create: Joi.object({
    name: Joi.string()
      .pattern(/^[a-zA-Z][a-zA-Z0-9_]*$/)
      .min(1)
      .max(100)
      .required(),
    data_type: Joi.string()
      .valid(...Object.values(AttributeDataType))
      .required(),
    is_required: Joi.boolean().optional(),
    is_multi: Joi.boolean().optional(),
    allowed_values: Joi.array().items(Joi.string()).optional(),
    units: Joi.string().max(50).optional(),
    description: Joi.string().max(500).optional(),
  }),

  update: Joi.object({
    name: Joi.string()
      .pattern(/^[a-zA-Z][a-zA-Z0-9_]*$/)
      .min(1)
      .max(100)
      .optional(),
    data_type: Joi.string()
      .valid(...Object.values(AttributeDataType))
      .optional(),
    is_required: Joi.boolean().optional(),
    is_multi: Joi.boolean().optional(),
    allowed_values: Joi.array().items(Joi.string()).allow(null).optional(),
    units: Joi.string().max(50).allow(null).optional(),
    description: Joi.string().max(500).allow(null).optional(),
  }),
};

/**
 * Middleware de validation des IDs string dans les paramètres
 */
export const validateIdParam = (paramName: string = 'id') => {
  return (req: Request, res: Response, next: NextFunction) => {
    const id = req.params[paramName];

    if (!id || !stringIdPattern.test(id)) {
      const response: APIResponse = {
        success: false,
        message: 'ID invalide',
        errors: [`Le paramètre '${paramName}' doit être un ID numérique valide (string de chiffres)`],
      };

      res.status(400).json(response);
      return;
    }

    // Vérifier la limite integer (2^31 - 1)
    const numericId = parseInt(id, 10);
    if (numericId > 2147483647) {
      const response: APIResponse = {
        success: false,
        message: 'ID invalide',
        errors: [`Le paramètre '${paramName}' dépasse la limite maximum (${numericId} > 2147483647)`],
      };

      res.status(400).json(response);
      return;
    }

    next();
  };
};

/**
 * Middleware de validation des UUIDs
 */
export const validateUUIDParam = (paramName: string = 'id') => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  return (req: Request, res: Response, next: NextFunction) => {
    const uuid = req.params[paramName];

    if (!uuid || !uuidRegex.test(uuid)) {
      const response: APIResponse = {
        success: false,
        message: 'UUID invalide',
        errors: [`Le paramètre '${paramName}' doit être un UUID valide`],
      };

      res.status(400).json(response);
      return;
    }

    next();
  };
};

/**
 * Middleware de validation des filtres de date
 */
export const validateDateFilters = (req: Request, res: Response, next: NextFunction) => {
  const errors: string[] = [];

  // Vérifier les filtres de date dans la query
  const dateFields = ['created_at', 'updated_at', 'valid_from', 'valid_to'];

  for (const field of dateFields) {
    const value = req.query[field];

    if (value && typeof value === 'string') {
      const date = new Date(value);

      if (isNaN(date.getTime())) {
        errors.push(`Le filtre '${field}' doit être une date valide`);
      }
    }
  }

  if (errors.length > 0) {
    const response: APIResponse = {
      success: false,
      message: 'Filtres de date invalides',
      errors,
    };

    res.status(400).json(response);
    return;
  }

  next();
};

/**
 * Middleware de validation personnalisé pour les attributs EAV
 */
export const validateEAVAttributes = (req: Request, res: Response, next: NextFunction) => {
  const attributes = req.body.attributes;

  if (!attributes || typeof attributes !== 'object') {
    next();
    return;
  }

  const errors: string[] = [];

  for (const [key, value] of Object.entries(attributes)) {
    // Validation basique du nom d'attribut
    if (typeof key !== 'string' || key.length === 0) {
      errors.push("Les noms d'attributs doivent être des chaînes non vides");
      continue;
    }

    // Validation de la longueur du nom
    if (key.length > 255) {
      errors.push(`Le nom d'attribut '${key}' ne peut pas dépasser 255 caractères`);
    }

    // Validation basique des valeurs
    if (value !== null && value !== undefined) {
      if (typeof value === 'string' && value.length > 10000) {
        errors.push(`La valeur de l'attribut '${key}' ne peut pas dépasser 10000 caractères`);
      }
    }
  }

  if (errors.length > 0) {
    const response: APIResponse = {
      success: false,
      message: 'Attributs invalides',
      errors,
    };

    res.status(400).json(response);
    return;
  }

  next();
};

/**
 * Middlewares de validation spécifiques pour les classes
 */
export const validateClassCreate = validate(classValidationSchemas.create);
export const validateClassUpdate = validate(classValidationSchemas.update);

/**
 * Middlewares de validation spécifiques pour les attributs
 */
export const validateAttributeCreate = validate(attributeValidationSchemas.create);
export const validateAttributeUpdate = validate(attributeValidationSchemas.update);

/**
 * Schémas de validation pour IRE - Temporairement désactivé
 */
// TODO: Réactiver quand le module IRE sera stabilisé
