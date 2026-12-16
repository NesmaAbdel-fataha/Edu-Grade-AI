import assert from 'node:assert/strict';
import test from 'node:test';
import { EvaluationService as EvaluationServiceClass, hasScorableStudentAnswer, hasStudentAnswer, matchAuthoredQuestionsToAnswers } from './EvaluationService.js';
import { ConflictError } from '../core/errors/AppError.js';
import gradeService from './GradeService.js';
import outcomeResultService from './StudentLearningOutcomeResultService.js';

test('matches Q1 and Q2 authored questions to structured answers numbered 1 and 2', () => {
  const questions = [
    { _id: 'authored-1', questionNumber: 'Q1' },
    { _id: 'authored-2', questionNumber: 'Q2' },
  ];
  const answers = [
    { _id: 'answer-1', questionNumber: '1' },
    { _id: 'answer-2', questionNumber: '2' },
  ];

  assert.deepEqual(
    matchAuthoredQuestionsToAnswers(questions, answers).map(({ question, answer }) => [
      question._id,
      answer._id,
    ]),
    [['authored-1', 'answer-1'], ['authored-2', 'answer-2']]
  );
});

test('rejects duplicate normalized answer or authored identifiers', () => {
  assert.throws(
    () => matchAuthoredQuestionsToAnswers(
      [{ questionNumber: 'Q1' }],
      [{ questionNumber: '1' }, { questionNumber: 'Question 1' }]
    ),
    /Multiple active structured answers/
  );
  assert.throws(
    () => matchAuthoredQuestionsToAnswers(
      [{ questionNumber: 'Q1' }, { questionNumber: '1.' }],
      [{ questionNumber: '1' }]
    ),
    /Authored assessment question numbers must be valid and unique/
  );
});

test('Published assessment evaluation accepts a new paper and preserves prior grade history', async () => {
  const paper = {
    _id: '64b000000000000000000121',
    assessment: assessmentId,
    student: '64b000000000000000000122',
    correctionStatus: 'Pending',
    teacherReviewStatus: 'Pending',
    createdAt: new Date('2026-10-19T10:00:00Z'),
  };
  const oldGrade = {
    _id: 'old-published-grade',
    student: '64b000000000000000000123',
    status: 'Published',
    marksObtained: 8,
  };
  const answer = { _id: answerId(31), questionNumber: 'Q1', answerText: 'Student response' };
  const service = Object.create(EvaluationServiceClass.prototype);
  let authorized = false;
  Object.assign(service, {
    assertId: () => {},
    papers: { findById: async () => paper },
    assessments: { findById: async () => ({
      _id: assessmentId,
      status: 'Published',
      publishedAt: new Date('2026-10-19T09:00:00Z'),
    }) },
    grades: { findExistingGrade: async () => null },
    answers: { findByStudentPaperId: async () => [answer] },
    evaluations: { findCurrentByStructuredQuestionAnswerId: async () => null },
    getAnswerContext: async () => ({
      answer,
      paper,
      assessment: { _id: assessmentId, status: 'Published', publishedAt: new Date('2026-10-19T09:00:00Z') },
    }),
    assertAssessmentAccess: async () => { authorized = true; },
    requestEvaluation: async () => ({ _id: 'new-proposal', status: 'Proposed' }),
  });

  const result = await service.evaluateAllForStudentPaper({ role: 'admin', id: 'admin' }, paper._id);

  assert.deepEqual(result.summary, { total: 1, evaluated: 1, skipped: 0, failed: 0 });
  assert.equal(authorized, true);
  assert.equal(oldGrade.status, 'Published');
  assert.equal(oldGrade.marksObtained, 8);

  service.grades.findExistingGrade = async () => oldGrade;
  await service.assertEvaluationWorkflow({
    _id: assessmentId,
    status: 'Published',
    publishedAt: new Date('2026-10-19T09:00:00Z'),
  }, paper);
  await assert.rejects(
    service.assertEvaluationWorkflow({ _id: assessmentId, status: 'Reviewed' }, paper),
    /only allowed while an assessment is Correcting or Published/
  );
});

