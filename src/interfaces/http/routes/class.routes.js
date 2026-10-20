import { Router } from 'express';
import classController from '../controllers/ClassController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createClassSchema, updateClassSchema } from '../validations/class.validation.js';

const router = Router();

// Apply authentication to all class management routes
router.use(authenticate);

router.post('/', validateRequest(createClassSchema), classController.create);
router.get('/', classController.getAll);
router.get('/:id', classController.getById);
router.put('/:id', validateRequest(updateClassSchema), classController.update);
router.delete('/:id', classController.delete);

// Nested Route for assessments belonging to a class
import assessmentController from '../controllers/AssessmentController.js';
router.get('/:classId/assessments', assessmentController.getByClassId);

export default router;
