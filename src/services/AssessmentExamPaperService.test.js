import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AssessmentExamPaperService, extractExamQuestions } from './AssessmentExamPaperService.js';
import { AssessmentService } from './AssessmentService.js';
import { GeminiOCRProvider } from './ocr/GeminiOCRProvider.js';
import { validateExamPaperFileMetadata, validateExamPaperFileSignature } from '../utils/examPaperFile.js';

const assessmentId = '507f1f77bcf86cd799439011';
const examPaperId = '507f1f77bcf86cd799439012';
const classId = '507f1f77bcf86cd799439013';
const outcomeId = '507f1f77bcf86cd799439014';
const questionOneId = '507f1f77bcf86cd799439015';
const questionTwoId = '507f1f77bcf86cd799439016';
const teacher = { id: '507f1f77bcf86cd799439017', role: 'teacher' };
const assessment = { _id: assessmentId, class: classId, status: 'Draft', totalMarks: 10 };
const classRecord = { _id: classId, teacher: { toString: () => teacher.id } };

function createService({ status = 'Uploaded', provider, questions = [], questionService, storage, onDelete } = {}) {
  const paper = {
    _id: examPaperId,
    assessment: assessmentId,
    fileName: '123e4567-e89b-12d3-a456-426614174000.pdf',
    mimeType: 'application/pdf',
    status,
    questions,
    confirmedQuestionIds: [],
  };
  const savedQuestions = [];
  const service = new AssessmentExamPaperService({
    assessments: { findById: async () => assessment },
    classes: { findById: async () => classRecord },
    examPapers: {
      create: async (data) => Object.assign(paper, data),
      findLatestByAssessmentId: async () => paper,
      findByAssessmentAndId: async () => paper,
      update: async (_id, data) => {
        if (data.$addToSet?.confirmedQuestionIds) {
          const id = data.$addToSet.confirmedQuestionIds;
          if (!paper.confirmedQuestionIds.some((item) => item.toString() === id.toString())) paper.confirmedQuestionIds.push(id);
        }
        const fields = { ...data };
        delete fields.$addToSet;
        Object.assign(paper, fields);
        return paper;
      },
      delete: async (id) => {
        if (onDelete) onDelete(id);
        return paper;
      },
    },
    questions: {
      findByAssessmentId: async (id) => savedQuestions.filter(
        (item) => item.assessment.toString() === id.toString()
      ),
      find: async (filter) => savedQuestions.filter(
        (item) => item.sourceExamPaper.toString() === filter.sourceExamPaper.toString()
      ),
      findOne: async (filter) => savedQuestions.find((item) =>
        item.sourceExamPaper.toString() === filter.sourceExamPaper.toString() &&
        item.questionNumber === filter.questionNumber
      ) || null,
      findById: async (id) => savedQuestions.find((item) => item._id.toString() === id.toString()) || null,
    },
    questionService: questionService || {
      context: async () => {},
      create: async (_user, data) => {
        const created = { ...data, _id: `${questionOneId.slice(0, -1)}${savedQuestions.length + 5}` };
        savedQuestions.push(created);
        return created;
      },
    },
    provider: provider || { extractDocument: async () => ({
      extractedText: 'Question 1: Explain gravity.\nIt attracts matter.\nQuestion 2: Define mass.',
      pages: [{ page: 1, text: 'Question 1: Explain gravity.\nIt attracts matter.\nQuestion 2: Define mass.' }],
    }) },
    storageDirectory: os.tmpdir(),
    ...(storage ? { storage } : {}),
  });
  return { service, paper, savedQuestions };
}

test('exam question extraction preserves numbering, order, and continuation lines', () => {
  const questions = extractExamQuestions([
    'Instructions: answer all questions.',
    'Question 2: Explain the result.',
    'Include a short reason.',
    'Q1(a) Define the term.',
  ].join('\n'));
  assert.deepEqual(questions.map((item) => [item.questionNumber, item.questionOrder, item.questionText]), [
    ['2', 0, 'Explain the result.\nInclude a short reason.'],
    ['1(a)', 1, 'Define the term.'],
  ]);
});

