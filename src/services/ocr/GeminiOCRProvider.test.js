import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { OCRService } from '../OCRService.js';
import { OCRProviderFactory } from './OCRProviderFactory.js';
import { GeminiOCRProvider, OCRProviderError } from './GeminiOCRProvider.js';
import { StructuredQuestionAnswerService } from '../StructuredQuestionAnswerService.js';

async function createImageDirectory(t) {
  const uploadDirectory = await mkdtemp(path.join(os.tmpdir(), 'edugrade-ocr-'));
  t.after(() => rm(uploadDirectory, { recursive: true, force: true }));
  const filename = `paper_${Date.now()}_${Math.floor(Math.random() * 1e9)}.png`;
  const imageBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
  await writeFile(path.join(uploadDirectory, filename), imageBytes);
  return { uploadDirectory, filename, imageBytes };
}

function configureService(provider) {
  const service = new OCRService({ provider });
  const paperId = '507f1f77bcf86cd799439011';
  const assessmentId = '507f1f77bcf86cd799439012';
  const classId = '507f1f77bcf86cd799439013';
  const extractionId = '507f1f77bcf86cd799439014';
  const paper = {
    _id: paperId,
    assessment: assessmentId,
    uploadedImages: ['http://localhost/uploads/papers/paper_1_2.png'],
    ocrStatus: 'Pending',
  };
  const assessment = { _id: assessmentId, class: classId, status: 'Correcting' };
  const state = { paper, extraction: null };

  service.paperRepository = {
    findById: async () => state.paper,
    update: async (_id, data) => Object.assign(state.paper, data),
  };
  service.assessmentRepository = { findById: async () => assessment };
  service.classRepository = { findById: async () => ({ _id: classId }) };
  service.extractionRepository = {
    create: async (data) => {
      state.extraction = { ...data, _id: extractionId };
      return state.extraction;
    },
    update: async (_id, data) => Object.assign(state.extraction, data),
    findByStudentPaperId: async () => state.extraction ? [state.extraction] : [],
  };

  return { service, state, paperId };
}

test('MockOCRProvider remains explicitly selectable', async () => {
  const provider = OCRProviderFactory.getProvider('mock');
  const result = await provider.extract(['http://localhost/uploads/papers/paper_1_2.png']);
  assert.equal(provider.name, 'mock');
  assert.match(result.extractedText, /Mock OCR text/);
});

test('GeminiOCRProvider sends bytes read from the local uploaded image', async (t) => {
  const { uploadDirectory, filename, imageBytes } = await createImageDirectory(t);
  let requestBody;
  const provider = new GeminiOCRProvider({
    apiKey: 'test-key',
    uploadDirectory,
    fetchImpl: async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Question 1: What is shown?\nA student answer.' }] } }],
          usageMetadata: { promptTokenCount: 10 },
        }),
      };
    },
  });

  const result = await provider.extract([`http://127.0.0.1/uploads/papers/${filename}`]);
  const imagePart = requestBody.contents[0].parts.find((part) => part.inline_data);
  assert.equal(imagePart.inline_data.mime_type, 'image/png');
  assert.deepEqual(Buffer.from(imagePart.inline_data.data, 'base64'), imageBytes);
  assert.match(requestBody.systemInstruction.parts[0].text, /Do not answer questions/);
  assert.equal(result.pages[0].text, 'Question 1: What is shown?\nA student answer.');
  assert.equal(result.confidence, undefined);
});

test('OCRService persists successful OCR as Completed', async () => {
  const { service, state, paperId } = configureService({
    name: 'gemini',
    extract: async () => ({
      pages: [{ page: 1, text: 'Question 1: What is shown?\nA student answer.' }],
      extractedText: 'Question 1: What is shown?\nA student answer.',
      metadata: { model: 'test-model' },
    }),
  });

  const extraction = await service.processPaper(paperId, { id: 'teacher', role: 'admin' });
  assert.equal(extraction.status, 'Completed');
  assert.equal(extraction.extractedText, 'Question 1: What is shown?\nA student answer.');
  assert.equal(extraction.processingMetadata.model, 'test-model');
  assert.equal(state.paper.ocrStatus, 'Completed');
});

test('OCRService persists provider failures as Failed without losing the safe error', async () => {
  const providerError = new OCRProviderError(
    'MODEL_UNAVAILABLE',
    'Configured Gemini OCR model "test-model" is unavailable (HTTP 404).',
    404
  );
  const { service, state, paperId } = configureService({
    name: 'gemini',
    extract: async () => {
      throw providerError;
    },
  });

  await assert.rejects(
    service.processPaper(paperId, { id: 'teacher', role: 'admin' }),
    /OCR processing failed/
  );
  assert.equal(state.extraction.status, 'Failed');
  assert.match(state.extraction.error, /HTTP 404/);
  assert.equal(state.paper.ocrStatus, 'Failed');
});

