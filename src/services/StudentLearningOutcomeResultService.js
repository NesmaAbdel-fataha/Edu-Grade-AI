import mongoose from 'mongoose';
import StudentLearningOutcomeResultRepository from '../infrastructure/database/repositories/StudentLearningOutcomeResultRepository.js';
import AssessmentLearningOutcomeRepository from '../infrastructure/database/repositories/AssessmentLearningOutcomeRepository.js';
import StudentRepository from '../infrastructure/database/repositories/StudentRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import LearningOutcomeRepository from '../infrastructure/database/repositories/LearningOutcomeRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import GradeRepository from '../infrastructure/database/repositories/GradeRepository.js';
import StudentPaperRepository from '../infrastructure/database/repositories/StudentPaperRepository.js';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../core/errors/AppError.js';

export const ANALYTICS_RESULT_STATUSES = ['Graded', 'Reviewed', 'Published'];
export const MASTERY_THRESHOLD = 70;

export class StudentLearningOutcomeResultService {
  constructor() {
    this.resultRepository = new StudentLearningOutcomeResultRepository();
    this.mappingRepository = new AssessmentLearningOutcomeRepository();
    this.studentRepository = new StudentRepository();
    this.assessmentRepository = new AssessmentRepository();
    this.learningOutcomeRepository = new LearningOutcomeRepository();
    this.classRepository = new ClassRepository();
    this.gradeRepository = new GradeRepository();
    this.paperRepository = new StudentPaperRepository();
  }

  async createResult(user, data) {
    const context = await this.getResultContext(user, data);
    this.assertScoreMutationAllowed(context.assessment);
    const existing = await this.resultRepository.findExistingResult(data.student, data.assessment, data.learningOutcome);
    if (existing) throw new ConflictError('An active result already exists for this student, assessment, and learning outcome');
    if (data.marksObtained > context.mapping.maximumMarks) throw new BadRequestError('Marks obtained cannot exceed the mapped maximum marks');
    if (data.status && !['Draft', 'Graded'].includes(data.status)) throw new BadRequestError('New outcome results can only be Draft or Graded while an assessment is Correcting');
    return await this.resultRepository.create({
      student: data.student,
      assessment: data.assessment,
      learningOutcome: data.learningOutcome,
      assessmentLearningOutcome: data.assessmentLearningOutcome,
      marksObtained: data.marksObtained,
      totalMarks: context.mapping.maximumMarks,
      percentage: this.calculatePercentage(data.marksObtained, context.mapping.maximumMarks),
      status: data.status || 'Graded',
    });
  }

  async createPublishedPaperResult(user, data) {
    const context = await this.getResultContext(user, data);
    if (context.assessment.status !== 'Published') {
      throw new BadRequestError('Published-paper outcome results require a Published assessment');
    }
    const paper = await this.paperRepository.findById(data.studentPaper);
    if (!paper || paper.student.toString() !== context.student._id.toString() ||
      paper.assessment.toString() !== context.assessment._id.toString()) {
      throw new BadRequestError('Student paper must belong to the same student and assessment');
    }
    const grade = await this.gradeRepository.findExistingGrade(context.student._id, context.assessment._id);
    if (!grade || grade.status !== 'Published' ||
      grade.studentPaper?.toString() !== paper._id.toString()) {
      throw new BadRequestError('A matching published grade is required before recording this outcome result');
    }
    const existing = await this.resultRepository.findExistingResult(
      data.student,
      data.assessment,
      data.learningOutcome
    );
    if (existing) throw new ConflictError('An active result already exists for this student, assessment, and learning outcome');
    if (data.marksObtained > context.mapping.maximumMarks) {
      throw new BadRequestError('Marks obtained cannot exceed the mapped maximum marks');
    }
    return this.resultRepository.create({
      student: data.student,
      assessment: data.assessment,
      learningOutcome: data.learningOutcome,
      assessmentLearningOutcome: data.assessmentLearningOutcome,
      marksObtained: data.marksObtained,
      totalMarks: context.mapping.maximumMarks,
      percentage: this.calculatePercentage(data.marksObtained, context.mapping.maximumMarks),
      status: 'Published',
    });
  }