test('Published evaluation authorization accepts an older processed paper but rejects other assessment statuses and cross-assessment papers', async () => {
  const service = Object.create(EvaluationServiceClass.prototype);
  const paper = {
    _id: '64b000000000000000000131',
    assessment: assessmentId,
    createdAt: new Date('2025-01-01T00:00:00Z'),
    correctionStatus: 'Completed',
    teacherReviewStatus: 'Reviewed',
  };
  const answer = {
    _id: '64b000000000000000000133',
    questionNumber: 'Q1',
    answerText: 'A student response',
  };

  await service.assertEvaluationWorkflow({ _id: assessmentId, status: 'Published' }, paper);
  await service.assertEvaluationWorkflow({
    _id: assessmentId,
    status: 'Published',
  }, { ...paper, createdAt: new Date('2026-10-20T10:00:00Z'), correctionStatus: 'Pending' });
  await service.assertEvaluationWorkflow({ _id: assessmentId, status: 'Correcting' }, paper);
  await assert.rejects(
    service.assertEvaluationWorkflow({ _id: assessmentId, status: 'Closed' }, paper),
    /only allowed while an assessment is Correcting or Published/
  );
  await assert.rejects(
    service.assertEvaluationWorkflow({ _id: '64b000000000000000000132', status: 'Published' }, paper),
    /Student paper must belong to the assessment/
  );

  let evaluatedAnswerId;
  Object.assign(service, {
    assertId: () => {},
    papers: { findById: async () => paper },
    assessments: { findById: async () => ({ _id: assessmentId, status: 'Published' }) },
    answers: { findByStudentPaperId: async () => [answer] },
    evaluations: { findCurrentByStructuredQuestionAnswerId: async () => null },
    getAnswerContext: async () => ({ answer, paper, assessment: { _id: assessmentId, status: 'Published' } }),
    assertAssessmentAccess: async () => {},
    requestEvaluation: async (_user, answerId) => {
      evaluatedAnswerId = answerId;
      return { _id: 'published-proposal', status: 'Proposed' };
    },
  });
  const evaluationResult = await service.evaluateAllForStudentPaper({ id: 'teacher-id' }, paper._id);
  assert.equal(evaluationResult.summary.evaluated, 1);
  assert.equal(evaluatedAnswerId, answer._id);
});

test('Published assessment evaluation still enforces assessment authorization', async () => {
  const paper = {
    _id: '64b000000000000000000124',
    assessment: assessmentId,
    student: '64b000000000000000000125',
    correctionStatus: 'Pending',
    teacherReviewStatus: 'Pending',
    createdAt: new Date('2026-10-19T10:00:00Z'),
  };
  const service = Object.create(EvaluationServiceClass.prototype);
  Object.assign(service, {
    assertId: () => {},
    papers: { findById: async () => paper },
    assessments: { findById: async () => ({
      _id: assessmentId,
      status: 'Published',
      publishedAt: new Date('2026-10-19T09:00:00Z'),
    }) },
    grades: { findExistingGrade: async () => null },
    answers: { findByStudentPaperId: async () => [] },
    assertAssessmentAccess: async () => { throw new Error('Forbidden'); },
  });

  await assert.rejects(
    service.evaluateAllForStudentPaper({ role: 'teacher', id: 'wrong-teacher' }, paper._id),
    /Forbidden/
  );
});

