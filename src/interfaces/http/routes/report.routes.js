import { Router } from 'express';
import reportController from '../controllers/ReportController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { classPerformanceReportSchema, studentProgressReportSchema, assessmentSummaryReportSchema } from '../validations/report.validation.js';

const router = Router();
router.use(authenticate);

router.post('/class-performance', validateRequest(classPerformanceReportSchema), reportController.generateClassPerformance);
router.post('/student-progress', validateRequest(studentProgressReportSchema), reportController.generateStudentProgress);
router.post('/assessment-summary', validateRequest(assessmentSummaryReportSchema), reportController.generateAssessmentSummary);
router.get('/', reportController.getAll);
router.get('/:id', reportController.getById);

export default router;