  async getResultById(id, user) {
    this.assertId(id, 'Student learning outcome result ID');
    const result = await this.resultRepository.findById(id, ['student', 'assessment', 'learningOutcome', 'assessmentLearningOutcome']);
    if (!result) throw new NotFoundError('Student learning outcome result not found');
    await this.assertAssessmentAccess(user, result.assessment);
    return result;
  }

  async listResults(user, query = {}) {
    const { studentId, assessmentId, learningOutcomeId, status, page = 1, limit = 10, sortBy = 'createdAt:desc' } = query;
    const filter = {};
    if (studentId) {
      const student = await this.getStudent(studentId);
      await this.getAuthorizedClass(user, student.class);
      filter.student = studentId;
    }
    if (learningOutcomeId) { this.assertId(learningOutcomeId, 'Learning outcome ID'); filter.learningOutcome = learningOutcomeId; }
    if (status) filter.status = status;
    if (assessmentId) {
      const assessment = await this.getAssessment(assessmentId);
      await this.assertAssessmentAccess(user, assessment);
      filter.assessment = assessmentId;
    } else if (user.role !== 'admin') {
      const classes = await this.classRepository.find({ teacher: user.id }, { limit: 10000 });
      const assessments = await this.assessmentRepository.find({ class: { $in: classes.map((classObj) => classObj._id) } }, { limit: 10000 });
      filter.assessment = { $in: assessments.map((assessment) => assessment._id) };
    }
    return await this.resultRepository.findAndPaginate(filter, { page, limit, sortBy, populate: ['student', 'assessment', 'learningOutcome', 'assessmentLearningOutcome'] });
  }

  async updateResult(id, user, data) {
    const result = await this.resultRepository.findById(id);
    if (!result) throw new NotFoundError('Student learning outcome result not found');
    const context = await this.getResultContext(user, result);
    if (data.marksObtained !== undefined) {
      this.assertScoreMutationAllowed(context.assessment);
      if (data.marksObtained > context.mapping.maximumMarks) throw new BadRequestError('Marks obtained cannot exceed the mapped maximum marks');
    }
    if (data.status && data.status !== result.status) this.validateStatusTransition(result.status, data.status, context.assessment.status);
    const marksObtained = data.marksObtained ?? result.marksObtained;
    return await this.resultRepository.update(id, {
      ...(data.marksObtained !== undefined && { marksObtained }),
      totalMarks: context.mapping.maximumMarks,
      percentage: this.calculatePercentage(marksObtained, context.mapping.maximumMarks),
      ...(data.status && { status: data.status }),
    });
  }

  async deleteResult(id, user) {
    const result = await this.resultRepository.findById(id);
    if (!result) throw new NotFoundError('Student learning outcome result not found');
    const assessment = await this.getAssessment(result.assessment);
    await this.assertAssessmentAccess(user, assessment);
    this.assertScoreMutationAllowed(assessment);
    await this.resultRepository.softDelete(id);
  }

  async getStudentMastery(studentId, user) {
    const student = await this.getStudent(studentId);
    const classObj = await this.getAuthorizedClass(user, student.class);
    const results = await this.getValidResults({ student: student._id }, classObj._id);
    return {
      student: { id: student._id, firstName: student.firstName, lastName: student.lastName, rollNumber: student.rollNumber },
      class: classObj._id,
      mastery: this.aggregateByOutcome(results),
    };
  }

