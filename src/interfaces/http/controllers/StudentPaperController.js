import studentPaperService from '../../../services/StudentPaperService.js';

export class StudentPaperController {
  /**
   * Create student paper / upload exam submission.
   */
  async create(req, res, next) {
    try {
      // Map uploaded multer files to real accessible HTTP URLs
      const uploadedImages = req.files
        ? req.files.map((file) => `${req.protocol}://${req.get('host')}/uploads/papers/${file.filename}`)
        : [];

      const paperData = {
        student: req.body.student,
        assessment: req.body.assessment,
        uploadedImages: uploadedImages.length > 0 ? uploadedImages : req.body.uploadedImages || [],
      };

      const paper = await studentPaperService.createPaper(req.user, paperData);

      res.status(201).json({
        status: 'success',
        data: { paper },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieve student paper by ID.
   */
  async getById(req, res, next) {
    try {
      const paper = await studentPaperService.getPaperById(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        data: { paper },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieve papers belonging to a specific assessment.
   */
  async getByAssessment(req, res, next) {
    try {
      const papers = await studentPaperService.getPapersByAssessment(req.params.assessmentId, req.user);
      res.status(200).json({
        status: 'success',
        data: { papers },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieve papers belonging to a specific student.
   */
  async getByStudent(req, res, next) {
    try {
      const papers = await studentPaperService.getPapersByStudent(req.params.studentId, req.user);
      res.status(200).json({
        status: 'success',
        data: { papers },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Soft delete a student paper.
   */
  async delete(req, res, next) {
    try {
      await studentPaperService.deletePaper(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        message: 'Student paper deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update workflow status parameters (OCR, Correction, Review).
   */
  async updateWorkflow(req, res, next) {
    try {
      const paper = await studentPaperService.updateWorkflowStatus(
        req.params.id,
        req.user,
        req.body
      );
      res.status(200).json({
        status: 'success',
        data: { paper },
      });
    } catch (error) {
      next(error);
    }
  }
}

const studentPaperController = new StudentPaperController();
export default studentPaperController;
