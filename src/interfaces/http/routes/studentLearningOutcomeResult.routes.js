import { Router } from 'express';
import controller from '../controllers/StudentLearningOutcomeResultController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createStudentLearningOutcomeResultSchema, updateStudentLearningOutcomeResultSchema } from '../validations/studentLearningOutcomeResult.validation.js';

const router = Router();
router.post('/student-learning-outcome-results', authenticate, validateRequest(createStudentLearningOutcomeResultSchema), controller.create);
router.get('/student-learning-outcome-results', authenticate, controller.getAll);
router.get('/student-learning-outcome-results/:id', authenticate, controller.getById);
router.put('/student-learning-outcome-results/:id', authenticate, validateRequest(updateStudentLearningOutcomeResultSchema), controller.update);
router.delete('/student-learning-outcome-results/:id', authenticate, controller.delete);
router.get('/students/:studentId/learning-outcome-results', authenticate, controller.getByStudent);
router.get('/assessments/:assessmentId/learning-outcome-results', authenticate, controller.getByAssessment);
router.get('/students/:studentId/mastery', authenticate, controller.studentMastery);
router.get('/students/:studentId/learning-gaps', authenticate, controller.learningGaps);
router.get('/classes/:classId/mastery', authenticate, controller.classMastery);
router.get('/assessments/:assessmentId/outcome-performance', authenticate, controller.assessmentPerformance);
export default router;
