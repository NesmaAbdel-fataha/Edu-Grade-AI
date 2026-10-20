import mongoose from 'mongoose';
import AssessmentLearningOutcomeRepository from '../infrastructure/database/repositories/AssessmentLearningOutcomeRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import LearningOutcomeRepository from '../infrastructure/database/repositories/LearningOutcomeRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../core/errors/AppError.js';

export class AssessmentLearningOutcomeService {
  constructor() {
    this.mappingRepository = new AssessmentLearningOutcomeRepository();
    this.assessmentRepository = new AssessmentRepository();
    this.learningOutcomeRepository = new LearningOutcomeRepository();
    this.classRepository = new ClassRepository();
  }

  async mapOutcomeToAssessment(user, assessmentId, data) {
    const assessment = await this.getAuthorizedAssessment(user, assessmentId);
    const outcome = await this.getOutcome(data.learningOutcome);
    this.assertSubjectCompatibility(assessment, outcome);
    if (data.maximumMarks <= 0) throw new BadRequestError('Maximum marks must be greater than zero');
    const existing = await this.mappingRepository.findMapping(assessmentId, data.learningOutcome);
    if (existing) throw new ConflictError('An active mapping already exists for this assessment and learning outcome');
    await this.validateAssessmentOutcomeAllocation(assessmentId, data.maximumMarks);
    return await this.mappingRepository.create({ assessment: assessmentId, ...data });
  }

  async getAssessmentOutcomes(user, assessmentId) {
    await this.getAuthorizedAssessment(user, assessmentId);
    const mappings = await this.mappingRepository.findByAssessmentId(assessmentId, { populate: ['learningOutcome'] });
    return { mappings, allocation: await this.validateAssessmentOutcomeAllocation(assessmentId) };
  }

  async getOutcomeAssessments(user, learningOutcomeId) {
    const outcome = await this.getOutcome(learningOutcomeId);
    const mappings = await this.mappingRepository.findByLearningOutcomeId(learningOutcomeId, { populate: ['assessment'] });
    if (user.role === 'admin') return mappings;
    const allowed = [];
    for (const mapping of mappings) {
      const assessment = mapping.assessment;
      const classObj = await this.classRepository.findById(assessment.class);
      if (classObj?.teacher.toString() === user.id) allowed.push(mapping);
    }
    if (!allowed.length) await this.assertSubjectAccess(user, outcome.subject);
    return allowed;
  }

  async updateAssessmentOutcome(id, user, data) {
    this.assertId(id, 'Assessment learning outcome ID');
    const mapping = await this.mappingRepository.findById(id);
    if (!mapping) throw new NotFoundError('Assessment learning outcome mapping not found');
    await this.getAuthorizedAssessment(user, mapping.assessment);
    if (data.maximumMarks !== undefined) {
      if (data.maximumMarks <= 0) throw new BadRequestError('Maximum marks must be greater than zero');
      await this.validateAssessmentOutcomeAllocation(mapping.assessment, data.maximumMarks, id);
    }
    return await this.mappingRepository.update(id, data);
  }

  async deleteAssessmentOutcome(id, user) {
    this.assertId(id, 'Assessment learning outcome ID');
    const mapping = await this.mappingRepository.findById(id);
    if (!mapping) throw new NotFoundError('Assessment learning outcome mapping not found');
    await this.getAuthorizedAssessment(user, mapping.assessment);
    await this.mappingRepository.softDelete(id);
  }

  async validateAssessmentOutcomeAllocation(assessmentId, proposedMaximumMarks = null, excludedMappingId = null) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    const mappings = await this.mappingRepository.findByAssessmentId(assessmentId, { limit: 10000 });
    const allocatedMarks = mappings
      .filter((mapping) => !excludedMappingId || mapping._id.toString() !== excludedMappingId.toString())
      .reduce((sum, mapping) => sum + mapping.maximumMarks, 0);
    const totalAllocatedMarks = allocatedMarks + (proposedMaximumMarks ?? 0);
    if (totalAllocatedMarks > assessment.totalMarks) {
      throw new BadRequestError('Learning outcome allocations cannot exceed the assessment total marks');
    }
    return {
      allocatedMarks: totalAllocatedMarks,
      assessmentTotalMarks: assessment.totalMarks,
      isComplete: totalAllocatedMarks === assessment.totalMarks,
      remainingMarks: assessment.totalMarks - totalAllocatedMarks,
    };
  }

  async getAuthorizedAssessment(user, assessmentId) {
    this.assertId(assessmentId, 'Assessment ID');
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    const classObj = await this.classRepository.findById(assessment.class);
    if (!classObj) throw new NotFoundError('Class not found');
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to manage learning outcomes for this assessment');
    }
    return assessment;
  }

  async getOutcome(id) {
    this.assertId(id, 'Learning outcome ID');
    const outcome = await this.learningOutcomeRepository.findById(id);
    if (!outcome || !outcome.isActive) throw new NotFoundError('Learning outcome not found');
    return outcome;
  }

  assertSubjectCompatibility(assessment, outcome) {
    if (assessment.subject !== outcome.subject) throw new BadRequestError('Assessment subject must match learning outcome subject');
  }

  async assertSubjectAccess(user, subject) {
    if (user.role === 'admin') return;
    const classes = await this.classRepository.find({ teacher: user.id, subject, isActive: true }, { limit: 1 });
    if (!classes.length) throw new ForbiddenError('You do not have permission to access this learning outcome');
  }

  assertId(id, label) {
    if (!mongoose.isValidObjectId(id)) throw new BadRequestError(`${label} is invalid`);
  }
}

const assessmentLearningOutcomeService = new AssessmentLearningOutcomeService();
export default assessmentLearningOutcomeService;
