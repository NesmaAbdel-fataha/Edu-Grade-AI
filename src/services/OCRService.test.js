import assert from 'node:assert/strict';
import test from 'node:test';
import { OCRService } from './OCRService.js';

const ids = {
  paper: '64b000000000000000000101',
  assessment: '64b000000000000000000102',
  student: '64b000000000000000000103',
  teacher: '64b000000000000000000104',
};

function createOCRService({ status = 'Published', grade = null, owner = ids.teacher } = {}) {
  const service = Object.create(OCRService.prototype);
  const paper = {
    _id: ids.paper,
    assessment: ids.assessment,
    student: ids.student,
    uploadedImages: ['paper-image'],
    ocrStatus: 'Pending',
    correctionStatus: 'Pending',
    teacherReviewStatus: 'Pending',
    createdAt: new Date('2026-10-19T10:00:00Z'),
  };
  const assessment = {
    _id: ids.assessment,
    class: 'class-id',
    status,
    publishedAt: new Date('2026-10-19T09:00:00Z'),
    updatedAt: new Date('2026-10-19T09:00:00Z'),
  };
  let processed = 0;
  let extractionPayload;
  Object.assign(service, {
    provider: {
      name: 'test-provider',
      extract: async () => {
        processed += 1;
        return { pages: [], extractedText: 'student answer', confidence: 0.9, metadata: {} };
      },
    },
    extractionRepository: {
      create: async (data) => {
        extractionPayload = data;
        return { _id: 'extraction-id', ...data };
      },
      update: async (id, data) => ({ _id: id, ...extractionPayload, ...data }),
    },
    paperRepository: {
      findById: async () => paper,
      update: async (id, data) => Object.assign(paper, data),
    },
    assessmentRepository: { findById: async () => assessment },
    classRepository: { findById: async () => ({ teacher: owner }) },
    gradeRepository: { findExistingGrade: async () => grade },
  });
  return { service, paper, getProcessed: () => processed, getExtractionPayload: () => extractionPayload };
}

test('OCR processes a new student paper for a Published assessment without changing assessment status', async () => {
  const { service, paper, getProcessed, getExtractionPayload } = createOCRService();

  const extraction = await service.processPaper(ids.paper, { role: 'admin', id: 'admin-id' });

  assert.equal(getProcessed(), 1);
  assert.equal(extraction.studentPaper, ids.paper);
  assert.equal(getExtractionPayload().studentPaper, ids.paper);
  assert.equal(paper.ocrStatus, 'Completed');
});

test('OCR leaves an existing grade and paper unchanged when a Published paper is not new', async () => {
  const existingGrade = { _id: 'old-grade', status: 'Published' };
  const { service, paper, getProcessed } = createOCRService({ grade: existingGrade });

  await assert.rejects(
    service.processPaper(ids.paper, { role: 'admin', id: 'admin-id' }),
    /existing grade/
  );

  assert.equal(getProcessed(), 0);
  assert.equal(paper.ocrStatus, 'Pending');
  assert.equal(existingGrade.status, 'Published');
});

test('OCR cannot process a paper created before the assessment was published', async () => {
  const { service, paper, getProcessed } = createOCRService();
  paper.createdAt = new Date('2026-10-19T08:00:00Z');

  await assert.rejects(
    service.processPaper(ids.paper, { role: 'admin', id: 'admin-id' }),
    /Only a new, ungraded student paper/
  );

  assert.equal(getProcessed(), 0);
  assert.equal(paper.ocrStatus, 'Pending');
});

test('OCR still blocks invalid assessment states and unauthorized teachers', async () => {
  const draftPaper = createOCRService({ status: 'Draft' });
  await assert.rejects(
    draftPaper.service.processPaper(ids.paper, { role: 'admin', id: 'admin-id' }),
    /ReadyForCorrection or Correcting/
  );
  assert.equal(draftPaper.getProcessed(), 0);

  const unauthorized = createOCRService({ owner: 'another-teacher' });
  await assert.rejects(
    unauthorized.service.processPaper(ids.paper, { role: 'teacher', id: ids.teacher }),
    /do not have permission/
  );
  assert.equal(unauthorized.getProcessed(), 0);
});
