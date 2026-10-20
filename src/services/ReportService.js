import ReportRepository from '../infrastructure/database/repositories/ReportRepository.js';
import GradeRepository from '../infrastructure/database/repositories/GradeRepository.js';
import StudentRepository from '../infrastructure/database/repositories/StudentRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import { NotFoundError, ForbiddenError } from '../core/errors/AppError.js';
import studentLearningOutcomeResultService, {
  ANALYTICS_RESULT_STATUSES,
  MASTERY_THRESHOLD,
} from './StudentLearningOutcomeResultService.js';

export const FINAL_GRADE_STATUSES = ['Reviewed', 'Published'];
const PASS_PERCENTAGE = 50;

export class ReportService {
  constructor() {
    this.reportRepository = new ReportRepository();
    this.gradeRepository = new GradeRepository();
    this.studentRepository = new StudentRepository();
    this.classRepository = new ClassRepository();
    this.assessmentRepository = new AssessmentRepository();
  }

  async generateClassPerformance(user, { class: classId, startDate, endDate }) {
    const classObj = await this.getAuthorizedClass(user, classId);
    const assessments = await this.getClassAssessments(classId, startDate, endDate);
    const students = await this.studentRepository.find({ class: classId, isActive: true }, { limit: 10000 });
    const grades = await this.getFinalGrades(assessments.map((assessment) => assessment._id), students.map((student) => student._id));
    const outcomeMastery = await studentLearningOutcomeResultService.getClassMastery(
      classObj._id,
      user,
      assessments.map((assessment) => assessment._id)
    );
    const data = {
      scope: { class: classId, ...(startDate && { startDate }), ...(endDate && { endDate }) },
      statistics: {
        numberOfStudents: students.length,
        numberOfAssessments: assessments.length,
        numberOfGrades: grades.length,
        ...this.calculateStatistics(grades),
      },
      calculationRule: { finalizedGradeStatuses: FINAL_GRADE_STATUSES, passPercentage: PASS_PERCENTAGE },
      outcomeAnalytics: this.buildClassOutcomeAnalytics(outcomeMastery.mastery),
    };
    return await this.createSnapshot(user, classObj, 'Class Performance', `Class Performance - ${classObj.name}`, data);
  }

