import BaseRepository from './BaseRepository.js';
import AssessmentQuestion from '../models/AssessmentQuestion.js';

export class AssessmentQuestionRepository extends BaseRepository {
  constructor() { super(AssessmentQuestion); }
  async findByAssessmentId(assessmentId, options = {}) { return this.find({ assessment: assessmentId }, { sort: { questionOrder: 1 }, ...options }); }
  async findExistingQuestion(assessment, questionNumber) { return this.findOne({ assessment, questionNumber }); }
  async findBySourceExamPaperId(examPaperId, options = {}) { return this.find({ sourceExamPaper: examPaperId }, { sort: { questionOrder: 1 }, ...options }); }
}
export default AssessmentQuestionRepository;
