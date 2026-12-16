import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import AssessmentExamPaperRepository from '../infrastructure/database/repositories/AssessmentExamPaperRepository.js';
import AssessmentAnswerKeyRepository from '../infrastructure/database/repositories/AssessmentAnswerKeyRepository.js';
import storageService from './storage/StorageService.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../core/errors/AppError.js';

export class AssessmentService {
  constructor({ storage = storageService } = {}) {
    this.assessmentRepository = new AssessmentRepository();
    this.classRepository = new ClassRepository();
    this.examPaperRepository = new AssessmentExamPaperRepository();
    this.answerKeyRepository = new AssessmentAnswerKeyRepository();
    this.storage = storage;
  }

  /**
   * Create an assessment for a class.
   * @param {object} user - Authenticated user context
   * @param {object} assessmentData - Title, type, class, subject, totalMarks, date, notes
   * @returns {Promise<object>} Created assessment
   */
  async createAssessment(user, assessmentData) {
    const classObj = await this.classRepository.findById(assessmentData.class);
    if (!classObj) {
      throw new NotFoundError('Class not found');
    }

    if (!classObj.isActive) {
      throw new BadRequestError('Cannot create assessment for an inactive class');
    }

    // Authorization: Teacher must own the class
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to create assessments for this class');
    }

