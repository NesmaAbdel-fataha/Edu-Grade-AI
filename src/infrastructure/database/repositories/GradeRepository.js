import BaseRepository from './BaseRepository.js';
import Grade from '../models/Grade.js';

export class GradeRepository extends BaseRepository {
  constructor() {
    super(Grade);
  }

  /**
   * Find grades associated with a specific assessment.
   * @param {string} assessmentId - Assessment ID reference
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of grades
   */
  async findByAssessmentId(assessmentId, options = {}) {
    return await this.find({ assessment: assessmentId }, options);
  }

  /**
   * Find grades associated with a specific student.
   * @param {string} studentId - Student ID reference
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of grades
   */
  async findByStudentId(studentId, options = {}) {
    return await this.find({ student: studentId }, options);
  }

  /**
   * Find a specific grade record for a student in an assessment.
   * @param {string} studentId - Student ID reference
   * @param {string} assessmentId - Assessment ID reference
   * @returns {Promise<import('mongoose').Document|null>} Grade document
   */
  async findSpecificGrade(studentId, assessmentId) {
    return await this.findOne({ student: studentId, assessment: assessmentId });
  }

  /**
   * Find unpublished grades.
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of grades
   */
  async findUnpublished(options = {}) {
    return await this.find({ published: false }, options);
  }
}

export default GradeRepository;
