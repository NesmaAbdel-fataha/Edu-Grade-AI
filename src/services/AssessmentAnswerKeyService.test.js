import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AssessmentAnswerKeyService, extractAnswerKeyDrafts } from './AssessmentAnswerKeyService.js';

const assessmentId = '507f1f77bcf86cd799439011';
const keyId = '507f1f77bcf86cd799439012';
const classId = '507f1f77bcf86cd799439013';
const questionOneId = '507f1f77bcf86cd799439014';
const questionTwoId = '507f1f77bcf86cd799439015';
const user = { id: '507f1f77bcf86cd799439016', role: 'teacher' };
const questions = [
  { _id: questionOneId, questionNumber: 'Q1', expectedAnswer: 'Previously authored one' },
  { _id: questionTwoId, questionNumber: '2', expectedAnswer: 'Previously authored two' },
];
const assessment = { _id: assessmentId, class: classId, status: 'Correcting' };
const classRecord = { _id: classId, teacher: { toString: () => user.id } };

function setup({
  answers = [],
  failQuestionUpdate = null,
  ocrError = null,
  extractedText = 'Question 1: First official answer.\n2) Second official answer.',
  storage,
  onDelete,
  assessmentStatus = 'Correcting',
} = {}) {
  const answerKey = {
    _id: keyId,
    assessment: assessmentId,
    fileName: '123e4567-e89b-12d3-a456-426614174000.pdf',
    mimeType: 'application/pdf',
    status: 'Uploaded',
    answers,
  };
  const records = questions.map((question) => ({ ...question }));
  let injectedFailureUsed = false;
  const service = new AssessmentAnswerKeyService({
    assessments: { findById: async () => ({ ...assessment, status: assessmentStatus }) },
    classes: { findById: async () => classRecord },
    answerKeys: {
      create: async (data) => Object.assign(answerKey, data),
      findLatestByAssessmentId: async () => answerKey,
      findByAssessmentAndId: async () => answerKey,
      findById: async () => answerKey,
      update: async (_id, data) => Object.assign(answerKey, data),
      delete: async (id) => {
        if (onDelete) onDelete(id);
        return answerKey;
      },
    },
    questions: {
      findByAssessmentId: async () => records,
      update: async (id, data) => {
        if (failQuestionUpdate === id && !injectedFailureUsed) {
          injectedFailureUsed = true;
          throw new Error('Injected question write failure');
        }
        const question = records.find((item) => item._id === id);
        Object.assign(question, data);
        return question;
      },
    },
    provider: { extractDocument: async ({ purpose }) => {
      assert.equal(purpose, 'answer-key');
      if (ocrError) throw ocrError;
      return { extractedText, pages: [] };
    } },
    storageDirectory: os.tmpdir(),
    connection: null,
    ...(storage ? { storage } : {}),
  });
  return { service, answerKey, records };
}

test('extracts numbered answer text in order, preserving continuations and Arabic-Indic digits', () => {
  assert.deepEqual(extractAnswerKeyDrafts([
    'Question 2: Second answer',
    'continued on the next line',
    'Q1) First answer',
    '٥. Fifth answer',
  ].join('\n')), [
    { questionNumber: '2', answerText: 'Second answer\ncontinued on the next line' },
    { questionNumber: '1', answerText: 'First answer' },
    { questionNumber: '٥', answerText: 'Fifth answer' },
  ]);
});

test('answer-key OCR keeps the transcription when nothing parses', async () => {
  const { service, answerKey } = setup();
  service.provider = { extractDocument: async () => ({ extractedText: '[unreadable]', pages: [] }) };
  await assert.rejects(service.processOCR(assessmentId, keyId, user), /no numbered answers/i);
  assert.equal(answerKey.status, 'Failed');
  assert.equal(answerKey.extractedText, '[unreadable]');
});

