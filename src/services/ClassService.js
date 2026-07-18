import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import { NotFoundError, ForbiddenError } from '../core/errors/AppError.js';

export class ClassService {
  constructor() {
    this.classRepository = new ClassRepository();
  }

  /**
   * Create a new class under a teacher.
   * @param {string} teacherId - Teacher ID reference
   * @param {object} classData - Name, subject, academicYear, gradeLevel, semester
   * @returns {Promise<object>} Created class
   */
  async createClass(teacherId, classData) {
    return await this.classRepository.create({
      ...classData,
      teacher: teacherId,
    });
  }

  /**
   * Get class details by ID, checking access permissions.
   * @param {string} classId - Class ID
   * @param {object} user - Logged-in user context
   * @returns {Promise<object>} Class details
   */
  async getClassById(classId, user) {
    const classObj = await this.classRepository.findById(classId);
    if (!classObj) {
      throw new NotFoundError('Class not found');
    }

    // Authorization: Teachers can only view their own classes
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to view this class');
    }

    return classObj;
  }

  /**
   * Update a class, checking access permissions.
   * @param {string} classId - Class ID
   * @param {object} user - Logged-in user context
   * @param {object} updateData - Fields to update
   * @returns {Promise<object>} Updated class
   */
  async updateClass(classId, user, updateData) {
    const classObj = await this.classRepository.findById(classId);
    if (!classObj) {
      throw new NotFoundError('Class not found');
    }

    // Authorization: Teachers can only update their own classes
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to modify this class');
    }

    return await this.classRepository.update(classId, updateData);
  }

  /**
   * Soft-delete a class, checking access permissions.
   * @param {string} classId - Class ID
   * @param {object} user - Logged-in user context
   */
  async deleteClass(classId, user) {
    const classObj = await this.classRepository.findById(classId);
    if (!classObj) {
      throw new NotFoundError('Class not found');
    }

    // Authorization: Teachers can only delete their own classes
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to delete this class');
    }

    await this.classRepository.softDelete(classId);
  }

  /**
   * Retrieve classes with filtering, sorting, searching, and pagination.
   * @param {object} user - Logged-in user context
   * @param {object} query - Query parameters (page, limit, sortBy, q, isActive, subject, etc.)
   * @returns {Promise<object>} Paginated class list
   */
  async getClasses(user, query) {
    const { 
      page = 1, 
      limit = 10, 
      sortBy = 'createdAt:desc', 
      q = '', 
      isActive, 
      subject, 
      academicYear, 
      gradeLevel, 
      semester, 
      teacherId 
    } = query;

    const filter = {};

    // Authorization filter: Teachers only see their own classes
    if (user.role !== 'admin') {
      filter.teacher = user.id;
    } else if (teacherId) {
      // Admins can optionally filter by teacherId
      filter.teacher = teacherId;
    }

    // Filtering conditions
    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }
    if (subject) {
      filter.subject = subject;
    }
    if (academicYear) {
      filter.academicYear = academicYear;
    }
    if (gradeLevel) {
      filter.gradeLevel = gradeLevel;
    }
    if (semester) {
      filter.semester = semester;
    }

    const paginationOptions = { page, limit, sortBy, populate: ['teacher'] };

    return await this.classRepository.searchClasses(q, filter, paginationOptions);
  }
}

const classService = new ClassService();
export default classService;
