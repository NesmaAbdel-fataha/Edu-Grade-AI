import GradeRepository from '../infrastructure/database/repositories/GradeRepository.js';
import StudentRepository from '../infrastructure/database/repositories/StudentRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import StudentPaperRepository from '../infrastructure/database/repositories/StudentPaperRepository.js';
import StudentLearningOutcomeResultRepository from '../infrastructure/database/repositories/StudentLearningOutcomeResultRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import { AppError, NotFoundError, ForbiddenError, BadRequestError, ConflictError } from '../core/errors/AppError.js';

export class GradeService {
  constructor() {
    this.gradeRepository = new GradeRepository();
    this.studentRepository = new StudentRepository();
    this.assessmentRepository = new AssessmentRepository();
    this.studentPaperRepository = new StudentPaperRepository();
    this.classRepository = new ClassRepository();
    this.outcomeResults = new StudentLearningOutcomeResultRepository();
  }

  async createGrade(user, data) {
    const { student, assessment, studentPaper, marksObtained, feedback, status } = data;
    const context = await this.getAuthorizedContext(user, student, assessment);
    this.assertAssessmentAllowsGradeEntry(context.assessment);
    const existing = await this.gradeRepository.findExistingGrade(student, assessment);
    if (existing) throw new ConflictError('An active grade already exists for this student and assessment');
    await this.assertPaperMatches(studentPaper, student, assessment);
    if (status && status !== 'Draft' && status !== 'Graded') {
      throw new BadRequestError('New grades can only be Draft or Graded while an assessment is Correcting');
    }
    return await this.gradeRepository.createGrade(this.buildGradeData(user, context.assessment, {
      student, assessment, studentPaper, marksObtained, feedback, status: status || 'Graded',
    }));
  }

  async createPublishedPaperGrade(user, data) {
    const { student, assessment, studentPaper, marksObtained, feedback } = data;
    const context = await this.getAuthorizedContext(user, student, assessment);
    if (context.assessment.status !== 'Published') {
      throw new BadRequestError('Published-paper grades require a Published assessment');
    }
    if (!studentPaper) throw new BadRequestError('A student paper is required for a Published grade');
    await this.assertPaperMatches(studentPaper, student, assessment);
    if (await this.gradeRepository.findExistingGrade(student, assessment)) {
      throw new ConflictError('An active grade already exists for this student and assessment');
    }
    return this.gradeRepository.createGrade(this.buildGradeData(user, context.assessment, {
      student, assessment, studentPaper, marksObtained, feedback, status: 'Published',
    }));
  }

  async getGrade(id, user) {
    const grade = await this.gradeRepository.findById(id, ['student', 'assessment', 'studentPaper', 'gradedBy', 'reviewedBy']);
    if (!grade) throw new NotFoundError('Grade not found');
    await this.assertAssessmentAccess(user, grade.assessment);
    return grade;
  }

  async updateGrade(id, user, data) {
    const grade = await this.gradeRepository.findById(id);
    if (!grade) throw new NotFoundError('Grade not found');
    const context = await this.getAuthorizedContext(user, grade.student, grade.assessment);
    const previousStatus = grade.status;
    const previousReviewMetadata = {
      reviewedBy: grade.reviewedBy || null,
      reviewedAt: grade.reviewedAt || null,
      publishedBy: grade.publishedBy || null,
      publishedAt: grade.publishedAt || null,
    };
    const nextStatus = data.status || grade.status;
    const changesScore = data.marksObtained !== undefined || data.feedback !== undefined || data.studentPaper !== undefined;
    if (changesScore) this.assertAssessmentAllowsGradeEntry(context.assessment);
    if (data.status === grade.status) throw new BadRequestError(`Grade is already ${grade.status}`);
    if (data.status) this.validateStatusTransition(grade.status, data.status, context.assessment.status);
    if (data.studentPaper !== undefined) await this.assertPaperMatches(data.studentPaper, grade.student, grade.assessment);
    const updated = this.buildGradeData(user, context.assessment, {
      ...grade.toObject(), ...data,
      totalMarks: context.assessment.totalMarks,
      status: nextStatus,
    }, grade);
    const outcomeResults = await this.outcomeResults.find({
      student: grade.student,
      assessment: grade.assessment,
    }, { limit: 10000 });
    for (const result of outcomeResults) {
      if (result.status !== grade.status) {
        throw new ConflictError('Grade and Learning Outcome result statuses are inconsistent; resolve the existing results before transitioning this grade');
      }
    }

    const changed = [];
    const updatedGrade = await this.gradeRepository.updateGrade(id, updated);
    try {
      for (const result of outcomeResults) {
        const updatedResult = await this.outcomeResults.update(result._id, { status: nextStatus });
        if (!updatedResult) throw new ConflictError('A Learning Outcome result changed during grade status transition');
        changed.push(result);
      }
      return updatedGrade;
    } catch (error) {
      const rollbackErrors = [];
      for (const result of changed.reverse()) {
        try {
          const restoredResult = await this.outcomeResults.update(result._id, { status: previousStatus });
          if (!restoredResult) throw new Error('Learning Outcome result could not be restored.');
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError);
        }
      }
      try {
        const restoredGrade = await this.gradeRepository.updateGrade(id, {
          status: previousStatus,
          ...previousReviewMetadata,
        });
        if (!restoredGrade) throw new Error('Grade could not be restored.');
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
      if (rollbackErrors.length) {
        throw new AppError(
          'Grade status update failed and automatic rollback was incomplete; reconcile grade and Learning Outcome result statuses.',
          500,
          'GRADE_ROLLBACK_FAILURE'
        );
      }
      throw error;
    }
  }