  async getLearningGaps(studentId, user, threshold = MASTERY_THRESHOLD) {
    const mastery = await this.getStudentMastery(studentId, user);
    return {
      student: mastery.student,
      masteryThreshold: threshold,
      learningGaps: mastery.mastery.map((item) => ({
        learningOutcome: item.learningOutcome,
        percentage: item.masteryPercentage,
        masteryThreshold: threshold,
        hasLearningGap: item.masteryPercentage < threshold,
      })),
    };
  }

  // Reporting consumes this read-only, soft-delete-aware history to preserve the
  // same eligibility rules as the mastery endpoints.
  async getStudentOutcomeHistory(studentId, user, assessmentIds = null) {
    const student = await this.getStudent(studentId);
    const classObj = await this.getAuthorizedClass(user, student.class);
    const filter = { student: student._id };
    if (assessmentIds?.length) filter.assessment = { $in: assessmentIds };
    const results = await this.getValidResults(filter, classObj._id);
    const assessments = await this.assessmentRepository.find(
      { _id: { $in: [...new Set(results.map((result) => result.assessment.toString()))] } },
      { limit: 10000 }
    );
    const assessmentById = new Map(assessments.map((assessment) => [assessment._id.toString(), assessment]));
    return results.map((result) => {
      const assessment = assessmentById.get(result.assessment.toString());
      return {
        assessment: result.assessment,
        assessmentTitle: assessment?.title,
        assessmentDate: assessment?.date,
        learningOutcome: { id: result.outcome._id, code: result.outcome.code, title: result.outcome.title, subject: result.outcome.subject },
        marksObtained: result.marksObtained,
        totalMarks: result.totalMarks,
        percentage: result.percentage,
        status: result.status,
      };
    }).sort((a, b) => new Date(a.assessmentDate) - new Date(b.assessmentDate));
  }

  async getClassMastery(classId, user, assessmentIds = null) {
    const classObj = await this.getAuthorizedClass(user, classId);
    const assessmentFilter = { class: classObj._id, ...(assessmentIds?.length && { _id: { $in: assessmentIds } }) };
    const assessments = await this.assessmentRepository.find(assessmentFilter, { limit: 10000 });
    const results = await this.getValidResults(
      assessmentIds?.length ? { assessment: { $in: assessments.map((assessment) => assessment._id) } } : {},
      classObj._id
    );
    const mappings = await this.mappingRepository.find({ assessment: { $in: assessments.map((assessment) => assessment._id) } }, { limit: 10000 });
    const outcomes = await this.learningOutcomeRepository.find({ _id: { $in: mappings.map((mapping) => mapping.learningOutcome) }, isActive: true }, { limit: 10000 });
    const mastery = this.aggregateByOutcome(results, true);
    const representedOutcomeIds = new Set(mastery.map((item) => item.learningOutcome.id.toString()));
    for (const outcome of outcomes) {
      if (!representedOutcomeIds.has(outcome._id.toString())) {
        mastery.push({
          learningOutcome: { id: outcome._id, code: outcome.code, title: outcome.title, subject: outcome.subject },
          numberOfStudentsWithResults: 0,
          totalMarksObtained: 0,
          totalPossibleMarks: 0,
          masteryPercentage: 0,
          highestPercentage: 0,
          lowestPercentage: 0,
          averagePercentage: 0,
        });
      }
    }
    return { class: classObj._id, mastery };
  }

  async getAssessmentOutcomePerformance(assessmentId, user, learningOutcomeId = null) {
    const assessment = await this.getAssessment(assessmentId);
    await this.assertAssessmentAccess(user, assessment);
    if (learningOutcomeId) this.assertId(learningOutcomeId, 'Learning outcome ID');
    const results = await this.getValidResults({ assessment: assessment._id, ...(learningOutcomeId && { learningOutcome: learningOutcomeId }) }, assessment.class);
    const mappings = await this.mappingRepository.findByAssessmentId(assessmentId, { populate: ['learningOutcome'] });
    const relevantMappings = mappings.filter((mapping) => mapping.learningOutcome?.isActive && (!learningOutcomeId || mapping.learningOutcome._id.toString() === learningOutcomeId));
    return {
      assessment: { id: assessment._id, title: assessment.title, subject: assessment.subject, totalMarks: assessment.totalMarks },
      outcomes: relevantMappings.map((mapping) => this.calculateOutcomePerformance(mapping, results.filter((result) => result.assessmentLearningOutcome.toString() === mapping._id.toString()))),
    };
  }