test('exam question extraction supports common and Arabic-Indic markers without splitting numeric content', () => {
  const questions = extractExamQuestions([
    '1. First question',
    'The value is 1.5 meters.',
    '1.5 meters is the measured distance.',
    '2) Second question',
    'Question 3: Third question',
    'Q4 Fourth question',
    '٥. Arabic-Indic fifth question',
    '٦) Arabic-Indic sixth question',
  ].join('\n'));

  assert.deepEqual(questions.map(({ questionNumber, questionOrder, questionText }) => ({
    questionNumber,
    questionOrder,
    questionText,
  })), [
    {
      questionNumber: '1',
      questionOrder: 0,
      questionText: 'First question\nThe value is 1.5 meters.\n1.5 meters is the measured distance.',
    },
    { questionNumber: '2', questionOrder: 1, questionText: 'Second question' },
    { questionNumber: '3', questionOrder: 2, questionText: 'Third question' },
    { questionNumber: '4', questionOrder: 3, questionText: 'Fourth question' },
    { questionNumber: '٥', questionOrder: 4, questionText: 'Arabic-Indic fifth question' },
    { questionNumber: '٦', questionOrder: 5, questionText: 'Arabic-Indic sixth question' },
  ]);
});

test('rejects unsupported extensions, mismatched MIME types, empty and oversized files', () => {
  assert.throws(() => validateExamPaperFileMetadata({ originalname: 'test.docx', mimetype: 'application/pdf', size: 10 }), /must be a PDF/);
  assert.throws(() => validateExamPaperFileMetadata({ originalname: 'test.pdf', mimetype: 'image/png', size: 10 }), /matching file type/);
  assert.throws(() => validateExamPaperFileMetadata({ originalname: 'test.pdf', mimetype: 'application/pdf', size: 0 }), /cannot be empty/);
  assert.throws(() => validateExamPaperFileMetadata({ originalname: 'test.png', mimetype: 'image/png', size: 5 * 1024 * 1024 + 1 }), /cannot exceed 5MB/);
  assert.throws(() => validateExamPaperFileMetadata({ originalname: 'test.pdf', mimetype: 'application/pdf', size: 20 * 1024 * 1024 + 1 }), /cannot exceed 20MB/);
  assert.equal(validateExamPaperFileMetadata({ originalname: 'test.pdf', mimetype: 'application/pdf', size: 100 }).mimeType, 'application/pdf');
  assert.equal(validateExamPaperFileMetadata({ originalname: 'test.jpg', mimetype: 'image/jpeg', size: 100 }).mimeType, 'image/jpeg');
  assert.equal(validateExamPaperFileMetadata({ originalname: 'test.png', mimetype: 'image/png', size: 100 }).mimeType, 'image/png');
  assert.equal(validateExamPaperFileMetadata({ originalname: 'test.webp', mimetype: 'image/webp', size: 100 }).mimeType, 'image/webp');
});

test('validates actual PDF file signatures', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'edugrade-exam-paper-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const goodPath = path.join(directory, 'good.pdf');
  const badPath = path.join(directory, 'bad.pdf');
  await writeFile(goodPath, '%PDF-1.7 test');
  await writeFile(badPath, 'not a pdf');
  await validateExamPaperFileSignature(goodPath, 'application/pdf');
  await assert.rejects(validateExamPaperFileSignature(badPath, 'application/pdf'), /does not match/);
});

test('Gemini OCR sends exam-paper PDFs as PDF content and preserves the transcription', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'edugrade-exam-pdf-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'exam.pdf');
  await writeFile(filePath, '%PDF-1.7 test document');
  let requestPayload;
  const provider = new GeminiOCRProvider({
    apiKey: 'test-key',
    fetchImpl: async (_url, options) => {
      requestPayload = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Question 1: Explain the result.' }] } }],
        }),
      };
    },
  });
  const result = await provider.extractDocument({ filePath, mimeType: 'application/pdf' });
  const inlineData = requestPayload.contents[0].parts.find((part) => part.inline_data).inline_data;
  assert.equal(inlineData.mime_type, 'application/pdf');
  assert.match(requestPayload.systemInstruction.parts[0].text, /question numbering, question order/i);
  assert.equal(Buffer.from(inlineData.data, 'base64').toString(), '%PDF-1.7 test document');
  assert.equal(result.extractedText, 'Question 1: Explain the result.');
});

