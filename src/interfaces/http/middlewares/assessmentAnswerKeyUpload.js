import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { BadRequestError } from '../../../core/errors/AppError.js';
import { validateExamPaperFileMetadata, validateExamPaperFileSignature } from '../../../utils/examPaperFile.js';

export const ANSWER_KEYS_DIR = path.join(process.cwd(), 'storage', 'assessment-answer-keys');

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    try {
      fs.mkdirSync(ANSWER_KEYS_DIR, { recursive: true });
      callback(null, ANSWER_KEYS_DIR);
    } catch (error) {
      callback(error);
    }
  },
  filename: (_req, file, callback) => {
    try {
      validateExamPaperFileMetadata({ ...file, size: 1 });
      callback(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
    } catch (error) {
      callback(error);
    }
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    try {
      validateExamPaperFileMetadata({ ...file, size: 1 });
      callback(null, true);
    } catch (error) {
      callback(error);
    }
  },
});

export function uploadAssessmentAnswerKey(req, res, next) {
  upload.single('file')(req, res, async (uploadError) => {
    if (uploadError) return next(new BadRequestError(uploadError.message));
    if (!req.file) return next(new BadRequestError('An official answer key file is required.'));

    try {
      validateExamPaperFileMetadata(req.file);
      await validateExamPaperFileSignature(req.file.path, req.file.mimetype);
      next();
    } catch (error) {
      try {
        await fs.promises.unlink(req.file.path);
      } catch (cleanupError) {
        return next(cleanupError);
      }
      next(error);
    }
  });
}
