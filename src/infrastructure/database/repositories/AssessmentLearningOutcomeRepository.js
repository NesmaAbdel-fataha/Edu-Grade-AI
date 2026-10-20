import BaseRepository from './BaseRepository.js';
import AssessmentLearningOutcome from '../models/AssessmentLearningOutcome.js';

export class AssessmentLearningOutcomeRepository extends BaseRepository {
  constructor() {
    super(AssessmentLearningOutcome);
  }

  async findByAssessmentId(assessmentId, options = {}) {
    return await this.find({ assessment: assessmentId }, options);
  }

  async findByLearningOutcomeId(learningOutcomeId, options = {}) {
    return await this.find({ learningOutcome: learningOutcomeId }, options);
  }

  async findMapping(assessmentId, learningOutcomeId) {
    return await this.findOne({ assessment: assessmentId, learningOutcome: learningOutcomeId });
  }
}

export default AssessmentLearningOutcomeRepository;
