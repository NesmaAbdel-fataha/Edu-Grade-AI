import StudentPaperRepository from '../infrastructure/database/repositories/StudentPaperRepository.js';
import StudentRepository from '../infrastructure/database/repositories/StudentRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import OCRExtractionRepository from '../infrastructure/database/repositories/OCRExtractionRepository.js';
import { NotFoundError, ForbiddenError, BadRequestError, ConflictError } from '../core/errors/AppError.js';
import storageService from './storage/StorageService.js';

export class StudentPaperService {
  constructor() {
    this.studentPaperRepository = new StudentPaperRepository();
    this.studentRepository = new StudentRepository();
    this.assessmentRepository = new AssessmentRepository();
    this.classRepository = new ClassRepository();
    this.ocrExtractionRepository = new OCRExtractionRepository();
    this.storage = storageService;
  }

  async validateSubmissionContext(user, studentId, assessmentId) {
    // 1. Verify assessment exists
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }
    if (assessment.status === 'Closed') {
      throw new BadRequestError('Cannot submit a paper for a closed assessment');
    }

    // 2. Verify student exists
    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student not found');
    }

    // 3. Verify student belongs to the assessment's class
    if (student.class.toString() !== assessment.class.toString()) {
      throw new BadRequestError('Student does not belong to the assessment class');
    }

    // 4. Verify teacher owns the class
    const classObj = await this.classRepository.findById(assessment.class);
    if (!classObj) {
      throw new NotFoundError('Class not found');
    }
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to submit papers for this class');
    }

    // 5. Verify student does not have duplicate submissions
    const existing = await this.studentPaperRepository.findSpecificPaper(studentId, assessmentId);
    if (existing) {
      throw new ConflictError('Student has already submitted a paper for this assessment');
    }

    return { assessment, student, classObj };
  }

  /**
   * Submit/create a student paper.
   * @param {object} user - Authenticated user context
   * @param {object} paperData - student, assessment, uploadedImages
   * @returns {Promise<object>} Created paper
   */
  async createPaper(user, paperData) {
    const { student: studentId, assessment: assessmentId, uploadedImages = [] } = paperData;

    if (!uploadedImages.length) {
      throw new BadRequestError('At least one student paper image is required');
    }
    if (uploadedImages.length > 5) {
      throw new BadRequestError('A student paper cannot exceed 5 images.');
    }

    await this.validateSubmissionContext(user, studentId, assessmentId);

    return await this.studentPaperRepository.create({
      student: studentId,
      assessment: assessmentId,
      uploadedImages,
      ocrStatus: 'Pending',
      correctionStatus: 'Pending',
      teacherReviewStatus: 'Pending',
    });
  }

  /**
   * Retrieve a paper by ID with permissions verification.
   */
  async getPaperById(id, user) {
    const paper = await this.studentPaperRepository.findById(id, ['student', 'assessment']);
    if (!paper) {
      throw new NotFoundError('Student paper not found');
    }

    const assessment = await this.assessmentRepository.findById(paper.assessment);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (user.role !== 'admin' && (!classObj || classObj.teacher.toString() !== user.id)) {
      throw new ForbiddenError('You do not have permission to access this student paper');
    }

    return paper;
  }

  /**
   * Retrieve a student paper image buffer with permission verification.
   */
  async getImageFile(id, imageIndex, user) {
    const paper = await this.getPaperById(id, user);
    const index = parseInt(imageIndex, 10);
    if (isNaN(index) || index < 0 || index >= (paper.uploadedImages || []).length) {
      throw new NotFoundError('Image not found for this student paper');
    }
    const key = paper.uploadedImages[index];
    const buffer = await this.storage.read(key);
    const ext = (key.match(/\.[0-9a-z]+$/i)?.[0] || '.png').toLowerCase();
    const mimeTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    const mimeType = mimeTypes[ext] || 'image/png';
    return { buffer, mimeType, key };
  }

  /**
   * Retrieve papers submitted for an assessment.
   */
  async getPapersByAssessment(assessmentId, user) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (user.role !== 'admin' && (!classObj || classObj.teacher.toString() !== user.id)) {
      throw new ForbiddenError('You do not have permission to view papers for this assessment');
    }

    return await this.studentPaperRepository.findByAssessmentId(assessmentId, { populate: ['student', 'assessment'] });
  }

  /**
   * Retrieve papers belonging to a specific student.
   */
  async getPapersByStudent(studentId, user) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student not found');
    }

    const filter = { student: studentId };

    if (user.role !== 'admin') {
      const teacherClasses = await this.classRepository.find({ teacher: user.id });
      const teacherClassIds = teacherClasses.map((c) => c._id);

      const assessments = await this.assessmentRepository.find({ class: { $in: teacherClassIds } });
      const assessmentIds = assessments.map((a) => a._id);

      filter.assessment = { $in: assessmentIds };
    }

    return await this.studentPaperRepository.find(filter, { populate: ['student', 'assessment'] });
  }

  /**
   * Soft delete a paper.
   */
  async deletePaper(id, user) {
    const paper = await this.studentPaperRepository.findById(id);
    if (!paper) {
      throw new NotFoundError('Student paper not found');
    }

    const assessment = await this.assessmentRepository.findById(paper.assessment);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (user.role !== 'admin' && (!classObj || classObj.teacher.toString() !== user.id)) {
      throw new ForbiddenError('You do not have permission to delete this student paper');
    }

    await this.studentPaperRepository.softDelete(id);
    const extractions = await this.ocrExtractionRepository.findByStudentPaperId(id, { limit: 10000 });
    await Promise.all(extractions.map((extraction) => this.ocrExtractionRepository.softDelete(extraction._id)));
  }

  /**
   * Update workflow status (OCR, correction, teacher review).
   */
  async updateWorkflowStatus(id, user, statusUpdates) {
    const paper = await this.studentPaperRepository.findById(id);
    if (!paper) {
      throw new NotFoundError('Student paper not found');
    }

    const assessment = await this.assessmentRepository.findById(paper.assessment);
    if (!assessment) {
      throw new NotFoundError('Assessment not found');
    }

    const classObj = await this.classRepository.findById(assessment.class);
    if (user.role !== 'admin' && (!classObj || classObj.teacher.toString() !== user.id)) {
      throw new ForbiddenError('You do not have permission to update status on this student paper');
    }

    const updates = {};

    if (statusUpdates.ocrStatus) {
      this.validateOcrStatusTransition(paper.ocrStatus, statusUpdates.ocrStatus);
      updates.ocrStatus = statusUpdates.ocrStatus;
    }

    if (statusUpdates.correctionStatus) {
      this.validateCorrectionStatusTransition(paper.correctionStatus, statusUpdates.correctionStatus);
      updates.correctionStatus = statusUpdates.correctionStatus;
    }

    if (statusUpdates.teacherReviewStatus) {
      this.validateReviewStatusTransition(paper.teacherReviewStatus, statusUpdates.teacherReviewStatus);
      updates.teacherReviewStatus = statusUpdates.teacherReviewStatus;
    }

    return await this.studentPaperRepository.update(id, updates);
  }

  // State Transition Machine Rules
  validateOcrStatusTransition(current, next) {
    if (current === next) return;
    const allowed = {
      Pending: ['Processing', 'Failed'],
      Processing: ['Completed', 'Failed'],
      Completed: [],
      Failed: ['Pending', 'Processing'],
    };
    if (!allowed[current] || !allowed[current].includes(next)) {
      throw new BadRequestError(`Invalid OCR status transition from ${current} to ${next}`);
    }
  }

  validateCorrectionStatusTransition(current, next) {
    if (current === next) return;
    const allowed = {
      Pending: ['In Progress'],
      'In Progress': ['Completed', 'Pending'],
      Completed: [],
    };
    if (!allowed[current] || !allowed[current].includes(next)) {
      throw new BadRequestError(`Invalid correction status transition from ${current} to ${next}`);
    }
  }

  validateReviewStatusTransition(current, next) {
    if (current === next) return;
    const allowed = {
      Pending: ['Reviewed'],
      Reviewed: ['Pending'],
    };
    if (!allowed[current] || !allowed[current].includes(next)) {
      throw new BadRequestError(`Invalid teacher review status transition from ${current} to ${next}`);
    }
  }
}

const studentPaperService = new StudentPaperService();
export default studentPaperService;