test('teacher can approve evaluations for a Published-assessment paper that already has a grade', async () => {
  const paper = {
    _id: '64b000000000000000000126',
    assessment: assessmentId,
    student: '64b000000000000000000127',
    correctionStatus: 'Pending',
    teacherReviewStatus: 'Pending',
    createdAt: new Date('2026-10-19T10:00:00Z'),
  };
  const assessment = {
    _id: assessmentId,
    status: 'Published',
    publishedAt: new Date('2026-10-19T09:00:00Z'),
  };
  const evaluation = { _id: 'late-proposal', status: 'Proposed' };
  const service = Object.create(EvaluationServiceClass.prototype);
  Object.assign(service, {
    getEvaluation: async () => evaluation,
    getAnswerContext: async () => ({ paper, assessment }),
    grades: { findExistingGrade: async () => null },
    evaluations: {
      update: async (_id, data) => Object.assign(evaluation, data),
    },
  });

  const approved = await service.approve({ id: 'teacher-id' }, evaluation._id);
  assert.equal(approved.status, 'Approved');
  assert.equal(approved.reviewDecision, 'Approved');

  evaluation.status = 'Proposed';
  service.grades.findExistingGrade = async () => ({
    _id: 'already-published-grade',
    status: 'Published',
    studentPaper: paper._id,
  });
  const reapproved = await service.approve({ id: 'teacher-id' }, evaluation._id);
  assert.equal(reapproved.status, 'Approved');
  assert.equal(reapproved.reviewDecision, 'Approved');
});

test('missing student answers are skipped without consulting or changing prior evaluations', async () => {
  const answer = { _id: answerId(40), questionNumber: 'Q1', answerText: '  \n ' };
  const service = createBatchService([answer]);
  let evaluationLookupCount = 0;
  service.evaluations.findCurrentByStructuredQuestionAnswerId = async () => {
    evaluationLookupCount += 1;
    return { _id: 'existing-evaluation', status: 'Failed', isCurrent: true };
  };
  service.retryEvaluation = async () => {
    throw new Error('A blank answer must not be retried');
  };

  const result = await service.evaluateAllForStudentPaper(
    { id: '64b000000000000000000003' },
    paperId
  );

  assert.deepEqual(result.summary, { total: 1, evaluated: 0, skipped: 1, failed: 0 });
  assert.equal(result.results[0].skipCode, 'MISSING_STUDENT_ANSWER');
  assert.equal(evaluationLookupCount, 0);
  assert.equal(hasStudentAnswer(answer.answerText), false);
});

test('single evaluation and retry reject unanswered papers before creating or superseding an attempt', async () => {
  const answer = { _id: answerId(41), answerText: '' };
  const service = Object.create(EvaluationServiceClass.prototype);
  let evaluationWrites = 0;
  service.getAnswerContext = async () => ({
    answer,
    paper: { _id: paperId },
    assessment: { _id: assessmentId },
  });
  service.assertEvaluationWorkflow = async () => {};
  service.evaluations = {
    findCurrentByStructuredQuestionAnswerId: async () => null,
    update: async () => { evaluationWrites += 1; },
    getHighestAttempt: async () => 0,
  };
  service.getEvaluation = async () => ({
    _id: 'failed-evaluation',
    status: 'Failed',
    structuredQuestionAnswer: answer._id,
  });

  await assert.rejects(service.requestEvaluation({}, answer._id), /Student answer is blank/);
  await assert.rejects(service.retryEvaluation({}, 'failed-evaluation'), /Student answer is blank/);
  assert.equal(evaluationWrites, 0);
});

test('provider input keeps the authored answer key separate from a missing student response', () => {
  const service = Object.create(EvaluationServiceClass.prototype);
  const input = service.buildProviderInput({
    question: {
      questionText: 'What is 2 + 2?',
      expectedAnswer: '4',
      rubric: 'Award one mark for the correct answer.',
      markingCriteria: [{ description: 'Correct answer', marks: 1 }],
      maximumMarks: 1,
    },
    answer: { answerText: '' },
    assessment: { subject: 'Mathematics' },
    outcome: { code: 'M1', title: 'Arithmetic', description: '' },
  });

  assert.equal(input.studentAnswer, '');
  assert.equal(input.expectedAnswer, '4');
  assert.equal(input.rubric, 'Award one mark for the correct answer.');
  assert.equal(hasStudentAnswer('4'), true);
});

const paperId = '64b000000000000000000001';
const assessmentId = '64b000000000000000000002';
const answerId = (id) => `64b00000000000000000000${id}`;

