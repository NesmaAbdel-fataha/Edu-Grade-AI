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

export default router;
