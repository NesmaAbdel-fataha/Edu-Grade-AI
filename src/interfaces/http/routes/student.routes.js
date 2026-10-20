import { Router } from 'express';
import multer from 'multer';
import studentController from '../controllers/StudentController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { addStudentSchema, updateStudentSchema } from '../validations/student.validation.js';
import { BadRequestError } from '../../../core/errors/AppError.js';
import gradeController from '../controllers/GradeController.js';

const router = Router();

// Configure Multer for Excel file memory uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // Limit to 5MB
  fileFilter: (req, file, cb) => {
    const isExcel = 
      file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      file.originalname.endsWith('.xlsx');
    
    if (isExcel) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel spreadsheet files (.xlsx) are allowed'));
    }
  },
});

// Middleware to capture and format multer-specific errors
const uploadExcel = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return next(new BadRequestError(err.message));
    }
    next();
  });
};

// Apply authentication to all student management routes
router.use(authenticate);

router.post('/', validateRequest(addStudentSchema), studentController.create);
router.get('/', studentController.getAll);
router.get('/:id', studentController.getById);
router.put('/:id', validateRequest(updateStudentSchema), studentController.update);
router.delete('/:id', studentController.delete);
router.post('/import', uploadExcel, studentController.importExcel);
router.get('/:studentId/grades', gradeController.getByStudent);

export default router;
