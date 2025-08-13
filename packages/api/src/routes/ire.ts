import { Router } from 'express';
import { IREController } from '../ire/controllers/IREController';
// import { validateIREUpsert, validateIREValidation } from '../middleware/validation';

const router = Router();

/**
 * Routes pour l'IRE (Identification & Reconciliation Engine)
 */

// POST /api/ire/upsert - Upsert complet avec identification ET réconciliation
router.post('/ire/upsert', 
  // validateIREUpsert,
  IREController.upsert
);

// POST /api/ire/upsert-legacy - Upsert avec identification seulement (legacy)
router.post('/ire/upsert-legacy', 
  // validateIREUpsert,
  IREController.upsertLegacy
);

// POST /api/ire/validate - Validation sans modification
router.post('/ire/validate',
  // validateIREValidation, 
  IREController.validate
);

// GET /api/ire/metrics - Métriques de réconciliation
router.get('/ire/metrics',
  IREController.getMetrics
);

export default router;