import { Router } from 'express';
import { CIController } from '../controllers/ciController';
import { EnvironmentController } from '../controllers/environmentController';

const router = Router();

/**
 * Routes pour les Configuration Items (CI)
 */
// Routes principales CI
router.get('/ci/search', CIController.search);
router.get('/ci/:id/history', CIController.getHistory);
router.get('/ci/:id', CIController.getById);
router.get('/ci', CIController.getAll);
router.post('/ci', CIController.create);
router.put('/ci/:id', CIController.update);
router.delete('/ci/:id', CIController.delete);

// Routes pour les classes déplacées vers src/routes/classes.ts

// Routes pour les environnements
router.get('/environments', EnvironmentController.getAll);

export default router;
