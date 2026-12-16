import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import studentPaperController from '../controllers/StudentPaperController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createPaperSchema, updateWorkflowStatusSchema } from '../validations/studentPaper.validation.js';
import { BadRequestError } from '../../../core/errors/AppError.js';
import ocrController from '../controllers/OCRController.js';
import structuredQuestionAnswerController from '../controllers/StructuredQuestionAnswerController.js';
import storageService from '../../../services/storage/StorageService.js';
import { validateImageFileMetadata, validateImageFileSignature } from '../../../utils/examPaperFile.js';

const router = Router();

// Configure Multer with memoryStorage for serverless and cloud compatibility
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGE_COUNT = 5;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES + 1 },
  fileFilter: (_req, file, cb) => {
    try {
      validateImageFileMetadata({
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: 1, // Pass dummy size for initial metadata filter
      });
      cb(null, true);
    } catch (err) {
      cb(new BadRequestError(err.message));
    }
  },
});

// Middleware to capture multer errors, validate signatures, and upload to storage abstraction
const uploadImages = (req, res, next) => {
  upload.array('files', MAX_IMAGE_COUNT)(req, res, async (err) => {
    if (err) {
      return next(new BadRequestError(err.message));
    }
    if (!req.files || req.files.length === 0) {
      return next();
    }
    if (req.files.some((file) => file.size === 0)) {
      return next(new BadRequestError('Uploaded image files cannot be empty.'));
    }
    if (req.files.some((file) => file.size > MAX_IMAGE_SIZE_BYTES)) {
      return next(new BadRequestError('Image file size cannot exceed 5MB.'));
    }

    try {
      for (const file of req.files) {
        validateImageFileMetadata(file);
        await validateImageFileSignature(file.buffer, file.mimetype);

        const ext = path.extname(file.originalname).toLowerCase() || '.png';
        const uniqueSuffix = `${Date.now()}_${Math.round(Math.random() * 1e9)}`;
        const fileName = `paper_${uniqueSuffix}${ext}`;

        const uploadResult = await storageService.uploadStudentPaper({
          fileName,
          buffer: file.buffer,
          mimeType: file.mimetype,
        });

        file.storageKey = uploadResult.key;
        file.filename = fileName;
      }
      next();
    } catch (uploadError) {
      next(uploadError);
    }
  });
};

// Require authentication for all routes
router.use(authenticate);

// Direct upload endpoints for Vercel/cloud payload size handling
router.post('/direct-upload-urls', studentPaperController.getDirectUploadUrls);
router.post('/confirm-direct-upload', studentPaperController.confirmDirectUpload);

// Image streaming endpoint with authorization
router.get('/:id/images/:index', studentPaperController.streamImage);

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
