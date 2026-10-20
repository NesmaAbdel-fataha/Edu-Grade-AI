import mongoose from 'mongoose';
import LearningOutcomeRepository from '../infrastructure/database/repositories/LearningOutcomeRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../core/errors/AppError.js';

export class LearningOutcomeService {
  constructor() {
    this.learningOutcomeRepository = new LearningOutcomeRepository();
    this.classRepository = new ClassRepository();
  }

  async createLearningOutcome(user, data) {
    await this.assertSubjectAccess(user, data.subject);
    const existing = await this.learningOutcomeRepository.findBySubjectAndCode(data.subject, data.code.toUpperCase());
    if (existing) throw new ConflictError('An active learning outcome with this subject and code already exists');
    return await this.learningOutcomeRepository.create(data);
  }

  async getLearningOutcomeById(id, user) {
    this.assertId(id, 'Learning outcome ID');
    const outcome = await this.learningOutcomeRepository.findById(id);
    if (!outcome) throw new NotFoundError('Learning outcome not found');
    await this.assertSubjectAccess(user, outcome.subject);
    return outcome;
  }

  async listLearningOutcomes(user, query = {}) {
    const { subject, page = 1, limit = 10, sortBy = 'code:asc' } = query;
    const filter = { isActive: true };
    if (user.role === 'admin') {
      if (subject) filter.subject = subject;
    } else {
      const classes = await this.classRepository.find({ teacher: user.id, isActive: true }, { limit: 10000 });
      const subjects = [...new Set(classes.map((classObj) => classObj.subject))];
      if (subject) {
        if (!subjects.includes(subject)) throw new ForbiddenError('You do not have permission to access learning outcomes for this subject');
        filter.subject = subject;
      } else {
        filter.subject = { $in: subjects };
      }
    }
    return await this.learningOutcomeRepository.findAndPaginate(filter, { page, limit, sortBy });
  }

  async updateLearningOutcome(id, user, data) {
    const outcome = await this.getLearningOutcomeById(id, user);
    const targetSubject = data.subject || outcome.subject;
    await this.assertSubjectAccess(user, targetSubject);
    const targetCode = (data.code || outcome.code).toUpperCase();
    if (targetSubject !== outcome.subject || targetCode !== outcome.code) {
      const existing = await this.learningOutcomeRepository.findBySubjectAndCode(targetSubject, targetCode);
      if (existing && existing._id.toString() !== outcome._id.toString()) {
        throw new ConflictError('An active learning outcome with this subject and code already exists');
      }
    }
    return await this.learningOutcomeRepository.update(id, data);
  }

  async deleteLearningOutcome(id, user) {
    await this.getLearningOutcomeById(id, user);
    await this.learningOutcomeRepository.softDelete(id);
  }

  async assertSubjectAccess(user, subject) {
    if (user.role === 'admin') return;
    const classes = await this.classRepository.find({ teacher: user.id, subject, isActive: true }, { limit: 1 });
    if (!classes.length) throw new ForbiddenError('You do not have permission to manage learning outcomes for this subject');
  }

  assertId(id, label) {
    if (!mongoose.isValidObjectId(id)) throw new BadRequestError(`${label} is invalid`);
  }
}

const learningOutcomeService = new LearningOutcomeService();
export default learningOutcomeService;