    return await this.assessmentRepository.create({
      ...assessmentData,
      status: 'Draft',
    });
  }

  /**
   * Retrieve an assessment by ID with ownership checks.
   * @param {string} id - Assessment ID
   * @param {object} user - Authenticated user context
   * @returns {Promise<object>} The assessment document
   */
  async getAssessmentById(id, user) {
    const assessment = await this.assessmentRepository.findById(id);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (!classObj) {
      throw new NotFoundError('Associated class not found');
    }

    // Authorization: Teacher must own the associated class
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to access this assessment');
    }

    return assessment;
  }

  /**
   * Update an assessment.
   * @param {string} id - Assessment ID
   * @param {object} user - Authenticated user context
   * @param {object} updateData - Updated attributes
   * @returns {Promise<object>} Updated assessment document
   */
  async updateAssessment(id, user, updateData) {
    const assessment = await this.assessmentRepository.findById(id);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (!classObj) {
      throw new NotFoundError('Associated class not found');
    }

    // Authorization
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to modify this assessment');
    }

    // Prevent modifications if assessment is closed
    if (assessment.status === 'Closed') {
      throw new BadRequestError('Cannot modify a closed assessment');
    }

    // If changing classes, validate permission on new class
    if (updateData.class && updateData.class !== assessment.class.toString()) {
      const newClassObj = await this.classRepository.findById(updateData.class);
      if (!newClassObj) {
        throw new NotFoundError('Target class not found');
      }
      if (user.role !== 'admin' && newClassObj.teacher.toString() !== user.id) {
        throw new ForbiddenError('You do not have permission to transfer assessments to this class');
      }
      if (!newClassObj.isActive) {
        throw new BadRequestError('Target class is inactive');
      }
    }

    // Validate status transition if status is being updated directly
    if (updateData.status && updateData.status !== assessment.status) {
      this.validateStatusTransition(assessment.status, updateData.status);
      if (updateData.status === 'Published') {
        updateData.publishedAt = new Date();
      }
      if (updateData.status === 'Correcting') {
        const examPaper = await this.examPaperRepository.findLatestByAssessmentId(assessment._id);
        if (examPaper && examPaper.status !== 'Confirmed') {
          throw new BadRequestError('Confirm the reviewed exam-paper questions before starting correction.');
        }
      }
    }

    if (assessment.status === 'Published' && !assessment.publishedAt) {
      updateData.publishedAt = assessment.updatedAt;
    }
    return await this.assessmentRepository.update(id, updateData);
  }

  /**
   * Soft delete an assessment.
   */
  async deleteAssessment(id, user) {
    const assessment = await this.assessmentRepository.findById(id);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (!classObj) {
      throw new NotFoundError('Associated class not found');
    }

    // Authorization
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to delete this assessment');
    }

    await this.deleteAssessmentUploads(id);
    await this.assessmentRepository.softDelete(id);
  }

  /**
   * Remove the exam paper and answer key uploads of an assessment: the stored
   * objects and their records. A deleted assessment used to leave both behind,
   * so the bucket and the upload collections kept rows nothing could reach.
   * A storage failure never blocks the delete; it is reported in the summary.
   */
  async deleteAssessmentUploads(assessmentId) {
    const summary = { examPapers: 0, answerKeys: 0, storageFailures: [] };

    const examPapers = await this.examPaperRepository.find({ assessment: assessmentId }, { limit: 1000 });
    for (const examPaper of examPapers) {
      try {
        await this.storage.deleteExamPaper(examPaper.fileName);
      } catch (error) {
        summary.storageFailures.push({ kind: 'examPaper', fileName: examPaper.fileName, message: error.message });
      }
      await this.examPaperRepository.delete(examPaper._id);
      summary.examPapers += 1;
    }

    const answerKeys = await this.answerKeyRepository.find({ assessment: assessmentId }, { limit: 1000 });
    for (const answerKey of answerKeys) {
      try {
        await this.storage.deleteAnswerKey(answerKey.fileName);
      } catch (error) {
        summary.storageFailures.push({ kind: 'answerKey', fileName: answerKey.fileName, message: error.message });
      }
      await this.answerKeyRepository.delete(answerKey._id);
      summary.answerKeys += 1;
    }

    return summary;
  }

  /**
   * Transition assessment status to Published.
   */
  async publishAssessment(id, user) {
    const assessment = await this.assessmentRepository.findById(id);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (!classObj) {
      throw new NotFoundError('Associated class not found');
    }

    // Authorization
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to publish this assessment');
    }

    this.validateStatusTransition(assessment.status, 'Published');

    return await this.assessmentRepository.update(id, { status: 'Published', publishedAt: new Date() });
  }

  /**
   * Transition assessment status to Closed.
   */
  async closeAssessment(id, user) {
    const assessment = await this.assessmentRepository.findById(id);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (!classObj) {
      throw new NotFoundError('Associated class not found');
    }

    // Authorization
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to close this assessment');
    }

    this.validateStatusTransition(assessment.status, 'Closed');

    return await this.assessmentRepository.update(id, { status: 'Closed' });
  }

  /**
   * Query and search assessments with filters, sorting, and pagination.
   */
  async getAssessments(user, query) {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt:desc',
      q = '',
      classId,
      subject,
      type,
      status,
      startDate,
      endDate,
    } = query;

    const filter = {};

    if (user.role !== 'admin') {
      // Find classes owned by teacher
      const teacherClasses = await this.classRepository.find({ teacher: user.id });
      const teacherClassIds = teacherClasses.map((c) => c._id);

      if (classId) {
        if (!teacherClassIds.map((id) => id.toString()).includes(classId)) {
          throw new ForbiddenError('You do not have permission to view assessments from this class');
        }
        filter.class = classId;
      } else {
        filter.class = { $in: teacherClassIds };
      }
    } else if (classId) {
      filter.class = classId;
    }

    // Apply filters
    if (subject) {
      filter.subject = subject;
    }
    if (type) {
      filter.type = type;
    }
    if (status) {
      filter.status = status;
    }
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        filter.date.$gte = new Date(startDate);
      }
      if (endDate) {
        filter.date.$lte = new Date(endDate);
      }
    }

    const paginationOptions = { page, limit, sortBy, populate: ['class'] };
    return await this.assessmentRepository.searchAssessments(q, filter, paginationOptions);
  }

  /**
   * Validation of workflow status transitions.
   */
  validateStatusTransition(currentStatus, newStatus) {
    if (currentStatus === newStatus) return;

    if (currentStatus === 'Closed') {
      throw new BadRequestError('Cannot transition from Closed status');
    }

    const allowedTransitions = {
      Draft: ['Published', 'Closed', 'ReadyForCorrection'],
      ReadyForCorrection: ['Correcting', 'Closed'],
      Correcting: ['Reviewed', 'Closed'],
      Reviewed: ['Published', 'Closed'],
      Published: ['Closed'],
    };

    const allowed = allowedTransitions[currentStatus] || [];
    if (!allowed.includes(newStatus)) {
      throw new BadRequestError(`Invalid status transition from ${currentStatus} to ${newStatus}`);
    }
  }
}

const assessmentService = new AssessmentService();
export default assessmentService;
