import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseAuthoredQuestionAnswers,
  StructuredQuestionAnswerService,
} from './StructuredQuestionAnswerService.js';
import { createStructuredQuestionAnswerSchema } from '../interfaces/http/validations/structuredQuestionAnswer.validation.js';
import { normalizeDigits } from '../utils/questionNumber.js';

const authoredQuestions = [
  { questionNumber: 'Q1' },
  { questionNumber: 'Q2' },
];

test('structured answer creation accepts an omitted answer and preserves it as an empty student response', async () => {
  const request = {
    studentPaper: '64b000000000000000000001',
    assessment: '64b000000000000000000002',
    student: '64b000000000000000000003',
    ocrExtraction: '64b000000000000000000004',
    questionNumber: '1',
    questionOrder: 0,
    questionText: 'Explain gravity.',
  };
  assert.equal(createStructuredQuestionAnswerSchema.safeParse(request).success, true);
  assert.equal(createStructuredQuestionAnswerSchema.safeParse({ ...request, answerText: '' }).success, true);

  const service = Object.create(StructuredQuestionAnswerService.prototype);
  let storedData;
  Object.assign(service, {
    context: async () => {},
    repo: {
      findExistingQuestion: async () => null,
      create: async (data) => { storedData = data; return data; },
    },
  });

  await service.create({ role: 'admin' }, request);
  assert.equal(storedData.answerText, '');
});

test('omitting answerText during an update does not overwrite an existing OCR answer', async () => {
  const existingQuestion = {
    answerText: 'The student response.',
    toObject: () => ({ answerText: 'The student response.' }),
  };
  let updatePayload;
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  Object.assign(service, {
    get: async () => existingQuestion,
    context: async () => {},
    repo: {
      update: async (_id, data) => {
        updatePayload = data;
        return { ...existingQuestion, ...data };
      },
    },
  });

  await service.update('question-id', { role: 'admin' }, { questionText: 'Corrected prompt' });
  assert.deepEqual(updatePayload, { questionText: 'Corrected prompt' });
  assert.equal(existingQuestion.answerText, 'The student response.');
});

test('segments authored 1. and 2. markers while keeping the arithmetic answer with question 2', () => {
  const parsed = parseAuthoredQuestionAnswers([
    '1. Solve for x: 3x + 15 = 45',
    '3x + 15 = 45',
    '3x = 30',
    'x = 10',
    '2. Calculate the sum of 347 and 286.',
    '347 + 286 = 633',
  ].join('\n'), authoredQuestions);

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].questionNumber, '1');
  assert.equal(parsed[0].questionText, 'Solve for x: 3x + 15 = 45');
  assert.match(parsed[0].answerText, /3x \+ 15 = 45/);
  assert.match(parsed[0].answerText, /3x = 30/);
  assert.match(parsed[0].answerText, /x = 10/);
  assert.equal(parsed[1].questionNumber, '2');
  assert.equal(parsed[1].questionText, 'Calculate the sum of 347 and 286.');
  assert.match(parsed[1].answerText, /347 \+ 286 = 633/);
  assert.doesNotMatch(parsed.map((question) => question.questionNumber).join(','), /347/);
});

test('numeric lines in answer content do not become question boundaries', () => {
  const parsed = parseAuthoredQuestionAnswers([
    '1) Calculate the values.',
    '347 + 286 = 633',
    '2026',
    '2,000',
    'Answer: 633',
  ].join('\n'), authoredQuestions);

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].questionNumber, '1');
  assert.match(parsed[0].answerText, /347 \+ 286 = 633/);
  assert.match(parsed[0].answerText, /2026/);
  assert.match(parsed[0].answerText, /2,000/);
});

test('supports Q1 and Question 2 marker formats', () => {
  const parsed = parseAuthoredQuestionAnswers([
    'Q1 What is the first answer?',
    'First.',
    'Question 2: What is the second answer?',
    'Second.',
  ].join('\n'), authoredQuestions);

  assert.deepEqual(parsed.map(({ questionNumber, questionText, answerText }) => ({
    questionNumber,
    questionText,
    answerText,
  })), [
    { questionNumber: '1', questionText: 'What is the first answer?', answerText: 'First.' },
    { questionNumber: '2', questionText: 'What is the second answer?', answerText: 'Second.' },
  ]);
});