  async deleteGrade(id, user) {
    const grade = await this.gradeRepository.findById(id);
    if (!grade) throw new NotFoundError('Grade not found');
    const assessment = await this.assessmentRepository.findById(grade.assessment);
    await this.assertAssessmentAccess(user, assessment);
    if (assessment.status === 'Closed') throw new BadRequestError('Cannot delete a grade for a closed assessment');
    await this.gradeRepository.softDelete(id);
  }

  async searchGrades(user, query) {
    const { page = 1, limit = 10, sortBy = 'createdAt:desc', q = '', studentId, assessmentId, studentPaper, status } = query;
    const filter = {};
    if (studentId) filter.student = studentId;
    if (assessmentId) filter.assessment = assessmentId;
    if (studentPaper) filter.studentPaper = studentPaper;
    if (status) filter.status = status;
    if (user.role !== 'admin') {
      const classes = await this.classRepository.find({ teacher: user.id });
      const assessments = await this.assessmentRepository.find({ class: { $in: classes.map((item) => item._id) } });
      const allowedIds = assessments.map((item) => item._id);
      if (assessmentId && !allowedIds.some((item) => item.toString() === assessmentId)) {
        throw new ForbiddenError('You do not have permission to view grades for this assessment');
      }
      filter.assessment = assessmentId || { $in: allowedIds };
    }
    return await this.gradeRepository.searchGrades(q, filter, { page, limit, sortBy, populate: ['student', 'assessment', 'studentPaper'] });
  }

  async getAssessmentGrades(assessmentId, user, query = {}) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    await this.assertAssessmentAccess(user, assessment);
    return await this.gradeRepository.findByAssessment(assessmentId, { ...query, populate: ['student', 'assessment', 'studentPaper'] });
  }

  async getStudentGrades(studentId, user, query = {}) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) throw new NotFoundError('Student not found');
    if (user.role !== 'admin') {
      const classObj = await this.classRepository.findById(student.class);
      if (!classObj || classObj.teacher.toString() !== user.id) throw new ForbiddenError('You do not have permission to view grades for this student');
    }
    return await this.gradeRepository.findByStudent(studentId, { ...query, populate: ['student', 'assessment', 'studentPaper'] });
  }

  async getAuthorizedContext(user, studentId, assessmentId) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) throw new NotFoundError('Student not found');
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    if (student.class.toString() !== assessment.class.toString()) throw new BadRequestError('Student does not belong to the assessment class');
    await this.assertAssessmentAccess(user, assessment);
    return { student, assessment };
  }

  async assertAssessmentAccess(user, assessment) {
    if (!assessment) throw new NotFoundError('Assessment not found');
    const classObj = await this.classRepository.findById(assessment.class);
    if (!classObj) throw new NotFoundError('Class not found');
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) throw new ForbiddenError('You do not have permission to manage grades for this assessment');
  }

  assertAssessmentAllowsGradeEntry(assessment) {
    if (assessment.totalMarks <= 0) throw new BadRequestError('Cannot grade an assessment with zero total marks');
    if (assessment.status !== 'Correcting') throw new BadRequestError('Grades can only be entered or edited while an assessment is Correcting');
  }

  async assertPaperMatches(paperId, studentId, assessmentId) {
    if (!paperId) return;
    const paper = await this.studentPaperRepository.findById(paperId);
    if (!paper) throw new NotFoundError('Student paper not found');
    if (paper.student.toString() !== studentId.toString() || paper.assessment.toString() !== assessmentId.toString()) {
      throw new BadRequestError('Student paper must belong to the same student and assessment');
    }
  }

  buildGradeData(user, assessment, data, existing = null) {
    const totalMarks = assessment.totalMarks;
    const marksObtained = data.marksObtained;
    if (marksObtained < 0 || marksObtained > totalMarks) throw new BadRequestError('Marks obtained must be between 0 and the assessment total marks');
    const result = {
      student: data.student,
      assessment: data.assessment,
      ...(data.studentPaper && { studentPaper: data.studentPaper }),
      marksObtained,
      totalMarks,
      percentage: Number(((marksObtained / totalMarks) * 100).toFixed(2)),
      ...(data.feedback !== undefined && { feedback: data.feedback }),
      status: data.status,
    };
    if (!existing || data.status === 'Graded') {
      result.gradedBy = existing?.gradedBy || user.id;
      result.gradedAt = existing?.gradedAt || new Date();
    }
    if (data.status === 'Reviewed' && existing?.status !== 'Reviewed') {
      result.reviewedBy = user.id;
      result.reviewedAt = new Date();
    }
    if (data.status === 'Published' && existing?.status !== 'Published') {
      result.publishedBy = user.id;
      result.publishedAt = new Date();
    }
    return result;
  }

  validateStatusTransition(current, next, assessmentStatus) {
    const allowed = { Draft: ['Graded'], Graded: ['Reviewed'], Reviewed: ['Published'], Published: [] };
    if (!allowed[current]?.includes(next)) throw new BadRequestError(`Invalid grade status transition from ${current} to ${next}`);
    const requiredAssessmentStatus = { Graded: 'Correcting', Reviewed: 'Reviewed', Published: 'Published' };
    if (requiredAssessmentStatus[next] && assessmentStatus !== requiredAssessmentStatus[next]) {
      throw new BadRequestError(`A grade can only be marked ${next} when its assessment is ${requiredAssessmentStatus[next]}`);
    }
  }
}

const gradeService = new GradeService();
export default gradeService;
