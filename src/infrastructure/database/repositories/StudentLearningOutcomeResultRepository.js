import BaseRepository from './BaseRepository.js';
import StudentLearningOutcomeResult from '../models/StudentLearningOutcomeResult.js';

export class StudentLearningOutcomeResultRepository extends BaseRepository {
  constructor() {
    super(StudentLearningOutcomeResult);
  }

  async findByAssessmentId(assessmentId, options = {}) {
    return await this.find({ assessment: assessmentId }, options);
  }

  async findByStudentId(studentId, options = {}) {
    return await this.find({ student: studentId }, options);
  }

  async findByAssessmentAndLearningOutcome(assessmentId, learningOutcomeId, options = {}) {
    return await this.find({ assessment: assessmentId, learningOutcome: learningOutcomeId }, options);
  }

  async findExistingResult(studentId, assessmentId, learningOutcomeId) {
    return await this.findOne({ student: studentId, assessment: assessmentId, learningOutcome: learningOutcomeId });
  }
}

export default StudentLearningOutcomeResultRepository;