test('segments ASCII markers when the authored questions are numbered in Arabic-Indic digits', () => {
  const arabicAuthored = [{ questionNumber: '١' }, { questionNumber: '٢' }];
  const parsed = parseAuthoredQuestionAnswers([
    '1. أوجد ناتج ضرب العدد ٧ في العدد ٨',
    '٥٦',
    '2. أوجد ناتج طرح العدد ١٧ من العدد ٤٥',
    '٢٨',
  ].join('\n'), arabicAuthored);

  assert.deepEqual(parsed.map((question) => question.questionNumber), ['١', '٢']);
  assert.equal(parsed[0].questionText, 'أوجد ناتج ضرب العدد ٧ في العدد ٨');
  assert.equal(parsed[0].answerText, '٥٦');
  assert.equal(parsed[1].answerText, '٢٨');
});

test('segments Arabic-Indic and extended Arabic-Indic markers for ASCII authored questions', () => {
  const parsed = parseAuthoredQuestionAnswers([
    '١. السؤال الأول',
    'الإجابة ٥٦',
    '۲. السؤال الثاني',
    'الإجابة ۲۸',
  ].join('\n'), authoredQuestions);

  assert.deepEqual(parsed.map((question) => question.questionNumber), ['1', '2']);
  assert.equal(parsed[0].answerText, 'الإجابة ٥٦');
  assert.equal(parsed[1].answerText, 'الإجابة ۲۸');
});

test('digit normalization is one-for-one so source ranges stay exact', () => {
  assert.equal(normalizeDigits('١٢٣٤٥٦٧٨٩٠'), '1234567890');
  assert.equal(normalizeDigits('۱۲۳۴۵۶۷۸۹۰'), '1234567890');

  const text = '١. السؤال\n٥٦\n٢. السؤال الثاني\n٢٨';
  const parsed = parseAuthoredQuestionAnswers(text, [{ questionNumber: '١' }, { questionNumber: '٢' }]);

  for (const question of parsed) {
    const [start, end] = question.sourceTextRange.split(':').map(Number);
    assert.equal(end - start, text.slice(start, end).length);
    assert.ok(text.slice(start, end).includes(question.questionText));
    assert.ok(text.slice(start, end).includes(question.answerText));
  }
});

test('ignores question markers that are not authored for the assessment', () => {
  const parsed = parseAuthoredQuestionAnswers([
    '1. First authored question.',
    'My work continues.',
    'Question 347: this is answer content, not an authored question.',
    '347 + 286 = 633',
  ].join('\n'), authoredQuestions);

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].questionNumber, '1');
  assert.match(parsed[0].answerText, /Question 347/);
  assert.match(parsed[0].answerText, /347 \+ 286 = 633/);
});

test('segmentation obtains valid question numbers from the paper assessment', async () => {
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  const created = [];
  Object.assign(service, {
    assertId: () => {},
    papers: {
      findById: async () => ({
        _id: 'paper',
        assessment: 'assessment',
        student: 'student',
      }),
    },
    ocr: {
      findByStudentPaperId: async () => [{
        _id: 'extraction',
        status: 'Completed',
        extractedText: '1. Authored question.\nAnswer 347.\n2. Next question.\n347 + 286 = 633',
      }],
    },
    context: async () => {},
    repo: { findByOCRExtractionId: async () => [] },
    assessmentQuestions: {
      findByAssessmentId: async (assessmentId) => {
        assert.equal(assessmentId, 'assessment');
        return authoredQuestions;
      },
    },
    create: async (_user, data) => {
      created.push(data);
      return data;
    },
  });

  const result = await service.segment('paper', { role: 'admin' });

  assert.equal(result.length, 2);
  // The segmented row carries the authored question number so it matches the assessment.
  assert.deepEqual(created.map((question) => question.questionNumber), ['Q1', 'Q2']);
  assert.match(created[1].answerText, /347 \+ 286 = 633/);
});

test('student-answer segmentation retains its authored-question requirement', async () => {
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  Object.assign(service, {
    assertId: () => {},
    papers: {
      findById: async () => ({
        _id: 'paper',
        assessment: 'assessment',
        student: 'student',
        ocrStatus: 'Completed',
      }),
    },
    ocr: {
      findByStudentPaperId: async () => [{
        _id: 'extraction',
        status: 'Completed',
        extractedText: 'Question 1: Explain gravity.\nIt attracts matter.',
      }],
    },
    context: async () => {},
    repo: { findByOCRExtractionId: async () => [] },
    assessmentQuestions: { findByAssessmentId: async () => [] },
  });

  await assert.rejects(
    service.segment('paper', { role: 'admin' }),
    /Authored assessment questions are required before segmenting student answers/
  );
});

