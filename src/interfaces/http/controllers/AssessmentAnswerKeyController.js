import { unlink } from 'node:fs/promises';
import path from 'node:path';
import service from '../../../services/AssessmentAnswerKeyService.js';
import { ANSWER_KEYS_DIR } from '../middlewares/assessmentAnswerKeyUpload.js';

export class AssessmentAnswerKeyController {
  async upload(req, res, next) {
    try {
      const answerKey = await service.upload(req.params.id, req.user, req.file);
      res.status(201).json({ status: 'success', data: { answerKey } });
    } catch (error) {
      if (req.file?.path) {
        try {
          await unlink(req.file.path);
        } catch (cleanupError) {
          return next(cleanupError);
        }
      }
      next(error);
    }
  }

  async getDirectUploadUrl(req, res, next) {
    try {
      const result = await service.getDirectUploadUrl(
        req.params.id,
        req.user,
        req.body
      );
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  async confirmDirectUpload(req, res, next) {
    try {
      const answerKey = await service.confirmDirectUpload(
        req.params.id,
        req.user,
        req.body
      );
      res.status(201).json({ status: 'success', data: { answerKey } });
    } catch (error) {
      next(error);
    }
  }

  async getLatest(req, res, next) {
    try {
      const answerKey = await service.getLatest(req.params.id, req.user);
      res.json({ status: 'success', data: { answerKey } });
    } catch (error) {
      next(error);
    }
  }

  async download(req, res, next) {
    try {
      const answerKey = await service.getKey(req.params.id, req.params.answerKeyId, req.user);
      res.download(path.join(ANSWER_KEYS_DIR, answerKey.fileName), answerKey.originalName, (error) => {
        if (error) next(error);
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteKey(req, res, next) {
    try {
      const result = await service.deleteKey(
        req.params.id,
        req.params.answerKeyId,
        req.user
      );
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  async processOCR(req, res, next) {
    try {
      const answerKey = await service.processOCR(req.params.id, req.params.answerKeyId, req.user);
      res.json({ status: 'success', data: { answerKey } });
    } catch (error) {
      next(error);
    }
  }

  async updateDraft(req, res, next) {
    try {
      const answerKey = await service.updateDraftAnswers(
        req.params.id,
        req.params.answerKeyId,
        req.user,
        req.body.answers
      );
      res.json({ status: 'success', data: { answerKey } });
    } catch (error) {
      next(error);
    }
  }

  async approve(req, res, next) {
    try {
      const result = await service.approve(req.params.id, req.params.answerKeyId, req.user);
      res.json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }
}

export default new AssessmentAnswerKeyController();