function createBatchService(answers, currentEvaluations = new Map()) {
  answers = answers.map((answer) => ({
    ...answer,
    answerText: answer.answerText ?? 'Student response',
  }));
  const service = Object.create(EvaluationServiceClass.prototype);
  service.papers = { findById: async () => ({ _id: paperId, assessment: assessmentId }) };
  service.assessments = { findById: async () => ({ _id: assessmentId }) };
  service.answers = { findByStudentPaperId: async () => answers };
  service.evaluations = {
    findCurrentByStructuredQuestionAnswerId: async (id) => currentEvaluations.get(String(id)) || null,
  };
  service.assertEvaluationWorkflow = () => {};
  service.assertAssessmentAccess = async () => {};
  service.getAnswerContext = async (_user, id) => {
    const answer = answers.find((item) => String(item._id) === String(id));
    if (!answer) throw new Error('Answer not found');
    if (answer.contextError) throw new Error(answer.contextError);
    return { answer };
  };
  return service;
}

test('batch evaluation preserves successful proposals, reports partial failures, and does not approve', async () => {
  const answers = [
    { _id: answerId(1), questionNumber: 'Q1' },
    { _id: answerId(2), questionNumber: 'Q2' },
    { _id: answerId(3), questionNumber: 'Q3', contextError: 'No matching authored question' },
  ];
  const service = createBatchService(answers);
  service.requestEvaluation = async (_user, id) => {
    if (String(id) === answers[1]._id) throw new Error('AI provider unavailable');
    return { status: 'Proposed', structuredQuestionAnswer: id };
  };
  let currentFindCount = 0;
  service.evaluations.findCurrentByStructuredQuestionAnswerId = async (id) => {
    if (String(id) === answers[1]._id && currentFindCount++ > 0) {
      return { status: 'Failed', failureMessage: 'AI provider unavailable' };
    }
    return null;
  };

  const result = await service.evaluateAllForStudentPaper({ id: '64b000000000000000000003' }, paperId);

  assert.deepEqual(result.summary, { total: 3, evaluated: 1, skipped: 0, failed: 2 });
  assert.equal(result.results[0].evaluation.status, 'Proposed');
  assert.equal(result.results[1].reason, 'AI provider unavailable');
  assert.equal(result.results[2].reason, 'No matching authored question');
  assert.ok(result.results.every((item) => item.evaluation?.status !== 'Approved'));
});

test('batch evaluation retries failed results but skips existing proposals and approvals', async () => {
  const answers = [
    { _id: answerId(4), questionNumber: 'Q4' },
    { _id: answerId(5), questionNumber: 'Q5' },
    { _id: answerId(6), questionNumber: 'Q6' },
  ];
  const current = new Map([
    [answers[0]._id, { _id: 'failed-evaluation', status: 'Failed' }],
    [answers[1]._id, { _id: 'proposed-evaluation', status: 'Proposed' }],
    [answers[2]._id, { _id: 'approved-evaluation', status: 'Approved' }],
  ]);
  const service = createBatchService(answers, current);
  let requestCount = 0;
  let retryCount = 0;
  service.requestEvaluation = async () => {
    requestCount += 1;
    return { status: 'Proposed' };
  };
  service.retryEvaluation = async () => {
    retryCount += 1;
    return { status: 'Proposed', attempt: 2 };
  };

  const result = await service.evaluateAllForStudentPaper({ id: '64b000000000000000000003' }, paperId);

  assert.deepEqual(result.summary, { total: 3, evaluated: 1, skipped: 2, failed: 0 });
  assert.equal(retryCount, 1);
  assert.equal(requestCount, 0);
  assert.equal(result.results[1].evaluation.status, 'Proposed');
  assert.equal(result.results[2].evaluation.status, 'Approved');
});

