import { Router } from 'express';
import { ClassController } from '../controllers/classController';
import { validateClassUpdate, validateAttributeCreate, validateAttributeUpdate } from '../middleware/validation';
import { logger } from '../config/logger';

const router = Router();

logger.debug('🔧 Loading classes routes...');

/**
 * Routes pour la gestion des classes CI
 */

// GET /api/classes - Récupère toutes les classes
router.get('/classes', ClassController.getAll);
logger.debug('✅ Registered GET /classes');

// GET /api/classes/hierarchy - Récupère la hiérarchie des classes
router.get('/classes/hierarchy', ClassController.getHierarchy);
logger.debug('✅ Registered GET /classes/hierarchy');

/**
 * Routes pour la gestion des attributs de classe
 * IMPORTANT: Ces routes doivent être définies AVANT les routes génériques /classes/:id
 * pour éviter les conflits de routage
 */

// PUT /api/classes/attributes/:attrId - Met à jour un attribut (authentification requise)
router.put('/classes/attributes/:attrId', validateAttributeUpdate, ClassController.updateAttribute);
logger.debug('✅ Registered PUT /classes/attributes/:attrId');

// DELETE /api/classes/attributes/:attrId - Supprime un attribut (authentification requise)
router.delete('/classes/attributes/:attrId', ClassController.deleteAttribute);
logger.debug('✅ Registered DELETE /classes/attributes/:attrId');

// GET /api/classes/:id/attributes - Récupère les attributs d'une classe
router.get('/classes/:id/attributes', ClassController.getAttributes);
logger.debug('✅ Registered GET /classes/:id/attributes');

// POST /api/classes/:id/attributes - Ajoute un attribut à une classe (authentification requise)
router.post('/classes/:id/attributes', validateAttributeCreate, ClassController.addAttribute);
logger.debug('✅ Registered POST /classes/:id/attributes');

// GET /api/classes/:id - Récupère une classe par son ID
router.get('/classes/:id', ClassController.getById);
logger.debug('✅ Registered GET /classes/:id');

// POST /api/classes - Crée une nouvelle classe (authentification requise)
router.post('/classes', ClassController.create);
logger.debug('✅ Registered POST /classes');

// PUT /api/classes/:id - Met à jour une classe (authentification requise)
router.put('/classes/:id', validateClassUpdate, ClassController.update);
logger.debug('✅ Registered PUT /classes/:id');

// DELETE /api/classes/:id - Supprime une classe (authentification requise)
router.delete('/classes/:id', ClassController.delete);
logger.debug('✅ Registered DELETE /classes/:id');

export default router;
