import assessmentService from '../../../services/AssessmentService.js';
import assessmentExamPaperService from '../../../services/AssessmentExamPaperService.js';
import storageService from '../../../services/storage/StorageService.js';

export class AssessmentController {
  async uploadExamPaper(req, res, next) {
    try {
      const examPaper = await assessmentExamPaperService.upload(req.params.id, req.user, req.file);
      res.status(201).json({ status: 'success', data: { examPaper } });
    } catch (error) {
      // The bytes live in storage on a serverless deployment, so a local unlink
      // cannot clean up and its failure must never hide the real error.
      if (req.file?.filename) {
        try {
          await storageService.deleteExamPaper(req.file.filename);
        } catch (cleanupError) {
          // keep the original error
        }
      }
      next(error);
    }
  }

  async getExamPaperDirectUploadUrl(req, res, next) {
    try {
      const result = await assessmentExamPaperService.getDirectUploadUrl(
        req.params.id,
        req.user,
        req.body
      );
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  async confirmExamPaperDirectUpload(req, res, next) {
    try {
      const examPaper = await assessmentExamPaperService.confirmDirectUpload(
        req.params.id,
        req.user,
        req.body
      );
      res.status(201).json({ status: 'success', data: { examPaper } });
    } catch (error) {
      next(error);
    }
  }

  async getLatestExamPaper(req, res, next) {
    try {
      const examPaper = await assessmentExamPaperService.getLatest(req.params.id, req.user);
      res.status(200).json({ status: 'success', data: { examPaper } });
    } catch (error) {
      next(error);
    }
  }

  async downloadExamPaper(req, res, next) {
    try {
      const examPaper = await assessmentExamPaperService.getPaper(
        req.params.id,
        req.params.examPaperId,
        req.user
      );
      const bytes = await storageService.readExamPaper(examPaper.fileName);
      res.setHeader('Content-Type', examPaper.mimeType || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(examPaper.originalName || examPaper.fileName)}`
      );
      res.send(bytes);
    } catch (error) {
      next(error);
    }
  }

  async deleteExamPaper(req, res, next) {
    try {
      const result = await assessmentExamPaperService.deletePaper(
        req.params.id,
        req.params.examPaperId,
        req.user
      );
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  async processExamPaperOCR(req, res, next) {
    try {
      const examPaper = await assessmentExamPaperService.processOCR(
        req.params.id,
        req.params.examPaperId,
        req.user
      );
      res.status(200).json({ status: 'success', data: { examPaper } });
    } catch (error) {
      next(error);
    }
  }

  async updateExamPaperQuestions(req, res, next) {
    try {
      const examPaper = await assessmentExamPaperService.updateDraftQuestions(
        req.params.id,
        req.params.examPaperId,
        req.user,
        req.body.questions
      );
      res.status(200).json({ status: 'success', data: { examPaper } });
    } catch (error) {
      next(error);
    }
  }

  async confirmExamPaperQuestions(req, res, next) {
    try {
      const result = await assessmentExamPaperService.confirmQuestions(
        req.params.id,
        req.params.examPaperId,
        req.user
      );
      res.status(200).json({ status: 'success', data: result });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create an assessment.
   */
  async create(req, res, next) {
    try {
      const assessment = await assessmentService.createAssessment(req.user, req.body);
      res.status(201).json({
        status: 'success',
        data: { assessment },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get assessment by ID.
   */
  async getById(req, res, next) {
    try {
      const assessment = await assessmentService.getAssessmentById(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        data: { assessment },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update assessment.
   */
  async update(req, res, next) {
    try {
      const assessment = await assessmentService.updateAssessment(
        req.params.id,
        req.user,
        req.body
      );
      res.status(200).json({
        status: 'success',
        data: { assessment },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Soft delete assessment.
   */
  async delete(req, res, next) {
    try {
      await assessmentService.deleteAssessment(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        message: 'Assessment deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all assessments (searched, filtered, sorted, paginated).
   */
  async getAll(req, res, next) {
    try {
      const result = await assessmentService.getAssessments(req.user, req.query);
      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Publish assessment.
   */
  async publish(req, res, next) {
    try {
      const assessment = await assessmentService.publishAssessment(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        data: { assessment },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Close assessment.
   */
  async close(req, res, next) {
    try {
      const assessment = await assessmentService.closeAssessment(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        data: { assessment },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get assessments belonging to a specific class.
   */
  async getByClassId(req, res, next) {
    try {
      const query = { ...req.query, classId: req.params.classId };
      const result = await assessmentService.getAssessments(req.user, query);
      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

const assessmentController = new AssessmentController();
export default assessmentController;
