import BaseRepository from './BaseRepository.js';
import Student from '../models/Student.js';

export class StudentRepository extends BaseRepository {
  constructor() {
    super(Student);
  }

  /**
   * Find students enrolled in a specific class.
   * @param {string} classId - Class ID
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of students
   */
  async findByClassId(classId, options = {}) {
    return await this.find({ class: classId, isActive: true }, options);
  }

  /**
   * Find a student by roll number within a class.
   * @param {string} classId - Class ID
   * @param {string} rollNumber - Roll number
   * @returns {Promise<import('mongoose').Document|null>} Student document
   */
  async findByRollNumber(classId, rollNumber) {
    return await this.findOne({ class: classId, rollNumber });
  }

  /**
   * Retrieve a student with their enrolled class details populated.
   * @param {string} id - Student ID
   * @returns {Promise<import('mongoose').Document|null>} Student with details
   */
  async findWithDetails(id) {
    return await this.findById(id, ['class']);
  }

  /**
   * Search students using a text query on name or roll number, applying filters and pagination.
   * @param {string} query - Text search term
   * @param {object} filter - Match filters
   * @param {object} paginationOptions - Sorting and paging settings
   * @returns {Promise<object>} Paginated docs result
   */
  async searchStudents(query = '', filter = {}, paginationOptions = {}) {
    const searchFilter = { ...filter };
    if (query) {
      searchFilter.$or = [
        { firstName: { $regex: query, $options: 'i' } },
        { lastName: { $regex: query, $options: 'i' } },
        { rollNumber: { $regex: query, $options: 'i' } },
      ];
    }
    return await this.findAndPaginate(searchFilter, paginationOptions);
  }
}

export default StudentRepository;