test('Published assessment answer structuring is scoped to a new, ungraded paper', async () => {
  const paper = {
    _id: '64b000000000000000000111',
    assessment: '64b000000000000000000112',
    student: '64b000000000000000000113',
    ocrStatus: 'Completed',
    correctionStatus: 'Pending',
    teacherReviewStatus: 'Pending',
    createdAt: new Date('2026-10-19T10:00:00Z'),
  };
  const extraction = {
    _id: '64b000000000000000000114',
    studentPaper: paper._id,
    status: 'Completed',
  };
  const assessment = {
    _id: paper.assessment,
    class: '64b000000000000000000115',
    status: 'Published',
    publishedAt: new Date('2026-10-19T09:00:00Z'),
  };
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  Object.assign(service, {
    papers: { findById: async () => paper },
    ocr: { findById: async () => extraction },
    assessments: { findById: async () => assessment },
    students: { findById: async () => ({ _id: paper.student }) },
    classes: { findById: async () => ({ teacher: '64b000000000000000000116' }) },
    grades: { findExistingGrade: async () => null },
  });

  await service.context({ role: 'admin' }, {
    studentPaper: paper._id,
    assessment: assessment._id,
    student: paper.student,
    ocrExtraction: extraction._id,
  }, { requireWritable: true });

  service.grades.findExistingGrade = async () => ({ _id: 'existing-grade' });
  await assert.rejects(
    service.context({ role: 'admin' }, {
      studentPaper: paper._id,
      assessment: assessment._id,
      student: paper.student,
      ocrExtraction: extraction._id,
    }, { requireWritable: true }),
    /existing grade/
  );
  await service.context({ role: 'admin' }, {
    studentPaper: paper._id,
    assessment: assessment._id,
    student: paper.student,
    ocrExtraction: extraction._id,
  });
});

test('segmentation stores the model-read answers with their review status', async () => {
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  const created = [];
  service.llmProvider = {
    name: 'fake-llm',
    model: 'fake-1',
    complete: async () => ({
      answers: [
        { questionNumber: '1', answerText: 'الذرة', status: 'extracted', confidence: 0.9 },
        { questionNumber: '2', answerText: '', status: 'unreadable', confidence: 0, note: 'Handwriting is illegible.' },
      ],
    }),
  };
  Object.assign(service, {
    assertId: () => {},
    papers: {
      findById: async () => ({ _id: 'paper', assessment: 'assessment', student: 'student' }),
    },
    ocr: {
      findByStudentPaperId: async () => [{
        _id: 'extraction',
        status: 'Completed',
        extractedText: '(1) What is the smallest part?\nالذرة\n(2) What is a mixture?\n',
      }],
    },
    context: async () => {},
    repo: { findByOCRExtractionId: async () => [] },
    assessmentQuestions: { findByAssessmentId: async () => authoredQuestions },
    create: async (_user, data) => { created.push(data); return data; },
  });

  const rows = await service.segment('paper', { role: 'admin' });

  assert.equal(rows.length, 2);
  assert.deepEqual(created.map((row) => row.answerStatus), ['Extracted', 'Unreadable']);
  assert.deepEqual(created.map((row) => row.extractionMethod), ['ai', 'ai']);
  assert.equal(created[0].answerText, 'الذرة');
  assert.equal(created[0].answerConfidence, 0.9);
  assert.equal(created[1].answerText, '');
  assert.equal(created[1].extractionNote, 'Handwriting is illegible.');
});

test('a teacher who types the answer clears the unreadable flag', async () => {
  const existing = { answerText: '', answerStatus: 'Unreadable', toObject: () => ({ answerText: '', answerStatus: 'Unreadable' }) };
  let updatePayload;
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  Object.assign(service, {
    get: async () => existing,
    context: async () => {},
    repo: { update: async (_id, data) => { updatePayload = data; return data; } },
  });

  await service.update('question-id', { role: 'admin' }, { answerText: 'الذرة' });
  assert.equal(updatePayload.answerStatus, 'Extracted');
  assert.equal(updatePayload.answerConfidence, 1);

  await service.update('question-id', { role: 'admin' }, { answerText: '   ' });
  assert.equal(updatePayload.answerStatus, 'Unreadable');
});

const arabicAuthored = [{ questionNumber: '١', questionText: 'ما اسم أصغر جزء من العنصر؟' }, { questionNumber: '٢', questionText: 'ما نوع المخلوط المتجانس؟' }];

