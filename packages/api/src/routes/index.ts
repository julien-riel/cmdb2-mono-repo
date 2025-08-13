import { Router } from 'express';
import { APIResponse } from '../types';
import ciRoutes from './ci';
import relationRoutes from './relations';
import classRoutes from './classes';
// import ireRoutes from './ire';

const router = Router();

/**
 * Route de base pour vérifier l'état de l'API
 */
router.get('/', (req, res) => {
  const response: APIResponse = {
    success: true,
    message: 'API CMDB fonctionnelle',
    data: {
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      endpoints: {
        ci: '/api/ci',
        relations: '/api/relations',
        classes: '/api/classes',
        environments: '/api/environments',
        'relation-types': '/api/relation-types',
        // ire: '/api/ire',
      },
    },
  };

  res.json(response);
});

/**
 * Route de vérification de santé
 */
router.get('/health', (req, res) => {
  const response: APIResponse = {
    success: true,
    message: 'API en bonne santé',
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  };

  res.json(response);
});

// Monter les routes spécifiques
router.use('/', ciRoutes);
router.use('/', relationRoutes);
router.use('/', classRoutes);
// router.use('/', ireRoutes);

export default router;
