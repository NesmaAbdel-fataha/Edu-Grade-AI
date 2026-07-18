import BaseRepository from './BaseRepository.js';
import Teacher from '../models/Teacher.js';

export class TeacherRepository extends BaseRepository {
  constructor() {
    super(Teacher);
  }

  /**
   * Find a teacher by their email address.
   * @param {string} email - Teacher email
   * @returns {Promise<import('mongoose').Document|null>} Teacher document
   */
  async findByEmail(email) {
    if (!email) return null;
    return await this.findOne({ email: email.toLowerCase() });
  }

  /**
   * Retrieve active teachers.
   * @param {object} options - Search options (pagination, etc.)
   * @returns {Promise<Array>} List of active teachers
   */
  async findActive(options = {}) {
    return await this.find({ isActive: true }, options);
  }
}

export default TeacherRepository;