test('GeminiOCRProvider rejects empty transcription responses', async (t) => {
  const { uploadDirectory, filename } = await createImageDirectory(t);
  const provider = new GeminiOCRProvider({
    apiKey: 'test-key',
    uploadDirectory,
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '  ' }] } }] }),
    }),
  });

  await assert.rejects(
    provider.extract([`http://127.0.0.1/uploads/papers/${filename}`]),
    { code: 'EMPTY_RESPONSE' }
  );
});

test('GeminiOCRProvider reports missing credentials without making a request', async (t) => {
  const { uploadDirectory, filename } = await createImageDirectory(t);
  let requestSent = false;
  const provider = new GeminiOCRProvider({
    apiKey: '',
    uploadDirectory,
    fetchImpl: async () => {
      requestSent = true;
      throw new Error('A request must not be sent without credentials.');
    },
  });

  await assert.rejects(
    provider.extract([`http://127.0.0.1/uploads/papers/${filename}`]),
    { code: 'CONFIGURATION_ERROR' }
  );
  assert.equal(requestSent, false);
});

test('GeminiOCRProvider reports an unavailable model with the provider HTTP status', async (t) => {
  const { uploadDirectory, filename } = await createImageDirectory(t);
  const provider = new GeminiOCRProvider({
    apiKey: 'test-key',
    model: 'unavailable-model',
    uploadDirectory,
    fetchImpl: async () => ({
      ok: false,
      status: 404,
      json: async () => ({ error: { message: 'model not found' } }),
    }),
  });

  await assert.rejects(
    provider.extract([`http://127.0.0.1/uploads/papers/${filename}`]),
    (error) => error.code === 'MODEL_UNAVAILABLE' && error.status === 404 && /HTTP 404/.test(error.message)
  );
});

test('GeminiOCRProvider identifies invalid credentials from Gemini HTTP 400 responses', async (t) => {
  const { uploadDirectory, filename } = await createImageDirectory(t);
  const provider = new GeminiOCRProvider({
    apiKey: 'test-key',
    uploadDirectory,
    fetchImpl: async () => ({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: 'API key not valid.' } }),
    }),
  });

  await assert.rejects(
    provider.extract([`http://127.0.0.1/uploads/papers/${filename}`]),
    (error) => error.code === 'AUTHENTICATION_ERROR' && error.status === 400
  );
});

test('segmentation still extracts question markers and answer text from OCR transcription', async () => {
  const service = Object.create(StructuredQuestionAnswerService.prototype);
  const segmented = [];
  Object.assign(service, {
    assertId: () => {},
    papers: { findById: async () => ({ _id: 'paper', assessment: 'assessment', student: 'student' }) },
    ocr: {
      findByStudentPaperId: async () => [{
        _id: 'ocr',
        status: 'Completed',
        extractedText: [
          'Question 1: What is two plus two?',
          'Four.',
          'Question 2: Name a primary color.',
          'Blue.',
        ].join('\n'),
      }],
    },
    repo: { findByOCRExtractionId: async () => [] },
    assessmentQuestions: {
      findByAssessmentId: async () => [
        { questionNumber: '1' },
        { questionNumber: '2' },
      ],
    },
    context: async () => {},
    create: async (_user, data) => {
      segmented.push(data);
      return data;
    },
  });

  const result = await service.segment('paper-id', { role: 'admin' });
  assert.equal(result.length, 2);
  assert.equal(segmented[0].questionNumber, '1');
  assert.equal(segmented[0].questionText, 'What is two plus two?');
  assert.equal(segmented[0].answerText, 'Four.');
  assert.equal(segmented[1].questionNumber, '2');
  assert.equal(segmented[1].answerText, 'Blue.');
});

test('GeminiOCRProvider retries a transient overload instead of failing the paper', async (t) => {
  const { uploadDirectory, filename } = await createImageDirectory(t);
  const seen = [];
  const provider = new GeminiOCRProvider({
    apiKey: 'test-key',
    uploadDirectory,
    retryBaseDelayMs: 1,
    fetchImpl: async () => {
      seen.push('attempt');
      if (seen.length < 3) {
        return { ok: false, status: 503, json: async () => ({ error: { message: 'The model is overloaded.' } }) };
      }
      return {
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: 'سؤال ١: ما اسم العنصر؟\nالذرة' }] } }] }),
      };
    },
  });

  const result = await provider.extract([`http://127.0.0.1/uploads/papers/${filename}`]);
  assert.equal(seen.length, 3);
  assert.match(result.extractedText, /الذرة/);
});

test('GeminiOCRProvider says plainly when retries are exhausted', async (t) => {
  const { uploadDirectory, filename } = await createImageDirectory(t);
  let attempts = 0;
  const provider = new GeminiOCRProvider({
    apiKey: 'test-key',
    uploadDirectory,
    retryBaseDelayMs: 1,
    fetchImpl: async () => {
      attempts += 1;
      return { ok: false, status: 503, json: async () => ({ error: { message: 'The model is overloaded.' } }) };
    },
  });

  await assert.rejects(
    provider.extract([`http://127.0.0.1/uploads/papers/${filename}`]),
    /Gemini OCR service failed \(HTTP 503\) after 3 attempts/
  );
  assert.equal(attempts, 3);
});