test('concurrent batch requests do not duplicate an active evaluation', async () => {
  const answers = [{ _id: answerId(7), questionNumber: 'Q7' }];
  const current = new Map();
  const service = createBatchService(answers, current);
  let readers = 0;
  let releaseReaders;
  const bothRead = new Promise((resolve) => { releaseReaders = resolve; });
  service.evaluations.findCurrentByStructuredQuestionAnswerId = async (id) => {
    readers += 1;
    if (readers === 2) releaseReaders();
    await bothRead;
    return current.get(String(id)) || null;
  };
  let requests = 0;
  service.requestEvaluation = async (_user, id) => {
    requests += 1;
    if (requests === 1) {
      const evaluation = { _id: 'active-evaluation', status: 'Proposed' };
      current.set(String(id), evaluation);
      return evaluation;
    }
    throw new ConflictError('An active current evaluation already exists');
  };

  const results = await Promise.all([
    service.evaluateAllForStudentPaper({ id: '64b000000000000000000003' }, paperId),
    service.evaluateAllForStudentPaper({ id: '64b000000000000000000003' }, paperId),
  ]);

  assert.equal(requests, 2);
  assert.deepEqual(results.map((result) => result.summary).sort((a, b) => a.evaluated - b.evaluated), [
    { total: 1, evaluated: 0, skipped: 1, failed: 0 },
    { total: 1, evaluated: 1, skipped: 0, failed: 0 },
  ]);
});

test('score application safely resumes after grade, outcome, and evaluation-link persistence partially fail', async () => {
  const ids = {
    paper: '64b000000000000000000011',
    assessment: '64b000000000000000000012',
    student: '64b000000000000000000013',
    question: '64b000000000000000000014',
    answer: '64b000000000000000000015',
    outcome: '64b000000000000000000016',
    mapping: '64b000000000000000000017',
    grade: '64b000000000000000000018',
    result: '64b000000000000000000019',
  };
  const paper = { _id: ids.paper, assessment: ids.assessment, student: ids.student };
  const assessment = { _id: ids.assessment, totalMarks: 10, status: 'Correcting', class: '64b000000000000000000020' };
  const student = { _id: ids.student };
  const question = { _id: ids.question, questionNumber: 'Q1', questionOrder: 0, maximumMarks: 10, learningOutcome: ids.outcome };
  const answer = { _id: ids.answer, questionNumber: '1' };
  const evaluation = {
    _id: '64b000000000000000000021',
    structuredQuestionAnswer: ids.answer,
    assessmentQuestion: ids.question,
    awardedMarks: 8,
    status: 'Approved',
    isCurrent: true,
  };
  const mapping = { _id: ids.mapping, maximumMarks: 10 };
  let grade = null;
  let outcomeResult = null;
  let gradeCreates = 0;
  let outcomeCreates = 0;
  let failEvaluationLinkOnce = true;
  const service = Object.create(EvaluationServiceClass.prototype);
  Object.assign(service, {
    papers: { findById: async () => paper },
    assessments: { findById: async () => assessment },
    students: { findById: async () => student },
    questions: { findByAssessmentId: async () => [question] },
    answers: { findByStudentPaperId: async () => [answer] },
    evaluations: {
      findCurrentApprovedByStudentPaperId: async () => [evaluation],
      update: async (_id, data) => {
        if (data.appliedGrade && failEvaluationLinkOnce) {
          failEvaluationLinkOnce = false;
          throw new Error('Injected evaluation link failure');
        }
        Object.assign(evaluation, data);
        return evaluation;
      },
    },
    grades: {
      findById: async () => grade,
      findExistingGrade: async () => grade,
    },
    mappings: { findMapping: async () => mapping },
    outcomeResults: {
      findExistingResult: async () => outcomeResult,
      findById: async () => outcomeResult,
    },
    assertId: () => {},
    assertAssessmentAccess: async () => {},
    assertEvaluationWorkflow: () => {},
  });

  const originalCreateGrade = gradeService.createGrade;
  const originalCreateResult = outcomeResultService.createResult;
  gradeService.createGrade = async (_user, data) => {
    gradeCreates += 1;
    grade = { ...data, _id: ids.grade };
    return grade;
  };
  outcomeResultService.createResult = async (_user, data) => {
    outcomeCreates += 1;
    outcomeResult = { ...data, _id: ids.result, totalMarks: 10, status: 'Graded' };
    return outcomeResult;
  };
  try {
    await assert.rejects(
      service.applyApprovedEvaluations({ id: '64b000000000000000000022' }, ids.paper),
      /Injected evaluation link failure/
    );
    assert.ok(grade);
    assert.ok(outcomeResult);
    assert.equal(evaluation.appliedGrade, undefined);

    const resumed = await service.applyApprovedEvaluations({ id: '64b000000000000000000022' }, ids.paper);
    assert.equal(resumed.grade._id, ids.grade);
    assert.equal(resumed.outcomeResults[0]._id, ids.result);
    assert.equal(gradeCreates, 1);
    assert.equal(outcomeCreates, 1);
    assert.equal(evaluation.appliedGrade, ids.grade);
  } finally {
    gradeService.createGrade = originalCreateGrade;
    outcomeResultService.createResult = originalCreateResult;
  }
});

