import { Router } from 'express';
import controller from '../controllers/AssessmentLearningOutcomeController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createAssessmentLearningOutcomeSchema, updateAssessmentLearningOutcomeSchema } from '../validations/assessmentLearningOutcome.validation.js';

const router = Router();
router.post('/assessments/:assessmentId/learning-outcomes', authenticate, validateRequest(createAssessmentLearningOutcomeSchema), controller.create);
router.get('/assessments/:assessmentId/learning-outcomes', authenticate, controller.getByAssessment);
router.get('/learning-outcomes/:learningOutcomeId/assessments', authenticate, controller.getByOutcome);
router.put('/assessment-learning-outcomes/:id', authenticate, validateRequest(updateAssessmentLearningOutcomeSchema), controller.update);
router.delete('/assessment-learning-outcomes/:id', authenticate, controller.delete);
export default router;