test('Gemini OCR uses faithful answer-key transcription instructions when requested', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'edugrade-answer-key-pdf-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'official-key.pdf');
  await writeFile(filePath, '%PDF-1.7 official answer key');
  let requestPayload;
  const provider = new GeminiOCRProvider({
    apiKey: 'test-key',
    fetchImpl: async (_url, options) => {
      requestPayload = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Question 1: Official answer.' }] } }],
        }),
      };
    },
  });
  const result = await provider.extractDocument({
    filePath,
    mimeType: 'application/pdf',
    purpose: 'answer-key',
  });
  const prompt = requestPayload.systemInstruction.parts[0].text;
  assert.match(prompt, /official answer key faithfully/i);
  assert.match(prompt, /Do not solve questions/i);
  assert.equal(result.extractedText, 'Question 1: Official answer.');
});

test('upload validates assessment ownership and records the authenticated teacher', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'edugrade-exam-paper-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, '123e4567-e89b-12d3-a456-426614174000.pdf');
  await writeFile(filePath, '%PDF-1.7 exam');
  const { service, paper } = createService();
  const result = await service.upload(assessmentId, teacher, {
    filename: path.basename(filePath),
    originalname: 'original.pdf',
    mimetype: 'application/pdf',
    size: 13,
    path: filePath,
  });
  assert.equal(result, paper);
  assert.equal(paper.uploadedBy, teacher.id);
  assert.equal(paper.assessment, assessmentId);

  await assert.rejects(service.upload(assessmentId, { ...teacher, id: '507f1f77bcf86cd799439018' }, {
    filename: path.basename(filePath), originalname: 'original.pdf', mimetype: 'application/pdf', size: 13, path: filePath,
  }), /do not have permission/);
});

test('OCR persists structured numbered question drafts and can be retried after provider failure', async () => {
  let attempts = 0;
  const { service, paper } = createService({
    provider: {
      extractDocument: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('OCR provider unavailable.');
        return {
          extractedText: '1. First question?\nContinuation.\n2) Second question?',
          pages: [{ page: 1, text: '1. First question?\nContinuation.\n2) Second question?' }],
        };
      },
    },
  });
  await assert.rejects(service.processOCR(assessmentId, examPaperId, teacher), /OCR provider unavailable/);
  assert.equal(paper.status, 'Failed');
  assert.equal(paper.error, 'OCR provider unavailable.');

  const result = await service.processOCR(assessmentId, examPaperId, teacher);
  assert.equal(result.status, 'ReadyForReview');
  assert.deepEqual(result.questions.map((question) => [question.questionNumber, question.questionOrder, question.questionText]), [
    ['1', 0, 'First question?\nContinuation.'],
    ['2', 1, 'Second question?'],
  ]);
});

test('exam-paper OCR creates editable drafts without authored AssessmentQuestion records', async () => {
  const { service, paper } = createService({
    provider: {
      extractDocument: async () => ({
        extractedText: 'Question 1: Explain gravity.\nQ2 Define mass.',
        pages: [],
      }),
    },
  });
  service.questions.findByAssessmentId = async () => {
    throw new Error('OCR draft extraction must not require authored questions.');
  };

  const result = await service.processOCR(assessmentId, examPaperId, teacher);

  assert.equal(result.status, 'ReadyForReview');
  assert.deepEqual(result.questions.map((question) => ({
    questionNumber: question.questionNumber,
    questionOrder: question.questionOrder,
    questionText: question.questionText,
    maximumMarks: question.maximumMarks,
    expectedAnswer: question.expectedAnswer,
    learningOutcome: question.learningOutcome,
  })), [
    {
      questionNumber: '1',
      questionOrder: 0,
      questionText: 'Explain gravity.',
      maximumMarks: null,
      expectedAnswer: '',
      learningOutcome: null,
    },
    {
      questionNumber: '2',
      questionOrder: 1,
      questionText: 'Define mass.',
      maximumMarks: null,
      expectedAnswer: '',
      learningOutcome: null,
    },
  ]);
  assert.equal(paper.status, 'ReadyForReview');
});