test('approved evaluations for an old Published-assessment paper create scoped grade and outcome records', async () => {
  const ids = {
    paper: '64b000000000000000000171',
    assessment: '64b000000000000000000172',
    student: '64b000000000000000000173',
    question: '64b000000000000000000174',
    answer: '64b000000000000000000175',
    outcome: '64b000000000000000000176',
    mapping: '64b000000000000000000177',
    grade: '64b000000000000000000178',
    result: '64b000000000000000000179',
  };
  const paper = {
    _id: ids.paper,
    assessment: ids.assessment,
    student: ids.student,
    correctionStatus: 'Completed',
    teacherReviewStatus: 'Reviewed',
    createdAt: new Date('2025-10-19T10:00:00Z'),
  };
  const assessment = {
    _id: ids.assessment,
    totalMarks: 10,
    status: 'Published',
    publishedAt: new Date('2026-10-19T09:00:00Z'),
  };
  const student = { _id: ids.student };
  const question = {
    _id: ids.question,
    questionNumber: 'Q1',
    questionOrder: 0,
    maximumMarks: 10,
    learningOutcome: ids.outcome,
  };
  const answer = { _id: ids.answer, questionNumber: '1' };
  const evaluation = {
    _id: '64b000000000000000000180',
    structuredQuestionAnswer: ids.answer,
    assessmentQuestion: ids.question,
    awardedMarks: 8,
    status: 'Approved',
    isCurrent: true,
  };
  const priorAppliedAt = new Date('2026-10-01T12:00:00Z');
  evaluation.appliedAt = priorAppliedAt;
  const mapping = { _id: ids.mapping, maximumMarks: 10 };
  const olderGrade = { _id: 'older-grade', student: '64b000000000000000000181', status: 'Published' };
  let grade = null;
  let outcomeResult = null;
  let gradeCreates = 0;
  let outcomeCreates = 0;
  const service = Object.create(EvaluationServiceClass.prototype);
  Object.assign(service, {
    papers: { findById: async () => paper },
    assessments: { findById: async () => assessment },
    students: { findById: async () => student },
    questions: { findByAssessmentId: async () => [question] },
    answers: { findByStudentPaperId: async () => [answer] },
    evaluations: {
      findCurrentApprovedByStudentPaperId: async () => [evaluation],
      update: async (_id, data) => Object.assign(evaluation, data),
    },
    grades: {
      findExistingGrade: async (studentId) => studentId === ids.student ? grade : olderGrade,
      findById: async () => grade,
      updateGrade: async (_id, data) => Object.assign(grade, data),
    },
    mappings: { findMapping: async () => mapping },
    outcomeResults: {
      findExistingResult: async () => outcomeResult,
      findById: async () => outcomeResult,
      update: async (_id, data) => Object.assign(outcomeResult, data),
    },
    assertId: () => {},
    assertAssessmentAccess: async () => {},
  });
  const originalCreateLateGrade = gradeService.createPublishedPaperGrade;
  const originalCreateLateResult = outcomeResultService.createPublishedPaperResult;
  gradeService.createPublishedPaperGrade = async (_user, data) => {
    gradeCreates += 1;
    grade = { ...data, _id: ids.grade, status: 'Published' };
    return grade;
  };
  outcomeResultService.createPublishedPaperResult = async (_user, data) => {
    outcomeCreates += 1;
    outcomeResult = { ...data, _id: ids.result, totalMarks: 10, status: 'Published' };
    return outcomeResult;
  };

  try {
    const result = await service.applyApprovedEvaluations({ id: '64b000000000000000000182' }, ids.paper);

    assert.equal(result.grade.status, 'Published');
    assert.equal(result.grade.studentPaper, ids.paper);
    assert.equal(result.outcomeResults[0].status, 'Published');
    assert.equal(result.outcomeResults[0].student, ids.student);
    assert.equal(evaluation.appliedGrade, ids.grade);
    assert.equal(olderGrade.status, 'Published');
    assert.notEqual(evaluation.appliedAt, priorAppliedAt);
    const initialAppliedAt = evaluation.appliedAt;

    evaluation.awardedMarks = 6;
    const reapplied = await service.applyApprovedEvaluations({ id: '64b000000000000000000182' }, ids.paper);
    assert.equal(reapplied.grade._id, ids.grade);
    assert.equal(reapplied.grade.marksObtained, 6);
    assert.equal(reapplied.outcomeResults[0]._id, ids.result);
    assert.equal(reapplied.outcomeResults[0].marksObtained, 6);
    assert.equal(evaluation.appliedAt, initialAppliedAt);
    assert.equal(gradeCreates, 1);
    assert.equal(outcomeCreates, 1);
    assert.equal(olderGrade.status, 'Published');
  } finally {
    gradeService.createPublishedPaperGrade = originalCreateLateGrade;
    outcomeResultService.createPublishedPaperResult = originalCreateLateResult;
  }
});