function resegmentService({ stored, provider, extractedText = '(١) سؤال\nالذرة\n(٢) سؤال\nالمخلوط المتجانس', authored = arabicAuthored }) {
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  const created = [];
  const deleted = [];
  const discarded = [];
  service.llmProvider = provider;
  Object.assign(service, {
    assertId: () => {},
    papers: { findById: async () => ({ _id: 'paper', assessment: 'assessment', student: 'student' }) },
    ocr: { findByStudentPaperId: async () => [{ _id: 'extraction', status: 'Completed', extractedText }] },
    context: async () => {},
    repo: {
      findByOCRExtractionId: async () => stored,
      softDelete: async (id) => { deleted.push(String(id)); },
    },
    evaluations: { discardForAnswers: async (ids) => { discarded.push(ids.map(String)); } },
    assessmentQuestions: { findByAssessmentId: async () => authored },
    create: async (_user, data) => { created.push(data); return data; },
  });
  return { service, created, deleted, discarded };
}

test('re-segmenting re-reads the sheet instead of returning the stored answers', async () => {
  const stored = [
    { _id: 'row-5', questionNumber: '٥', questionOrder: 4, answerText: '(٢ درجة)\n\nانتهى نموذج الإجابة' },
    { _id: 'row-1', questionNumber: '١', questionOrder: 0, answerText: '(٢ درجة)' },
  ];
  const { service, created, deleted, discarded } = resegmentService({
    stored,
    provider: {
      name: 'fake-llm',
      model: 'fake-1',
      complete: async () => ({
        answers: [
          { questionNumber: '١', answerText: 'الذرة', status: 'extracted', confidence: 0.9 },
          { questionNumber: '٢', answerText: 'المخلوط المتجانس', status: 'extracted', confidence: 0.8 },
        ],
      }),
    },
  });

  const rows = await service.segment('paper', { role: 'admin' });

  // The stored rows are replaced, not handed back as the answer to the button press.
  assert.deepEqual(deleted.sort(), ['row-1', 'row-5']);
  assert.equal(discarded.length, 1);
  assert.deepEqual([...discarded[0]].sort(), ['row-1', 'row-5']);
  assert.equal(rows.length, 2);
  assert.deepEqual(created.map((row) => row.answerText), ['الذرة', 'المخلوط المتجانس']);
  assert.deepEqual(created.map((row) => row.extractionMethod), ['ai', 'ai']);
});

test('re-segmenting keeps an answer the teacher typed', async () => {
  const stored = [
    { _id: 'row-1', questionNumber: '١', questionOrder: 0, answerText: 'إجابة كتبتها المعلمة', extractionMethod: 'manual' },
  ];
  const { service, created } = resegmentService({
    stored,
    provider: {
      name: 'fake-llm',
      model: 'fake-1',
      complete: async () => ({
        answers: [
          { questionNumber: '١', answerText: '', status: 'unreadable', confidence: 0, note: 'الخط غير واضح.' },
          { questionNumber: '٢', answerText: 'المخلوط المتجانس', status: 'extracted', confidence: 0.8 },
        ],
      }),
    },
  });

  await service.segment('paper', { role: 'admin' });

  assert.equal(created[0].answerText, 'إجابة كتبتها المعلمة');
  assert.equal(created[0].answerStatus, 'Extracted');
  assert.equal(created[0].extractionMethod, 'manual');
  assert.equal(created[1].answerText, 'المخلوط المتجانس');
});

test('a failed extraction leaves the stored answers untouched', async () => {
  const stored = [{ _id: 'row-1', questionNumber: '١', questionOrder: 0, answerText: '(٢ درجة)' }];
  const { service, deleted } = resegmentService({
    stored,
    extractedText: 'لا يوجد أي شيء مقروء هنا',
    provider: { name: 'fake-llm', model: 'fake-1', complete: async () => { throw new Error('provider down'); } },
  });

  await assert.rejects(service.segment('paper', { role: 'admin' }), /no readable numbered questions/i);
  assert.deepEqual(deleted, []);
});

test('an answer the teacher types is marked as their own edit', async () => {
  const existing = {
    answerText: '',
    answerStatus: 'Unreadable',
    extractionMethod: 'ai',
    toObject: () => ({ answerText: '', answerStatus: 'Unreadable', extractionMethod: 'ai' }),
  };
  let updatePayload;
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  Object.assign(service, {
    get: async () => existing,
    context: async () => {},
    repo: { update: async (_id, data) => { updatePayload = data; return data; } },
  });

  await service.update('question-id', { role: 'admin' }, { answerText: 'الذرة' });
  assert.equal(updatePayload.extractionMethod, 'manual');

  updatePayload = undefined;
  await service.update('question-id', { role: 'admin' }, { answerText: '   ' });
  assert.equal(updatePayload.extractionMethod, 'ai');
  assert.equal(updatePayload.answerStatus, 'Unreadable');
});
