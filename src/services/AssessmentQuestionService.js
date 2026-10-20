import mongoose from 'mongoose';
import AssessmentQuestionRepository from '../infrastructure/database/repositories/AssessmentQuestionRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import AssessmentLearningOutcomeRepository from '../infrastructure/database/repositories/AssessmentLearningOutcomeRepository.js';
import LearningOutcomeRepository from '../infrastructure/database/repositories/LearningOutcomeRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../core/errors/AppError.js';

export class AssessmentQuestionService {
  constructor() {
    this.questions = new AssessmentQuestionRepository();
    this.assessments = new AssessmentRepository();
    this.mappings = new AssessmentLearningOutcomeRepository();
    this.outcomes = new LearningOutcomeRepository();
    this.classes = new ClassRepository();
  }

  assertId(id, label = 'ID') { if (!mongoose.isValidObjectId(id)) throw new BadRequestError(`${label} is invalid`); }

  async create(user, data) {
    const context = await this.context(user, data.assessment, data.learningOutcome);
    if (await this.questions.findExistingQuestion(data.assessment, data.questionNumber)) throw new ConflictError('An active authored question already exists for this assessment and question number');
    await this.assertAllocation(context.assessment, context.mapping, data.maximumMarks);
    return this.questions.create(data);
  }

  async get(id, user) {
    this.assertId(id, 'Assessment question ID');
    const question = await this.questions.findById(id, ['assessment', 'learningOutcome']);
    if (!question) throw new NotFoundError('Assessment question not found');
    await this.assertAccess(user, question.assessment);
    return question;
  }

  async list(assessmentId, user) {
    this.assertId(assessmentId, 'Assessment ID');
    const assessment = await this.assessments.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    await this.assertAccess(user, assessment);
    return this.questions.findByAssessmentId(assessmentId, { populate: ['learningOutcome'] });
  }

  async update(id, user, data) {
    const question = await this.get(id, user);
    const assessment = await this.assessments.findById(question.assessment);
    if (assessment.status === 'Closed') throw new BadRequestError('Cannot modify questions for a closed assessment');
    const learningOutcome = data.learningOutcome || question.learningOutcome;
    const context = await this.context(user, assessment._id, learningOutcome);
    const maximumMarks = data.maximumMarks ?? question.maximumMarks;
    await this.assertAllocation(assessment, context.mapping, maximumMarks, id);
    if (data.questionNumber && data.questionNumber !== question.questionNumber) {
      const existing = await this.questions.findExistingQuestion(question.assessment, data.questionNumber);
      if (existing) throw new ConflictError('An active authored question already exists for this assessment and question number');
    }
    return this.questions.update(id, data);
  }

  async delete(id, user) { await this.get(id, user); return this.questions.softDelete(id); }

  async context(user, assessmentId, learningOutcomeId) {
    this.assertId(assessmentId, 'Assessment ID'); this.assertId(learningOutcomeId, 'Learning outcome ID');
    const assessment = await this.assessments.findById(assessmentId);
    const outcome = await this.outcomes.findById(learningOutcomeId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    if (!outcome || !outcome.isActive) throw new NotFoundError('Learning outcome not found');
    if (assessment.subject !== outcome.subject) throw new BadRequestError('Assessment subject must match learning outcome subject');
    await this.assertAccess(user, assessment);
    const mapping = await this.mappings.findMapping(assessment._id, outcome._id);
    if (!mapping) throw new BadRequestError('Assessment question learning outcome must have an active assessment allocation');
    return { assessment, outcome, mapping };
  }

  async assertAllocation(assessment, mapping, proposedMarks, excludedId = null) {
    if (!(proposedMarks > 0)) throw new BadRequestError('Maximum marks must be greater than zero');
    const all = await this.questions.findByAssessmentId(assessment._id, { limit: 10000 });
    const remaining = all.filter((question) => !excludedId || question._id.toString() !== excludedId.toString());
    const total = remaining.reduce((sum, question) => sum + question.maximumMarks, 0) + proposedMarks;
    if (total > assessment.totalMarks) throw new BadRequestError('Question maximum marks cannot exceed assessment total marks');
    const outcomeTotal = remaining.filter((question) => question.learningOutcome.toString() === mapping.learningOutcome.toString())
      .reduce((sum, question) => sum + question.maximumMarks, 0) + proposedMarks;
    if (outcomeTotal > mapping.maximumMarks) throw new BadRequestError('Question maximum marks cannot exceed the assessment learning outcome allocation');
  }

  async assertAccess(user, assessment) {
    const classObj = await this.classes.findById(assessment.class);
    if (!classObj) throw new NotFoundError('Class not found');
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) throw new ForbiddenError('You do not have permission to manage questions for this assessment');
  }
}

export default new AssessmentQuestionService();
