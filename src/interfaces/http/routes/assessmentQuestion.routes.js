import { Router } from 'express';
import controller from '../controllers/AssessmentQuestionController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createAssessmentQuestionSchema, updateAssessmentQuestionSchema, reorderAssessmentQuestionsSchema } from '../validations/assessmentQuestion.validation.js';

const router = Router();
router.use(authenticate);
router.post('/', validateRequest(createAssessmentQuestionSchema), controller.create);
router.get('/assessment/:assessmentId', controller.list);
// Declared before '/:id' so 'reorder' is never read as an id.
router.put('/reorder', validateRequest(reorderAssessmentQuestionsSchema), controller.reorder);
router.get('/:id', controller.get);
router.put('/:id', validateRequest(updateAssessmentQuestionSchema), controller.update);
router.delete('/:id', controller.delete);
export default router;
