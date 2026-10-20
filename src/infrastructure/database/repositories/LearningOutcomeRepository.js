import BaseRepository from './BaseRepository.js';
import LearningOutcome from '../models/LearningOutcome.js';

export class LearningOutcomeRepository extends BaseRepository {
  constructor() {
    super(LearningOutcome);
  }

  async findBySubject(subject, options = {}) {
    return await this.find({ subject, isActive: true }, options);
  }

  async findBySubjectAndCode(subject, code) {
    return await this.findOne({ subject, code });
  }
}

export default LearningOutcomeRepository;
