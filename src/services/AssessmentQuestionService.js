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
    // Question order is owned by the server so it stays unique and sequential:
    // a new question always goes last, whatever order the client sent.
    const questionOrder = await this.nextOrder(data.assessment);
    return this.questions.create({ ...data, questionOrder });
  }

  async nextOrder(assessmentId) {
    const questions = await this.questions.findByAssessmentId(assessmentId, { limit: 10000 });
    return questions.reduce((highest, question) => Math.max(highest, Number(question.questionOrder) || 0), -1) + 1;
  }

  /**
   * Renumber an assessment's questions to 0..n-1 in their current display order.
   * Existing duplicates and gaps are repaired on the next write; nothing is
   * renumbered unless the stored order differs from the sequential one.
   */
  async normalizeOrders(assessmentId) {
    const questions = await this.questions.findByAssessmentId(assessmentId, { limit: 10000 });
    const ordered = [...questions].sort((left, right) => {
      const byOrder = (Number(left.questionOrder) || 0) - (Number(right.questionOrder) || 0);
      if (byOrder !== 0) return byOrder;
      return new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
    });
    for (const [index, question] of ordered.entries()) {
      if (Number(question.questionOrder) !== index) {
        await this.questions.update(question._id, { questionOrder: index });
      }
    }
    return ordered.length;
  }

  async reorder(user, assessmentId, questionIds) {
    this.assertId(assessmentId, 'Assessment ID');
    const assessment = await this.assessments.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    await this.assertAccess(user, assessment);
    if (assessment.status === 'Closed') throw new BadRequestError('Cannot reorder questions for a closed assessment');
    const questions = await this.questions.findByAssessmentId(assessmentId, { limit: 10000 });
    const currentIds = questions.map((question) => question._id.toString());
    const requested = Array.isArray(questionIds) ? questionIds.map((id) => String(id)) : [];
    if (requested.length !== currentIds.length || new Set(requested).size !== requested.length) {
      throw new BadRequestError('The reorder list must contain every question of this assessment exactly once');
    }
    if (currentIds.some((id) => !requested.includes(id))) {
      throw new BadRequestError('The reorder list must contain every question of this assessment exactly once');
    }
    for (const [index, id] of requested.entries()) {
      await this.questions.update(id, { questionOrder: index });
    }
    return this.questions.findByAssessmentId(assessmentId, { populate: ['learningOutcome'] });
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
    const updated = await this.questions.update(id, data);
    // A submitted order can collide with a sibling; renumber so order stays unique.
    if (data.questionOrder !== undefined) await this.normalizeOrders(question.assessment);
    return updated;
  }

  async delete(id, user) {
    const question = await this.get(id, user);
    const deleted = await this.questions.softDelete(id);
    // Keep the remaining questions sequential after a removal.
    await this.normalizeOrders(question.assessment);
    return deleted;
  }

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
