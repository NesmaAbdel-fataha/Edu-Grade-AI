import { Router } from 'express';
import gradeController from '../controllers/GradeController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createGradeSchema, updateGradeSchema } from '../validations/grade.validation.js';

const router = Router();
router.use(authenticate);

router.post('/', validateRequest(createGradeSchema), gradeController.create);
router.get('/', gradeController.getAll);
router.get('/:id', gradeController.getById);
router.put('/:id', validateRequest(updateGradeSchema), gradeController.update);
router.delete('/:id', gradeController.delete);

export default router;
