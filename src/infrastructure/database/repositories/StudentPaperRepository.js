import BaseRepository from './BaseRepository.js';
import StudentPaper from '../models/StudentPaper.js';

export class StudentPaperRepository extends BaseRepository {
  constructor() {
    super(StudentPaper);
  }

  /**
   * Find student papers uploaded for a specific assessment.
   * @param {string} assessmentId - Assessment ID reference
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of papers
   */
  async findByAssessmentId(assessmentId, options = {}) {
    return await this.find({ assessment: assessmentId }, options);
  }

  /**
   * Find papers belonging to a specific student.
   * @param {string} studentId - Student ID reference
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of papers
   */
  async findByStudentId(studentId, options = {}) {
    return await this.find({ student: studentId }, options);
  }

  /**
   * Find a specific student paper.
   * @param {string} studentId - Student ID reference
   * @param {string} assessmentId - Assessment ID reference
   * @returns {Promise<import('mongoose').Document|null>} Student paper document
   */
  async findSpecificPaper(studentId, assessmentId) {
    return await this.findOne({ student: studentId, assessment: assessmentId });
  }

  /**
   * Find papers waiting for OCR extraction.
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of papers
   */
  async findPendingOCR(options = {}) {
    return await this.find({ ocrStatus: 'Pending' }, options);
  }

  /**
   * Find papers waiting for automatic correction.
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of papers
   */
  async findPendingCorrection(options = {}) {
    return await this.find({ correctionStatus: 'Pending' }, options);
  }
}

export default StudentPaperRepository;