test('evaluation provider input reads the canonical authored expected answer', () => {
  const service = Object.create(EvaluationServiceClass.prototype);
  const input = service.buildProviderInput({
    question: {
      questionText: 'Explain gravity.',
      expectedAnswer: 'Approved official answer',
      rubric: '',
      markingCriteria: [],
      maximumMarks: 5,
    },
    answer: { answerText: 'Student response' },
    assessment: { subject: 'Science' },
    outcome: { code: 'LO1', title: 'Forces' },
  });
  assert.equal(input.expectedAnswer, 'Approved official answer');
});

test('an answer flagged unreadable is skipped instead of being scored', async () => {
  const answer = { _id: answerId(42), questionNumber: 'Q1', answerText: '', answerStatus: 'Unreadable' };
  const service = createBatchService([answer]);
  let evaluationLookupCount = 0;
  service.evaluations.findCurrentByStructuredQuestionAnswerId = async () => {
    evaluationLookupCount += 1;
    return null;
  };

  const result = await service.evaluateAllForStudentPaper(
    { id: '64b000000000000000000003' },
    paperId
  );

  assert.deepEqual(result.summary, { total: 1, evaluated: 0, skipped: 1, failed: 0 });
  assert.equal(result.results[0].skipCode, 'UNREADABLE_STUDENT_ANSWER');
  assert.equal(evaluationLookupCount, 0);
  assert.equal(hasScorableStudentAnswer(answer), false);
});

test('an answer flagged unreadable cannot be evaluated even when text is present', async () => {
  const answer = { _id: answerId(43), answerText: '(٢ درجة)', answerStatus: 'Unreadable' };
  const service = Object.create(EvaluationServiceClass.prototype);
  let evaluationWrites = 0;
  service.getAnswerContext = async () => ({
    answer,
    paper: { _id: paperId },
    assessment: { _id: assessmentId },
  });
  service.assertEvaluationWorkflow = async () => {};
  service.evaluations = {
    findCurrentByStructuredQuestionAnswerId: async () => null,
    update: async () => { evaluationWrites += 1; },
    getHighestAttempt: async () => 0,
  };

  await assert.rejects(service.requestEvaluation({}, answer._id), /flagged unreadable/);
  assert.equal(evaluationWrites, 0);
  assert.equal(hasStudentAnswer(answer.answerText), true);
  assert.equal(hasScorableStudentAnswer(answer), false);
});