test('OCR fails clearly when no readable numbered questions are found', async () => {
  const { service, paper } = createService({
    provider: { extractDocument: async () => ({ extractedText: '[unreadable]', pages: [] }) },
  });
  await assert.rejects(service.processOCR(assessmentId, examPaperId, teacher), /no readable numbered questions/i);
  assert.equal(paper.status, 'Failed');
  assert.equal(paper.extractedText, '[unreadable]');
});

test('question editing validates IDs and duplicate numbers/orders while retaining teacher edits', async () => {
  const initial = [
    { _id: questionOneId, questionNumber: '1', questionOrder: 0, questionText: 'OCR question' },
    { _id: questionTwoId, questionNumber: '2', questionOrder: 1, questionText: 'Second OCR question' },
  ];
  const { service, paper } = createService({ status: 'ReadyForReview', questions: initial });
  await assert.rejects(service.updateDraftQuestions(assessmentId, examPaperId, teacher, [
    { ...initial[0], questionOrder: 0 }, { ...initial[1], questionOrder: 0 },
  ]), /order values must be unique/);
  await assert.rejects(service.updateDraftQuestions(assessmentId, examPaperId, teacher, [
    { ...initial[0], questionNumber: '1' }, { ...initial[1], questionNumber: '1' },
  ]), /numbers must be unique/);
  const result = await service.updateDraftQuestions(assessmentId, examPaperId, teacher, [
    { ...initial[0], questionNumber: 'Q1', questionOrder: 1, questionText: 'Corrected question' },
    { ...initial[1], questionNumber: 'Q2', questionOrder: 0 },
  ]);
  assert.equal(result.questions[0].questionNumber, 'Q1');
  assert.equal(result.questions[0].questionText, 'Corrected question');
});

test('confirmation requires explicit marks, expected answers and mapped learning outcomes', async () => {
  const { service } = createService({
    status: 'ReadyForReview',
    questions: [{ _id: questionOneId, questionNumber: '1', questionOrder: 0, questionText: 'Question', maximumMarks: null }],
  });
  await assert.rejects(service.confirmQuestions(assessmentId, examPaperId, teacher), /positive marks, an expected answer, and a learning outcome/);
});

test('confirmation does not create questions when a required learning outcome allocation is invalid', async () => {
  let createCalls = 0;
  const { service, paper, savedQuestions } = createService({
    status: 'ReadyForReview',
    questions: [{
      _id: questionOneId,
      questionNumber: '1',
      questionOrder: 0,
      questionText: 'Question',
      maximumMarks: 10,
      expectedAnswer: 'Teacher-entered answer',
      learningOutcome: outcomeId,
    }],
    questionService: {
      context: async () => {
        throw new Error('Assessment question learning outcome must have an active assessment allocation');
      },
      create: async () => {
        createCalls += 1;
        throw new Error('Question creation must not run before learning outcomes are validated.');
      },
    },
  });

  await assert.rejects(
    service.confirmQuestions(assessmentId, examPaperId, teacher),
    /active assessment allocation/
  );
  assert.equal(createCalls, 0);
  assert.equal(savedQuestions.length, 0);
  assert.equal(paper.status, 'ReadyForReview');
  assert.deepEqual(paper.confirmedQuestionIds, []);
});

test('confirmation requires question marks to equal the assessment total', async () => {
  const { service } = createService({
    status: 'ReadyForReview',
    questions: [{
      _id: questionOneId,
      questionNumber: '1',
      questionOrder: 0,
      questionText: 'Question',
      maximumMarks: 4,
      expectedAnswer: 'Teacher-entered answer',
      learningOutcome: outcomeId,
    }],
  });
  await assert.rejects(service.confirmQuestions(assessmentId, examPaperId, teacher), /must equal the assessment total marks/);
});

