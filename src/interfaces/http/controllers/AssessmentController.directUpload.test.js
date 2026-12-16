import assert from 'node:assert/strict';
import test from 'node:test';
import assessmentController from './AssessmentController.js';
import assessmentExamPaperService from '../../../services/AssessmentExamPaperService.js';
import answerKeyController from './AssessmentAnswerKeyController.js';
import answerKeyService from '../../../services/AssessmentAnswerKeyService.js';

function fakeResponse() {
  return {
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

const request = {
  params: { id: '507f1f77bcf86cd799439011' },
  user: { id: '507f1f77bcf86cd799439017', role: 'teacher' },
  body: { originalname: 'exam.png', mimetype: 'image/png', size: 1024 },
};

test('getExamPaperDirectUploadUrl answers with the signed upload details', async () => {
  const original = assessmentExamPaperService.getDirectUploadUrl;
  const seen = [];
  assessmentExamPaperService.getDirectUploadUrl = async (id, user, body) => {
    seen.push({ id, user, body });
    return { directUpload: true, uploadUrl: 'https://storage.example/upload/x', fileName: 'x.png' };
  };
  try {
    const res = fakeResponse();
    let passed = null;
    await assessmentController.getExamPaperDirectUploadUrl(request, res, (error) => { passed = error; });
    assert.equal(passed, null);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, 'success');
    assert.equal(res.body.data.directUpload, true);
    assert.equal(seen[0].id, request.params.id);
    assert.deepEqual(seen[0].body, request.body);
  } finally {
    assessmentExamPaperService.getDirectUploadUrl = original;
  }
});

test('confirmExamPaperDirectUpload records the paper and answers 201', async () => {
  const original = assessmentExamPaperService.confirmDirectUpload;
  assessmentExamPaperService.confirmDirectUpload = async () => ({ _id: '507f1f77bcf86cd799439018', status: 'Uploaded' });
  try {
    const res = fakeResponse();
    let passed = null;
    await assessmentController.confirmExamPaperDirectUpload(request, res, (error) => { passed = error; });
    assert.equal(passed, null);
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.data.examPaper.status, 'Uploaded');
  } finally {
    assessmentExamPaperService.confirmDirectUpload = original;
  }
});

test('answer key direct upload handlers answer in the same shape', async () => {
  const originalUrl = answerKeyService.getDirectUploadUrl;
  const originalConfirm = answerKeyService.confirmDirectUpload;
  answerKeyService.getDirectUploadUrl = async () => ({ directUpload: false });
  answerKeyService.confirmDirectUpload = async () => ({ _id: '507f1f77bcf86cd799439019', status: 'Uploaded' });
  try {
    const urlRes = fakeResponse();
    let passed = null;
    await answerKeyController.getDirectUploadUrl(request, urlRes, (error) => { passed = error; });
    assert.equal(passed, null);
    assert.equal(urlRes.statusCode, 200);
    assert.equal(urlRes.body.data.directUpload, false);

    const confirmRes = fakeResponse();
    await answerKeyController.confirmDirectUpload(request, confirmRes, (error) => { passed = error; });
    assert.equal(passed, null);
    assert.equal(confirmRes.statusCode, 201);
    assert.equal(confirmRes.body.data.answerKey.status, 'Uploaded');
  } finally {
    answerKeyService.getDirectUploadUrl = originalUrl;
    answerKeyService.confirmDirectUpload = originalConfirm;
  }
});

test('a service failure reaches next so the error handler owns the response', async () => {
  const original = assessmentExamPaperService.getDirectUploadUrl;
  const boom = new Error('boom');
  assessmentExamPaperService.getDirectUploadUrl = async () => { throw boom; };
  try {
    const res = fakeResponse();
    let passed = null;
    await assessmentController.getExamPaperDirectUploadUrl(request, res, (error) => { passed = error; });
    assert.equal(passed, boom);
    assert.equal(res.body, null);
  } finally {
    assessmentExamPaperService.getDirectUploadUrl = original;
  }
});
