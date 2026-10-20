import assert from 'node:assert/strict';
import test from 'node:test';
import { GradeService } from './GradeService.js';
import { ForbiddenError } from '../core/errors/AppError.js';

const gradeId = '507f1f77bcf86cd799439011';
const studentId = '507f1f77bcf86cd799439012';
const assessmentId = '507f1f77bcf86cd799439013';
const outcomeId = '507f1f77bcf86cd799439014';
const teacherId = '507f1f77bcf86cd799439015';

function setup({
  assessmentStatus = 'Reviewed',
  resultStatus = 'Graded',
  failOutcomeWrite = false,
  outcomeCount = 1,
} = {}) {
  const grade = {
    _id: gradeId,
    student: studentId,
    assessment: assessmentId,
    status: 'Graded',
    marksObtained: 8,
    totalMarks: 10,
    percentage: 80,
    feedback: 'Teacher-approved',
    reviewedBy: null,
    reviewedAt: null,
    publishedBy: null,
    publishedAt: null,
  };
  Object.defineProperty(grade, 'toObject', { enumerable: false, value: () => ({ ...grade }) });
  const outcomes = Array.from({ length: outcomeCount }, (_, index) => ({
    _id: index ? '507f1f77bcf86cd799439099' : outcomeId,
    student: studentId,
    assessment: assessmentId,
    status: resultStatus,
  }));
  let outcomeWrites = 0;
  const service = Object.create(GradeService.prototype);
  service.gradeRepository = {
    findById: async () => grade,
    updateGrade: async (_id, data) => Object.assign(grade, data),
  };
  service.outcomeResults = {
    find: async () => outcomes,
    update: async (_id, data) => {
      outcomeWrites += 1;
      if (failOutcomeWrite && outcomeWrites === 2) throw new Error('Injected outcome status failure');
      const outcome = outcomes.find((item) => item._id === _id);
      return Object.assign(outcome, data);
    },
  };
  service.getAuthorizedContext = async () => ({
    student: { _id: studentId },
    assessment: { _id: assessmentId, totalMarks: 10, status: assessmentStatus },
  });
  return { service, grade, outcomes };
}

test('allows Graded → Reviewed → Published and synchronizes outcome statuses with reviewer metadata', async () => {
  const { service, grade, outcomes } = setup();
  const user = { id: teacherId, role: 'teacher' };
  await service.updateGrade(gradeId, user, { status: 'Reviewed' });
  assert.equal(grade.status, 'Reviewed');
  assert.equal(outcomes[0].status, 'Reviewed');
  assert.equal(grade.reviewedBy, teacherId);
  assert.ok(grade.reviewedAt instanceof Date);

  service.getAuthorizedContext = async () => ({
    student: { _id: studentId },
    assessment: { _id: assessmentId, totalMarks: 10, status: 'Published' },
  });
  await service.updateGrade(gradeId, user, { status: 'Published' });
  assert.equal(grade.status, 'Published');
  assert.equal(outcomes[0].status, 'Published');
  assert.equal(grade.publishedBy, teacherId);
  assert.ok(grade.publishedAt instanceof Date);
});

test('rejects duplicate, invalid, and unauthorized grade transitions', async () => {
  const { service } = setup();
  await assert.rejects(
    service.updateGrade(gradeId, { id: teacherId }, { status: 'Graded' }),
    /Grade is already Graded/
  );
  await assert.rejects(
    service.updateGrade(gradeId, { id: teacherId }, { status: 'Published' }),
    /Invalid grade status transition/
  );
  service.getAuthorizedContext = async () => { throw new ForbiddenError('Not authorized'); };
  await assert.rejects(
    service.updateGrade(gradeId, { id: '507f1f77bcf86cd799439099' }, { status: 'Reviewed' }),
    /Not authorized/
  );
});

test('rolls grade status back if Learning Outcome status persistence fails', async () => {
  const { service, grade, outcomes } = setup({ failOutcomeWrite: true, outcomeCount: 2 });
  await assert.rejects(
    service.updateGrade(gradeId, { id: teacherId }, { status: 'Reviewed' }),
    /Injected outcome status failure/
  );
  assert.equal(grade.status, 'Graded');
  assert.deepEqual(outcomes.map((outcome) => outcome.status), ['Graded', 'Graded']);
});

test('creates a Published grade for an existing paper in its matching assessment', async () => {
  const service = Object.create(GradeService.prototype);
  let paperId = '507f1f77bcf86cd799439016';
  let existingGrade = null;
  const createdGrades = [];
  Object.assign(service, {
    getAuthorizedContext: async () => ({
      assessment: {
        _id: assessmentId,
        totalMarks: 10,
        status: 'Published',
        publishedAt: new Date('2026-10-19T09:00:00Z'),
      },
    }),
    assertPaperMatches: async (id, student, assessment) => {
      assert.equal(id, paperId);
      assert.equal(student, studentId);
      assert.equal(assessment, assessmentId);
    },
    gradeRepository: {
      findExistingGrade: async () => existingGrade,
      createGrade: async (data) => { createdGrades.push(data); return data; },
    },
    buildGradeData: (_user, _assessment, data) => data,
  });

  const grade = await service.createPublishedPaperGrade({ id: teacherId, role: 'teacher' }, {
    student: studentId,
    assessment: assessmentId,
    studentPaper: paperId,
    marksObtained: 8,
  });

  assert.equal(grade.status, 'Published');
  assert.equal(grade.studentPaper, paperId);
  paperId = '507f1f77bcf86cd799439017';
  const newPaperGrade = await service.createPublishedPaperGrade({ id: teacherId, role: 'teacher' }, {
    student: studentId,
    assessment: assessmentId,
    studentPaper: paperId,
    marksObtained: 9,
  });
  assert.equal(newPaperGrade.status, 'Published');
  assert.equal(newPaperGrade.studentPaper, paperId);
  assert.equal(createdGrades.length, 2);

  existingGrade = { _id: 'existing-grade' };
  await assert.rejects(
    service.createPublishedPaperGrade({ id: teacherId, role: 'teacher' }, {
      student: studentId,
      assessment: assessmentId,
      studentPaper: paperId,
      marksObtained: 8,
    }),
    /An active grade already exists/
  );
  assert.throws(
    () => service.assertAssessmentAllowsGradeEntry({ status: 'Published', totalMarks: 10 }),
    /only be entered or edited while an assessment is Correcting/
  );
});