  async getResultContext(user, data) {
    const student = await this.getStudent(data.student);
    const assessment = await this.getAssessment(data.assessment);
    const outcome = await this.getOutcome(data.learningOutcome);
    this.assertId(data.assessmentLearningOutcome, 'Assessment learning outcome ID');
    const mapping = await this.mappingRepository.findById(data.assessmentLearningOutcome);
    if (!mapping) throw new NotFoundError('Assessment learning outcome mapping not found');
    if (mapping.assessment.toString() !== assessment._id.toString()) throw new BadRequestError('Result assessment must match the assessment learning outcome mapping');
    if (mapping.learningOutcome.toString() !== outcome._id.toString()) throw new BadRequestError('Result learning outcome must match the assessment learning outcome mapping');
    if (student.class.toString() !== assessment.class.toString()) throw new BadRequestError('Student does not belong to the assessment class');
    if (assessment.subject !== outcome.subject) throw new BadRequestError('Assessment subject must match learning outcome subject');
    await this.assertAssessmentAccess(user, assessment);
    return { student, assessment, outcome, mapping };
  }

  async getValidResults(filter, classId) {
    const students = await this.studentRepository.find({ class: classId, isActive: true }, { limit: 10000 });
    const assessments = await this.assessmentRepository.find({ class: classId }, { limit: 10000 });
    const mappings = await this.mappingRepository.find({ assessment: { $in: assessments.map((assessment) => assessment._id) } }, { limit: 10000 });
    const outcomes = await this.learningOutcomeRepository.find({ isActive: true }, { limit: 10000 });
    const studentIds = new Set(students.map((student) => student._id.toString()));
    const assessmentIds = new Set(assessments.map((assessment) => assessment._id.toString()));
    const outcomeById = new Map(outcomes.map((outcome) => [outcome._id.toString(), outcome]));
    const mappingById = new Map(mappings.map((mapping) => [mapping._id.toString(), mapping]));
    const results = await this.resultRepository.find({ ...filter, status: { $in: ANALYTICS_RESULT_STATUSES } }, { limit: 10000 });
    return results.filter((result) => {
      const mapping = mappingById.get(result.assessmentLearningOutcome.toString());
      return studentIds.has(result.student.toString()) && assessmentIds.has(result.assessment.toString()) &&
        outcomeById.has(result.learningOutcome.toString()) && mapping &&
        mapping.assessment.toString() === result.assessment.toString() &&
        mapping.learningOutcome.toString() === result.learningOutcome.toString();
    }).map((result) => ({ ...result.toObject(), outcome: outcomeById.get(result.learningOutcome.toString()) }));
  }

  aggregateByOutcome(results, includeDistribution = false) {
    const groups = new Map();
    for (const result of results) {
      const key = result.learningOutcome.toString();
      const group = groups.get(key) || { outcome: result.outcome, results: [] };
      group.results.push(result);
      groups.set(key, group);
    }
    return [...groups.values()].map(({ outcome, results }) => {
      const totalMarksObtained = results.reduce((sum, result) => sum + result.marksObtained, 0);
      const totalPossibleMarks = results.reduce((sum, result) => sum + result.totalMarks, 0);
      const percentages = results.map((result) => result.percentage);
      const item = {
        learningOutcome: { id: outcome._id, code: outcome.code, title: outcome.title, subject: outcome.subject },
        numberOfStudentsWithResults: new Set(results.map((result) => result.student.toString())).size,
        totalMarksObtained,
        totalPossibleMarks,
        masteryPercentage: this.calculatePercentage(totalMarksObtained, totalPossibleMarks),
      };
      if (includeDistribution) Object.assign(item, {
        highestPercentage: Math.max(...percentages),
        lowestPercentage: Math.min(...percentages),
        averagePercentage: Number((percentages.reduce((sum, value) => sum + value, 0) / percentages.length).toFixed(2)),
      });
      return item;
    });
  }

