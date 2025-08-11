import { Router } from 'express';
import { RelationController, RelationTypeController } from '../controllers/relationController';

const router = Router();

/**
 * Routes pour les relations entre CI
 */

// Routes principales relations
router.get('/relations/:id', RelationController.getById);
router.get('/relations', RelationController.getAll);
router.post('/relations', RelationController.create);
router.put('/relations/:id', RelationController.update);
router.delete('/relations/:id', RelationController.delete);

// Routes pour les relations d'un CI spécifique
router.get('/ci/:id/relations/transitive', RelationController.getTransitiveRelations);
router.get('/ci/:id/relations', RelationController.getByCIId);

// Routes pour les types de relations
router.get('/relation-types/:id', RelationTypeController.getById);
router.get('/relation-types', RelationTypeController.getAll);
router.post('/relation-types', RelationTypeController.create);
router.put('/relation-types/:id', RelationTypeController.update);
router.delete('/relation-types/:id', RelationTypeController.delete);

export default router;