  async generateStudentProgress(user, { student: studentId, startDate, endDate }) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) throw new NotFoundError('Student not found');
    const classObj = await this.getAuthorizedClass(user, student.class);
    const assessments = await this.getClassAssessments(student.class, startDate, endDate);
    const grades = await this.getFinalGrades(assessments.map((assessment) => assessment._id), [student._id]);
    const outcomeMastery = await studentLearningOutcomeResultService.getStudentMastery(student._id, user);
    const learningGaps = await studentLearningOutcomeResultService.getLearningGaps(student._id, user);
    const outcomeHistory = await studentLearningOutcomeResultService.getStudentOutcomeHistory(
      student._id,
      user,
      assessments.map((assessment) => assessment._id)
    );
    const assessmentMap = new Map(assessments.map((assessment) => [assessment._id.toString(), assessment]));
    const history = grades
      .map((grade) => {
        const assessment = assessmentMap.get(grade.assessment.toString());
        return {
          assessment: grade.assessment,
          title: assessment.title,
          subject: assessment.subject,
          type: assessment.type,
          date: assessment.date,
          marksObtained: grade.marksObtained,
          totalMarks: grade.totalMarks,
          percentage: grade.percentage,
          gradeStatus: grade.status,
        };
      })
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    const trend = history.length >= 2
      ? Number((history.at(-1).percentage - history[0].percentage).toFixed(2))
      : null;
    const data = {
      scope: { student: studentId, class: student.class, ...(startDate && { startDate }), ...(endDate && { endDate }) },
      student: { id: student._id, firstName: student.firstName, lastName: student.lastName, rollNumber: student.rollNumber },
      assessmentHistory: history,
      statistics: { numberOfGrades: grades.length, ...this.calculateStatistics(grades), trend },
      calculationRule: { finalizedGradeStatuses: FINAL_GRADE_STATUSES, passPercentage: PASS_PERCENTAGE },
      outcomeAnalytics: {
        masteryThreshold: MASTERY_THRESHOLD,
        includedResultStatuses: ANALYTICS_RESULT_STATUSES,
        mastery: outcomeMastery.mastery.map((item) => this.withLearningGap(item)),
        learningGaps: learningGaps.learningGaps,
        assessmentOutcomeHistory: outcomeHistory,
      },
    };
    return await this.createSnapshot(user, classObj, 'Student Progress', `Student Progress - ${student.firstName} ${student.lastName}`, data);
  }

  async generateAssessmentSummary(user, { assessment: assessmentId }) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    const classObj = await this.getAuthorizedClass(user, assessment.class);
    const students = await this.studentRepository.find({ class: assessment.class, isActive: true }, { limit: 10000 });
    const grades = await this.getFinalGrades([assessment._id], students.map((student) => student._id));
    const outcomePerformance = await studentLearningOutcomeResultService.getAssessmentOutcomePerformance(assessment._id, user);
    const data = {
      scope: { assessment: assessmentId, class: assessment.class },
      assessment: {
        id: assessment._id,
        title: assessment.title,
        subject: assessment.subject,
        type: assessment.type,
        date: assessment.date,
        totalMarks: assessment.totalMarks,
        status: assessment.status,
      },
      statistics: {
        numberOfStudents: new Set(grades.map((grade) => grade.student.toString())).size,
        enrolledStudents: students.length,
        numberOfGrades: grades.length,
        ...this.calculateStatistics(grades),
      },
      calculationRule: { finalizedGradeStatuses: FINAL_GRADE_STATUSES, passPercentage: PASS_PERCENTAGE },
      outcomeAnalytics: {
        masteryThreshold: MASTERY_THRESHOLD,
        includedResultStatuses: ANALYTICS_RESULT_STATUSES,
        outcomes: outcomePerformance.outcomes.map((item) => this.withLearningGap(item)),
      },
    };
    return await this.createSnapshot(user, classObj, 'Assessment Summary', `Assessment Summary - ${assessment.title}`, data);
  }

  async getReports(user, query) {
    const { page = 1, limit = 10, sortBy = 'generatedAt:desc', classId, type } = query;
    const filter = {};
    if (type) filter.type = type;
    if (user.role === 'admin') {
      if (classId) filter.class = classId;
    } else {
      const classes = await this.classRepository.find({ teacher: user.id });
      const classIds = classes.map((classObj) => classObj._id);
      if (classId && !classIds.some((id) => id.toString() === classId)) {
        throw new ForbiddenError('You do not have permission to view reports for this class');
      }
      filter.class = classId || { $in: classIds };
    }
    return await this.reportRepository.searchReports(filter, { page, limit, sortBy, populate: ['teacher', 'class'] });
  }

  async getReport(id, user) {
    const report = await this.reportRepository.findById(id, ['teacher', 'class']);
    if (!report) throw new NotFoundError('Report not found');
    await this.getAuthorizedClass(user, report.class);
    return report;
  }

  async createSnapshot(user, classObj, type, title, data) {
    return await this.reportRepository.create({ title, teacher: user.id, class: classObj._id, type, data });
  }

  async getAuthorizedClass(user, classId) {
    const classObj = await this.classRepository.findById(classId);
    if (!classObj) throw new NotFoundError('Class not found');
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to generate reports for this class');
    }
    return classObj;
  }

  async getClassAssessments(classId, startDate, endDate) {
    const filter = { class: classId };
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = startDate;
      if (endDate) filter.date.$lte = endDate;
    }
    return await this.assessmentRepository.find(filter, { limit: 10000 });
  }

  async getFinalGrades(assessmentIds, studentIds) {
    if (!assessmentIds.length || !studentIds.length) return [];
    return await this.gradeRepository.find({
      assessment: { $in: assessmentIds },
      student: { $in: studentIds },
      status: { $in: FINAL_GRADE_STATUSES },
    }, { limit: 10000 });
  }

  calculateStatistics(grades) {
    if (!grades.length) {
      return { averagePercentage: 0, highestPercentage: 0, lowestPercentage: 0, passCount: 0, failCount: 0, passRate: 0 };
    }
    const percentages = grades.map((grade) => grade.percentage);
    const passCount = percentages.filter((percentage) => percentage >= PASS_PERCENTAGE).length;
    return {
      averagePercentage: Number((percentages.reduce((sum, percentage) => sum + percentage, 0) / percentages.length).toFixed(2)),
      highestPercentage: Math.max(...percentages),
      lowestPercentage: Math.min(...percentages),
      passCount,
      failCount: percentages.length - passCount,
      passRate: Number(((passCount / percentages.length) * 100).toFixed(2)),
    };
  }

  buildClassOutcomeAnalytics(mastery) {
    return {
      masteryThreshold: MASTERY_THRESHOLD,
      includedResultStatuses: ANALYTICS_RESULT_STATUSES,
      outcomes: mastery.map((item) => this.withLearningGap(item)),
    };
  }

  withLearningGap(item) {
    return { ...item, hasLearningGap: item.masteryPercentage < MASTERY_THRESHOLD };
  }
}

const reportService = new ReportService();
export default reportService;