test('confirmation creates grading questions once and repeated confirmation is idempotent', async () => {
  const firstDraft = {
    _id: questionOneId,
    questionNumber: '2',
    questionOrder: 1,
    questionText: 'Explain gravity.',
    maximumMarks: 5,
    expectedAnswer: 'Gravity attracts matter.',
    learningOutcome: outcomeId,
  };
  const secondDraft = {
    _id: questionTwoId,
    questionNumber: '1',
    questionOrder: 0,
    questionText: 'Define mass.',
    maximumMarks: 5,
    expectedAnswer: 'Mass is a measure of matter.',
    learningOutcome: outcomeId,
  };
  let createCount = 0;
  const { service, paper, savedQuestions } = createService({
    status: 'ReadyForReview',
    questions: [firstDraft, secondDraft],
    questionService: {
      context: async () => {},
      create: async (_user, data) => {
        createCount += 1;
        const result = { ...data, _id: createCount === 1 ? questionTwoId : questionOneId };
        savedQuestions.push(result);
        return result;
      },
    },
  });
  const first = await service.confirmQuestions(assessmentId, examPaperId, teacher);
  const second = await service.confirmQuestions(assessmentId, examPaperId, teacher);
  assert.equal(first.examPaper.status, 'Confirmed');
  assert.equal(first.questions.length, 2);
  assert.equal(second.alreadyConfirmed, true);
  assert.equal(createCount, 2);
  assert.deepEqual(first.questions.map((question) => question.questionNumber), ['1', '2']);
  assert.deepEqual(paper.confirmedQuestionIds, [questionTwoId, questionOneId]);
});

test('exam-paper OCR and upload require an editable assessment status', async () => {
  const { service, paper } = createService();
  paper.status = 'Uploaded';
  service.assessments.findById = async () => ({ ...assessment, status: 'Correcting' });
  await assert.rejects(service.processOCR(assessmentId, examPaperId, teacher), /only available while the assessment is Draft or ReadyForCorrection/);
});

test('assessment cannot enter correction with unconfirmed OCR question drafts', async () => {
  const service = new AssessmentService();
  let saved = false;
  service.assessmentRepository = {
    findById: async () => ({ ...assessment, status: 'ReadyForCorrection' }),
    update: async () => { saved = true; },
  };
  service.classRepository = { findById: async () => classRecord };
  service.examPaperRepository = { findLatestByAssessmentId: async () => ({ status: 'ReadyForReview' }) };
  await assert.rejects(
    service.updateAssessment(assessmentId, teacher, { status: 'Correcting' }),
    /Confirm the reviewed exam-paper questions/
  );
  assert.equal(saved, false);
});

test('assessments without exam-paper drafts retain the existing correction transition', async () => {
  const service = new AssessmentService();
  const updatedAssessment = { ...assessment, status: 'Correcting' };
  service.assessmentRepository = {
    findById: async () => ({ ...assessment, status: 'ReadyForCorrection' }),
    update: async () => updatedAssessment,
  };
  service.classRepository = { findById: async () => classRecord };
  service.examPaperRepository = { findLatestByAssessmentId: async () => null };
  assert.equal(
    await service.updateAssessment(assessmentId, teacher, { status: 'Correcting' }),
    updatedAssessment
  );
});

test('confirmDirectUpload rejects oversized downloaded buffer despite smaller client-reported size', async () => {
  // Create an oversized PDF buffer (20MB + 10 bytes) starting with valid %PDF- header
  const oversizedPdfBuffer = Buffer.alloc(20 * 1024 * 1024 + 10);
  oversizedPdfBuffer.write('%PDF-1.7');

  const mockStorage = {
    readExamPaper: async () => oversizedPdfBuffer,
  };
  const { service } = createService();
  service.storage = mockStorage;

  await assert.rejects(
    service.confirmDirectUpload(assessmentId, teacher, {
      fileName: '123e4567-e89b-12d3-a456-426614174000.pdf',
      originalName: 'test.pdf',
      mimeType: 'application/pdf',
      fileSize: 100, // client claims 100 bytes
    }),
    /cannot exceed 20MB/i
  );
});

