import BaseRepository from './BaseRepository.js';
import Assessment from '../models/Assessment.js';

export class AssessmentRepository extends BaseRepository {
  constructor() {
    super(Assessment);
  }

  /**
   * Find assessments belonging to a class.
   * @param {string} classId - Class ID reference
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of assessments
   */
  async findByClassId(classId, options = {}) {
    return await this.find({ class: classId }, options);
  }

  /**
   * Find assessments matching a specific status.
   * @param {string} status - Assessment status enum
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of assessments
   */
  async findByStatus(status, options = {}) {
    return await this.find({ status }, options);
  }

  /**
   * Find assessments in a class matching a specific type.
   * @param {string} classId - Class ID reference
   * @param {string} type - Assessment type
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of assessments
   */
  async findByClassAndType(classId, type, options = {}) {
    return await this.find({ class: classId, type }, options);
  }

  /**
   * Retrieve assessment details, including the associated class.
   * @param {string} id - Assessment ID
   * @returns {Promise<import('mongoose').Document|null>} Assessment with details
   */
  async findWithDetails(id) {
    return await this.findById(id, ['class']);
  }

  /**
   * Search and filter assessments with pagination and sorting.
   * @param {string} query - Keyword for title/subject search
   * @param {object} filter - Filters (class, subject, type, status, date)
   * @param {object} paginationOptions - Page, limit, sortBy, populate
   * @returns {Promise<object>} Paginated docs
   */
  async searchAssessments(query = '', filter = {}, paginationOptions = {}) {
    const searchFilter = { ...filter };
    if (query) {
      searchFilter.$or = [
        { title: { $regex: query, $options: 'i' } },
        { subject: { $regex: query, $options: 'i' } },
      ];
    }
    return await this.findAndPaginate(searchFilter, paginationOptions);
  }
}

export default AssessmentRepository;
