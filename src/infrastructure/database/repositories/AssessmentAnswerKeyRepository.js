import BaseRepository from './BaseRepository.js';
import AssessmentAnswerKey from '../models/AssessmentAnswerKey.js';

export class AssessmentAnswerKeyRepository extends BaseRepository {
  constructor() { super(AssessmentAnswerKey); }

  async findLatestByAssessmentId(assessmentId) {
    const [answerKey] = await this.find({ assessment: assessmentId }, { sort: { createdAt: -1 }, limit: 1 });
    return answerKey || null;
  }

  async findByAssessmentAndId(assessmentId, answerKeyId) {
    return this.findOne({ _id: answerKeyId, assessment: assessmentId });
  }
}

export default AssessmentAnswerKeyRepository;
