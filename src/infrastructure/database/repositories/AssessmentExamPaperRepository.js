import BaseRepository from './BaseRepository.js';
import AssessmentExamPaper from '../models/AssessmentExamPaper.js';

export class AssessmentExamPaperRepository extends BaseRepository {
  constructor() {
    super(AssessmentExamPaper);
  }

  async findLatestByAssessmentId(assessmentId) {
    return this.model.findOne({ assessment: assessmentId }).sort({ createdAt: -1, _id: -1 }).exec();
  }

  async findByAssessmentAndId(assessmentId, id) {
    return this.findOne({ assessment: assessmentId, _id: id });
  }
}

export default AssessmentExamPaperRepository;
