import { Router } from 'express';
import learningOutcomeController from '../controllers/LearningOutcomeController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createLearningOutcomeSchema, updateLearningOutcomeSchema } from '../validations/learningOutcome.validation.js';

const router = Router();
router.use(authenticate);
router.post('/', validateRequest(createLearningOutcomeSchema), learningOutcomeController.create);
router.get('/', learningOutcomeController.getAll);
router.get('/:id', learningOutcomeController.getById);
router.put('/:id', validateRequest(updateLearningOutcomeSchema), learningOutcomeController.update);
router.delete('/:id', learningOutcomeController.delete);
export default router;
