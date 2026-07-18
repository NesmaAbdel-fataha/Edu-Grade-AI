import BaseRepository from './BaseRepository.js';
import Class from '../models/Class.js';

export class ClassRepository extends BaseRepository {
  constructor() {
    super(Class);
  }

  /**
   * Find classes assigned to a specific teacher.
   * @param {string} teacherId - Teacher ID reference
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of classes
   */
  async findByTeacherId(teacherId, options = {}) {
    return await this.find({ teacher: teacherId, isActive: true }, options);
  }

  /**
   * Find a class by name and academic year.
   * @param {string} name - Class name
   * @param {string} academicYear - Academic year
   * @returns {Promise<import('mongoose').Document|null>} Class document
   */
  async findByNameAndYear(name, academicYear) {
    return await this.findOne({ name, academicYear });
  }

  /**
   * Find class by ID with relations populated.
   * @param {string} id - Class ID
   * @returns {Promise<import('mongoose').Document|null>} Class with details
   */
  async findWithDetails(id) {
    return await this.findById(id, ['teacher']);
  }

  /**
   * Search classes using a text query on name or subject, applying filters and pagination.
   * @param {string} query - Text search term
   * @param {object} filter - Match filters
   * @param {object} paginationOptions - Sorting and paging settings
   * @returns {Promise<object>} Paginated docs result
   */
  async searchClasses(query = '', filter = {}, paginationOptions = {}) {
    const searchFilter = { ...filter };
    if (query) {
      searchFilter.$or = [
        { name: { $regex: query, $options: 'i' } },
        { subject: { $regex: query, $options: 'i' } },
      ];
    }
    return await this.findAndPaginate(searchFilter, paginationOptions);
  }
}

export default ClassRepository;
