import { Router } from 'express';
import controller from '../controllers/EvaluationController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { overrideEvaluationSchema } from '../validations/evaluation.validation.js';

const router = Router();
router.get('/assessments/:assessmentId/evaluations/summary', authenticate, controller.assessmentSummary);
router.post('/student-papers/:studentPaperId/evaluations/batch', authenticate, controller.evaluateAll);
router.post('/structured-question-answers/:structuredQuestionAnswerId/evaluations', authenticate, controller.request);
router.get('/structured-question-answers/:structuredQuestionAnswerId/evaluations', authenticate, controller.list);
router.get('/structured-question-answers/:structuredQuestionAnswerId/evaluations/current', authenticate, controller.current);
router.get('/structured-question-answer-evaluations/:id', authenticate, controller.get);
router.post('/structured-question-answer-evaluations/:id/retry', authenticate, controller.retry);
router.post('/structured-question-answer-evaluations/:id/approve', authenticate, controller.approve);
router.post('/structured-question-answer-evaluations/:id/reject', authenticate, controller.reject);
router.post('/structured-question-answer-evaluations/:id/override', authenticate, validateRequest(overrideEvaluationSchema), controller.override);
router.post('/student-papers/:studentPaperId/evaluations/apply', authenticate, controller.apply);
export default router;