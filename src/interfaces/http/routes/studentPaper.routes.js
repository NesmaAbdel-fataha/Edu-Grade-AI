import { Router } from 'express';
import multer from 'multer';
import studentPaperController from '../controllers/StudentPaperController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createPaperSchema, updateWorkflowStatusSchema } from '../validations/studentPaper.validation.js';
import { BadRequestError } from '../../../core/errors/AppError.js';
import ocrController from '../controllers/OCRController.js';
import structuredQuestionAnswerController from '../controllers/StructuredQuestionAnswerController.js';

import fs from 'fs';
import os from 'os';
import path from 'path';

const router = Router();

// Configure Multer diskStorage for StudentPaper image uploads
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_COUNT = 5;
// Serverless deployments get a read-only working directory, so transient uploads
// go to the platform's temp directory instead of the project folder.
const UPLOADS_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'edugrade', 'uploads', 'papers')
  : path.join(process.cwd(), 'uploads', 'papers');

try {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch (error) {
  // Never let a read-only filesystem stop the app from booting.
  console.warn('Could not create the paper upload directory:', error.message);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const uniqueSuffix = `${Date.now()}_${Math.round(Math.random() * 1e9)}`;
    cb(null, `paper_${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES + 1 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const allowedExtensions = /\.(jpe?g|png|webp)$/i;
    if (allowedTypes.includes(file.mimetype) && allowedExtensions.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (jpeg, jpg, png, webp) are allowed'));
    }
  },
});

// Middleware to capture and format multer errors
const uploadImages = (req, res, next) => {
  upload.array('files', MAX_IMAGE_COUNT)(req, res, (err) => {
    if (err) {
      return next(new BadRequestError(err.message));
    }
    if (req.files?.some((file) => file.size === 0)) return next(new BadRequestError('Uploaded image files cannot be empty'));
    if (req.files?.some((file) => file.size > MAX_IMAGE_SIZE_BYTES)) return next(new BadRequestError('Image file size cannot exceed 5MB'));
    next();
  });
};

// Require authentication for all routes
router.use(authenticate);

// REST routes
router.post('/', uploadImages, validateRequest(createPaperSchema), studentPaperController.create);
router.get('/:id', studentPaperController.getById);
router.get('/assessment/:assessmentId', studentPaperController.getByAssessment);
router.get('/student/:studentId', studentPaperController.getByStudent);
router.put('/:id/workflow', validateRequest(updateWorkflowStatusSchema), studentPaperController.updateWorkflow);
router.post('/:id/ocr', ocrController.process);
router.post('/:id/ocr/segment', structuredQuestionAnswerController.segment);
router.get('/:id/ocr-extractions', ocrController.getExtractions);
router.delete('/:id', studentPaperController.delete);

export default router;