  calculateOutcomePerformance(mapping, results) {
    const percentages = results.map((result) => result.percentage);
    const totalMarksObtained = results.reduce((sum, result) => sum + result.marksObtained, 0);
    const totalPossibleMarks = results.reduce((sum, result) => sum + result.totalMarks, 0);
    return {
      learningOutcome: { id: mapping.learningOutcome._id, code: mapping.learningOutcome.code, title: mapping.learningOutcome.title, subject: mapping.learningOutcome.subject },
      maximumMarks: mapping.maximumMarks,
      numberOfStudentsAssessed: new Set(results.map((result) => result.student.toString())).size,
      averagePercentage: percentages.length ? Number((percentages.reduce((sum, value) => sum + value, 0) / percentages.length).toFixed(2)) : 0,
      highestPercentage: percentages.length ? Math.max(...percentages) : 0,
      lowestPercentage: percentages.length ? Math.min(...percentages) : 0,
      totalMarksObtained,
      totalPossibleMarks,
      masteryPercentage: this.calculatePercentage(totalMarksObtained, totalPossibleMarks),
    };
  }

  calculatePercentage(marksObtained, totalMarks) {
    return totalMarks ? Number(((marksObtained / totalMarks) * 100).toFixed(2)) : 0;
  }

  async getStudent(id) { this.assertId(id, 'Student ID'); const student = await this.studentRepository.findById(id); if (!student) throw new NotFoundError('Student not found'); return student; }
  async getAssessment(id) { this.assertId(id, 'Assessment ID'); const assessment = await this.assessmentRepository.findById(id); if (!assessment) throw new NotFoundError('Assessment not found'); return assessment; }
  async getOutcome(id) { this.assertId(id, 'Learning outcome ID'); const outcome = await this.learningOutcomeRepository.findById(id); if (!outcome || !outcome.isActive) throw new NotFoundError('Learning outcome not found'); return outcome; }
  async getAuthorizedClass(user, classId) { this.assertId(classId, 'Class ID'); const classObj = await this.classRepository.findById(classId); if (!classObj) throw new NotFoundError('Class not found'); if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) throw new ForbiddenError('You do not have permission to access this class'); return classObj; }
  async assertAssessmentAccess(user, assessment) { await this.getAuthorizedClass(user, assessment.class); }
  assertScoreMutationAllowed(assessment) { if (assessment.totalMarks <= 0) throw new BadRequestError('Cannot enter outcome results for an assessment with zero total marks'); if (assessment.status !== 'Correcting') throw new BadRequestError('Outcome results can only be entered, edited, or deleted while an assessment is Correcting'); }
  validateStatusTransition(current, next, assessmentStatus) { const allowed = { Draft: ['Graded'], Graded: ['Reviewed'], Reviewed: ['Published'], Published: [] }; if (!allowed[current]?.includes(next)) throw new BadRequestError(`Invalid outcome result status transition from ${current} to ${next}`); const required = { Graded: 'Correcting', Reviewed: 'Reviewed', Published: 'Published' }; if (assessmentStatus !== required[next]) throw new BadRequestError(`An outcome result can only be marked ${next} when its assessment is ${required[next]}`); }
  assertId(id, label) { if (!mongoose.isValidObjectId(id)) throw new BadRequestError(`${label} is invalid`); }
}

const studentLearningOutcomeResultService = new StudentLearningOutcomeResultService();
export default studentLearningOutcomeResultService;