test('validates answer-key upload metadata and teacher ownership', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'answer-key-upload-'));
  const filePath = path.join(directory, 'source.pdf');
  await writeFile(filePath, '%PDF-1.7\n');
  const { service } = setup();
  try {
    const uploaded = await service.upload(assessmentId, user, {
      path: filePath,
      filename: '123e4567-e89b-12d3-a456-426614174000.pdf',
      originalname: 'official.pdf',
      mimetype: 'application/pdf',
      size: 9,
    });
    assert.equal(uploaded.status, 'Uploaded');
    await assert.rejects(
      service.upload(assessmentId, user, {
        path: filePath,
        filename: '123e4567-e89b-12d3-a456-426614174000.pdf',
        originalname: 'wrong.exe',
        mimetype: 'application/octet-stream',
        size: 9,
      }),
      /must be a PDF, JPEG, PNG, or WEBP/
    );
    await assert.rejects(
      service.assessmentContext(assessmentId, { ...user, id: '507f1f77bcf86cd799439099' }),
      /do not have permission/
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('OCR matches drafts to authored questions and edits remain drafts until approval', async () => {
  const { service, answerKey, records } = setup();
  await service.processOCR(assessmentId, keyId, user);
  assert.equal(answerKey.status, 'ReadyForReview');
  assert.deepEqual(answerKey.answers.map(({ questionNumber, matchStatus }) => [questionNumber, matchStatus]), [
    ['1', 'Matched'],
    ['2', 'Matched'],
  ]);
  assert.deepEqual(records.map((question) => question.expectedAnswer), [
    'Previously authored one',
    'Previously authored two',
  ]);

  await service.updateDraftAnswers(assessmentId, keyId, user, [
    { questionNumber: 'Q1', answerText: 'Teacher corrected first answer' },
    { questionNumber: '2', answerText: 'Teacher corrected second answer' },
  ]);
  assert.deepEqual(records.map((question) => question.expectedAnswer), [
    'Previously authored one',
    'Previously authored two',
  ]);

  const result = await service.approve(assessmentId, keyId, user);
  assert.equal(result.answerKey.status, 'Approved');
  assert.equal(result.answerKey.approvedBy, user.id);
  assert.ok(result.answerKey.approvedAt instanceof Date);
  assert.deepEqual(records.map((question) => question.expectedAnswer), [
    'Teacher corrected first answer',
    'Teacher corrected second answer',
  ]);
});

test('OCR provider failures are recorded as retryable answer-key failures', async () => {
  const { service, answerKey } = setup({ ocrError: new Error('OCR service unavailable') });
  await assert.rejects(service.processOCR(assessmentId, keyId, user), /OCR service unavailable/);
  assert.equal(answerKey.status, 'Failed');
  assert.match(answerKey.error, /OCR service unavailable/);
});

test('unmatched, duplicate, missing, and unreadable drafts block approval without changing authored answers', async () => {
  const { service, answerKey, records } = setup({
    answers: [
      { questionNumber: '99', answerText: 'Unmatched answer' },
      { questionNumber: '1', answerText: '[unreadable]' },
    ],
  });
  answerKey.status = 'ReadyForReview';
  const before = records.map((question) => question.expectedAnswer);
  await assert.rejects(service.approve(assessmentId, keyId, user), /Resolve all unmatched, ambiguous, missing, or unreadable answers/);
  assert.deepEqual(records.map((question) => question.expectedAnswer), before);
  assert.equal(answerKey.status, 'ReadyForReview');

  const duplicates = service.reconcileAnswers([
    { questionNumber: 'Q1', answerText: 'First' },
    { questionNumber: '1', answerText: 'Duplicate' },
  ], questions);
  assert.ok(duplicates.some((draft) => draft.matchStatus === 'Ambiguous'));
});

test('failed canonical update rolls earlier question writes back', async () => {
  const { service, answerKey, records } = setup({
    answers: [
      { questionNumber: '1', answerText: 'New one', assessmentQuestion: questionOneId, matchStatus: 'Matched' },
      { questionNumber: '2', answerText: 'New two', assessmentQuestion: questionTwoId, matchStatus: 'Matched' },
    ],
    failQuestionUpdate: questionTwoId,
  });
  answerKey.status = 'ReadyForReview';
  await assert.rejects(service.approve(assessmentId, keyId, user), /Injected question write failure/);
  assert.deepEqual(records.map((question) => question.expectedAnswer), [
    'Previously authored one',
    'Previously authored two',
  ]);
  assert.equal(answerKey.status, 'ReadyForReview');
});

test('deleting an answer key removes the stored file and its upload record', async () => {
  const removedFiles = [];
  const deletedRows = [];
  const { service, answerKey } = setup({
    storage: { deleteAnswerKey: async (fileName) => { removedFiles.push(fileName); return true; } },
    onDelete: (id) => deletedRows.push(id),
  });

  const result = await service.deleteKey(assessmentId, keyId, user);

  assert.equal(result.deleted, true);
  assert.deepEqual(removedFiles, [answerKey.fileName]);
  assert.deepEqual(deletedRows, [keyId]);
});

test('an approved answer key keeps its upload because its answers are already applied', async () => {
  const deletedRows = [];
  const { service } = setup({ onDelete: (id) => deletedRows.push(id) });
  service.answerKeys.findByAssessmentAndId = async () => ({ _id: keyId, fileName: '123e4567-e89b-12d3-a456-426614174000.pdf', status: 'Approved' });

  await assert.rejects(service.deleteKey(assessmentId, keyId, user), /approved and its answers/);
  assert.deepEqual(deletedRows, []);
});

test('a storage failure keeps the answer-key record so the delete can be retried', async () => {
  const deletedRows = [];
  const { service } = setup({
    storage: { deleteAnswerKey: async () => { throw new Error('Storage bucket unavailable'); } },
    onDelete: (id) => deletedRows.push(id),
  });

  await assert.rejects(service.deleteKey(assessmentId, keyId, user), /Storage bucket unavailable/);
  assert.deepEqual(deletedRows, []);
});

test('extracts the five answers of a printed Arabic answer key whose markers are wrapped in parentheses', () => {
  assert.deepEqual(extractAnswerKeyDrafts([
    'نموذج الإجابة — مادة العلوم',
    '',
    'الصف الأول الإعدادي',
    '',
    'عدد الأسئلة: ٥    الدرجة الكلية: ١٠',
    '',
    'الإجابات النموذجية للأسئلة:',
    '',
    '(١) الذرة. (٢ درجة)',
    '',
    '(٢) المخلوط المتجانس (المحلول). (٢ درجة)',
    '',
    '(٣) تتحول الطاقة الكهربائية إلى طاقة ضوئية وحرارة. (٢ درجة)',
    '',
    '(٤) قوة الاحتكاك. (٢ درجة)',
    '',
    '(٥) عملية البناء الضوئي. (٢ درجة)',
    '',
    'انتهى نموذج الإجابة',
  ].join('\n')), [
    { questionNumber: '١', answerText: 'الذرة.' },
    { questionNumber: '٢', answerText: 'المخلوط المتجانس (المحلول).' },
    { questionNumber: '٣', answerText: 'تتحول الطاقة الكهربائية إلى طاقة ضوئية وحرارة.' },
    { questionNumber: '٤', answerText: 'قوة الاحتكاك.' },
    { questionNumber: '٥', answerText: 'عملية البناء الضوئي.' },
  ]);
});