test('confirmDirectUpload rejects mismatched signature on downloaded buffer', async () => {
  // Downloaded buffer is a PNG, but client declared application/pdf
  const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

  const mockStorage = {
    readExamPaper: async () => pngBuffer,
  };
  const { service } = createService();
  service.storage = mockStorage;

  await assert.rejects(
    service.confirmDirectUpload(assessmentId, teacher, {
      fileName: '123e4567-e89b-12d3-a456-426614174000.pdf',
      originalName: 'test.pdf',
      mimeType: 'application/pdf',
      fileSize: 100,
    }),
    /content does not match/i
  );
});

test('confirmDirectUpload succeeds with valid buffer and records actual buffer length', async () => {
  const validBuffer = Buffer.from('%PDF-1.7 valid exam content here');

  const mockStorage = {
    readExamPaper: async () => validBuffer,
  };
  const { service } = createService();
  service.storage = mockStorage;

  const result = await service.confirmDirectUpload(assessmentId, teacher, {
    fileName: '123e4567-e89b-12d3-a456-426614174000.pdf',
    originalName: 'test.pdf',
    mimeType: 'application/pdf',
    fileSize: 50,
  });

  assert.equal(result.fileSize, validBuffer.length);
  assert.equal(result.status, 'Uploaded');
});

test('getPaper rejects unauthorized user requesting exam paper', async () => {
  const { service } = createService();
  const unauthorizedUser = { id: '507f1f77bcf86cd799439099', role: 'teacher' };

  await assert.rejects(
    service.getPaper(assessmentId, examPaperId, unauthorizedUser),
    /do not have permission/i
  );
});

test('an exam paper already stored by the upload middleware is not uploaded twice', async () => {
  const uploads = [];
  const service = new AssessmentExamPaperService({
    assessments: { findById: async () => assessment },
    classes: { findById: async () => classRecord },
    examPapers: { create: async (data) => ({ ...data }) },
    storage: {
      isCloud: true,
      uploadExamPaper: async (payload) => {
        uploads.push(payload);
        return { key: `assessment-exams/${payload.fileName}` };
      },
    },
    storageDirectory: '/tmp',
  });

  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    Buffer.alloc(24),
  ]);
  const paper = await service.upload(assessmentId, teacher, {
    filename: '123e4567-e89b-12d3-a456-426614174000.png',
    originalname: 'scan.png',
    mimetype: 'image/png',
    buffer: png,
    size: png.length,
    storageKey: 'assessment-exams/123e4567-e89b-12d3-a456-426614174000.png',
  });

  assert.equal(uploads.length, 0);
  assert.equal(paper.fileName, '123e4567-e89b-12d3-a456-426614174000.png');
  assert.equal(paper.status, 'Uploaded');
});

test('an exam paper the middleware did not store is uploaded once by the service', async () => {
  const uploads = [];
  const service = new AssessmentExamPaperService({
    assessments: { findById: async () => assessment },
    classes: { findById: async () => classRecord },
    examPapers: { create: async (data) => ({ ...data }) },
    storage: {
      isCloud: true,
      uploadExamPaper: async (payload) => {
        uploads.push(payload);
        return { key: `assessment-exams/${payload.fileName}` };
      },
    },
    storageDirectory: '/tmp',
  });

  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    Buffer.alloc(24),
  ]);
  await service.upload(assessmentId, teacher, {
    filename: '123e4567-e89b-12d3-a456-426614174001.png',
    originalname: 'scan.png',
    mimetype: 'image/png',
    buffer: png,
    size: png.length,
  });

  assert.equal(uploads.length, 1);
});

test('deleting an exam paper removes the stored file and its upload record', async () => {
  const removedFiles = [];
  const deletedRows = [];
  const { service, paper } = createService({
    storage: { deleteExamPaper: async (fileName) => { removedFiles.push(fileName); return true; } },
    onDelete: (id) => deletedRows.push(id),
  });

  const result = await service.deletePaper(assessmentId, examPaperId, teacher);

  assert.equal(result.deleted, true);
  assert.deepEqual(removedFiles, [paper.fileName]);
  assert.deepEqual(deletedRows, [examPaperId]);
});

