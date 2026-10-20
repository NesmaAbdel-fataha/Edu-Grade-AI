import BaseRepository from './BaseRepository.js';
import Grade from '../models/Grade.js';

export class GradeRepository extends BaseRepository {
  constructor() { super(Grade); }

  async createGrade(data) { return await this.create(data); }
  async updateGrade(id, data) { return await this.update(id, data); }
  async findByAssessment(assessmentId, options = {}) {
    return await this.findAndPaginate({ assessment: assessmentId }, options);
  }
  async findByStudent(studentId, options = {}) {
    return await this.findAndPaginate({ student: studentId }, options);
  }
  async findExistingGrade(studentId, assessmentId) {
    return await this.findOne({ student: studentId, assessment: assessmentId });
  }
  async searchGrades(query = '', filter = {}, options = {}) {
    const searchFilter = { ...filter };
    if (query) searchFilter.feedback = { $regex: query, $options: 'i' };
    return await this.findAndPaginate(searchFilter, options);
  }
}

export default GradeRepository;
