import assert from 'node:assert/strict';
import test from 'node:test';
import { StudentLearningOutcomeResultService } from './StudentLearningOutcomeResultService.js';

const ids = {
  assessment: '64b000000000000000000161',
  student: '64b000000000000000000162',
  outcome: '64b000000000000000000163',
  mapping: '64b000000000000000000164',
  paper: '64b000000000000000000165',
};

function createOutcomeService() {
  const assessment = {
    _id: ids.assessment,
    status: 'Published',
    publishedAt: new Date('2026-10-19T09:00:00Z'),
  };
  const student = { _id: ids.student };
  const paper = {
    _id: ids.paper,
    student: ids.student,
    assessment: ids.assessment,
    correctionStatus: 'Completed',
    teacherReviewStatus: 'Reviewed',
    createdAt: new Date('2025-10-19T10:00:00Z'),
  };
  const grade = { status: 'Published', studentPaper: ids.paper };
  const resultService = Object.create(StudentLearningOutcomeResultService.prototype);
  let created;
  Object.assign(resultService, {
    getResultContext: async () => ({
      student,
      assessment,
      mapping: { maximumMarks: 10 },
    }),
    paperRepository: { findById: async () => paper },
    gradeRepository: { findExistingGrade: async () => grade },
    resultRepository: {
      findExistingResult: async () => null,
      create: async (data) => {
        created = data;
        return data;
      },
    },
    calculatePercentage: (marks, maximum) => (marks / maximum) * 100,
  });
  return { resultService, getCreated: () => created };
}

test('outcome result for an existing paper is Published and scoped to the matching published grade', async () => {
  const { resultService, getCreated } = createOutcomeService();

  const result = await resultService.createPublishedPaperResult({ role: 'admin' }, {
    student: ids.student,
    assessment: ids.assessment,
    learningOutcome: ids.outcome,
    assessmentLearningOutcome: ids.mapping,
    studentPaper: ids.paper,
    marksObtained: 8,
  });

  assert.equal(result.status, 'Published');
  assert.equal(result.totalMarks, 10);
  assert.equal(getCreated().status, 'Published');
});

test('Published outcome result refuses to duplicate an existing student outcome', async () => {
  const { resultService } = createOutcomeService();
  resultService.resultRepository.findExistingResult = async () => ({ _id: 'existing-result' });

  await assert.rejects(
    resultService.createPublishedPaperResult({ role: 'admin' }, {
      student: ids.student,
      assessment: ids.assessment,
      learningOutcome: ids.outcome,
      assessmentLearningOutcome: ids.mapping,
      studentPaper: ids.paper,
      marksObtained: 8,
    }),
    /already exists/
  );
});
