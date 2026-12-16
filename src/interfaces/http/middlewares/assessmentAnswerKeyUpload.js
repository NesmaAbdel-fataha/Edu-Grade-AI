import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { BadRequestError } from '../../../core/errors/AppError.js';
import { validateExamPaperFileMetadata, validateExamPaperFileSignature } from '../../../utils/examPaperFile.js';
import storageService from '../../../services/storage/StorageService.js';

export const ANSWER_KEYS_DIR = path.join(process.cwd(), 'storage', 'assessment-answer-keys');

const upload = multer({
  storage: multer.memoryStorage(),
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
      await validateExamPaperFileSignature(req.file.buffer, req.file.mimetype);

      const ext = path.extname(req.file.originalname).toLowerCase();
      const fileName = `${randomUUID()}${ext}`;
      req.file.filename = fileName;

      const stored = await storageService.uploadAnswerKey({
        fileName,
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
      });
      req.file.storageKey = stored.key;

      req.file.path = path.join(ANSWER_KEYS_DIR, fileName);
      next();
    } catch (error) {
      next(error);
    }
  });
}