test('a confirmed exam paper and a locked assessment keep their upload', async () => {
  const confirmedRows = [];
  const confirmed = createService({ status: 'Confirmed', onDelete: (id) => confirmedRows.push(id) });
  await assert.rejects(
    confirmed.service.deletePaper(assessmentId, examPaperId, teacher),
    /already saved in the question studio/
  );
  assert.deepEqual(confirmedRows, []);

  const lockedRows = [];
  const locked = createService({ onDelete: (id) => lockedRows.push(id) });
  locked.service.assessments.findById = async () => ({ ...assessment, status: 'Published' });
  await assert.rejects(
    locked.service.deletePaper(assessmentId, examPaperId, teacher),
    /only available while the assessment is Draft or ReadyForCorrection/
  );
  assert.deepEqual(lockedRows, []);
});

test('a storage failure keeps the exam-paper record so the delete can be retried', async () => {
  const deletedRows = [];
  const { service } = createService({
    storage: { deleteExamPaper: async () => { throw new Error('Storage bucket unavailable'); } },
    onDelete: (id) => deletedRows.push(id),
  });

  await assert.rejects(service.deletePaper(assessmentId, examPaperId, teacher), /Storage bucket unavailable/);
  assert.deepEqual(deletedRows, []);
});

test('extracts the five questions of a printed Arabic paper whose markers are wrapped in parentheses', () => {
  const questions = extractExamQuestions([
    'امتحان مادة العلوم',
    '',
    'الصف الأول الإعدادي',
    '',
    'الاسم: .......................................  الفصل: ...................  الدرجة: ١٠',
    '',
    'أجب عن الأسئلة الآتية:',
    '',
    '(١) ما اسم أصغر جزء من العنصر يحتفظ بخصائص ذلك العنصر؟ (٢ درجة)',
    '',
    '............................................................................................................................',
    '',
    '............................................................................................................................',
    '',
    '(٢) ما نوع المخلوط الذي لا يمكن تمييز مكوناته بالعين المجردة؟ (٢ درجة)',
    '',
    '............................................................................................................................',
    '',
    '(٣) ما التحول الطاقي الذي يحدث داخل المصباح الكهربائي أثناء عمله؟ (٢ درجة)',
    '',
    '............................................................................................................................',
    '',
    '(٤) ما اسم القوة التي تعيق حركة الجسم على سطح خشن؟ (٢ درجة)',
    '',
    '............................................................................................................................',
    '',
    '(٥) ما اسم العملية التي يصنع بها النبات غذاءه بالاعتماد على ضوء الشمس؟ (٢ درجة)',
    '',
    '............................................................................................................................',
    '',
    'انتهت الأسئلة',
  ].join('\n'));

  assert.deepEqual(questions.map(({ questionNumber, questionOrder, questionText, maximumMarks }) => ({ questionNumber, questionOrder, questionText, maximumMarks })), [
    { questionNumber: '١', questionOrder: 0, questionText: 'ما اسم أصغر جزء من العنصر يحتفظ بخصائص ذلك العنصر؟', maximumMarks: 2 },
    { questionNumber: '٢', questionOrder: 1, questionText: 'ما نوع المخلوط الذي لا يمكن تمييز مكوناته بالعين المجردة؟', maximumMarks: 2 },
    { questionNumber: '٣', questionOrder: 2, questionText: 'ما التحول الطاقي الذي يحدث داخل المصباح الكهربائي أثناء عمله؟', maximumMarks: 2 },
    { questionNumber: '٤', questionOrder: 3, questionText: 'ما اسم القوة التي تعيق حركة الجسم على سطح خشن؟', maximumMarks: 2 },
    { questionNumber: '٥', questionOrder: 4, questionText: 'ما اسم العملية التي يصنع بها النبات غذاءه بالاعتماد على ضوء الشمس؟', maximumMarks: 2 },
  ]);
});
