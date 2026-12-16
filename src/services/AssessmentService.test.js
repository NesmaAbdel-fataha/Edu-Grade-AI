import assert from 'node:assert/strict';
import test from 'node:test';
import { AssessmentService } from './AssessmentService.js';

const assessmentId = '64b000000000000000000151';
const teacherId = '64b000000000000000000152';
const classId = '64b000000000000000000153';

function createService(assessment) {
  const service = Object.create(AssessmentService.prototype);
  const updates = [];
  Object.assign(service, {
    assessmentRepository: {
      findById: async () => assessment,
      update: async (id, data) => {
        updates.push({ id, data });
        return { ...assessment, ...data };
      },
    },
    classRepository: { findById: async () => ({ teacher: teacherId }) },
    examPaperRepository: { findLatestByAssessmentId: async () => null },
  });
  return { service, updates };
}

test('publishing records the publication timestamp without changing the status lifecycle', async () => {
  const { service, updates } = createService({
    _id: assessmentId,
    class: classId,
    status: 'Reviewed',
  });

  const published = await service.publishAssessment(assessmentId, { id: teacherId, role: 'teacher' });

  assert.equal(published.status, 'Published');
  assert.ok(published.publishedAt instanceof Date);
  assert.equal(updates.length, 1);
});

test('Published assessment cannot transition backward to Correcting', async () => {
  const { service, updates } = createService({
    _id: assessmentId,
    class: classId,
    status: 'Published',
    updatedAt: new Date('2026-10-19T09:00:00Z'),
  });

  await assert.rejects(
    service.updateAssessment(assessmentId, { id: teacherId, role: 'teacher' }, { status: 'Correcting' }),
    /Invalid status transition/
  );
  assert.equal(updates.length, 0);
});

test('legacy Published assessments preserve their existing publication-time fallback on edits', async () => {
  const publishedAt = new Date('2026-10-19T09:00:00Z');
  const { service } = createService({
    _id: assessmentId,
    class: classId,
    status: 'Published',
    updatedAt: publishedAt,
  });

  const updated = await service.updateAssessment(
    assessmentId,
    { id: teacherId, role: 'teacher' },
    { title: 'Updated title' }
  );

  assert.equal(updated.publishedAt, publishedAt);
});

function createDeleteService({ storage } = {}) {
  const service = Object.create(AssessmentService.prototype);
  const removedFiles = [];
  const removedRows = [];
  let softDeleted = false;
  Object.assign(service, {
    assessmentRepository: {
      findById: async () => ({ _id: assessmentId, class: classId, status: 'Draft' }),
      softDelete: async () => { softDeleted = true; },
    },
    classRepository: { findById: async () => ({ teacher: teacherId }) },
    examPaperRepository: {
      find: async () => [{ _id: 'paper-1', fileName: 'paper-one.pdf' }],
      delete: async (id) => { removedRows.push(id); },
    },
    answerKeyRepository: {
      find: async () => [{ _id: 'key-1', fileName: 'key-one.pdf' }],
      delete: async (id) => { removedRows.push(id); },
    },
    storage: storage || {
      deleteExamPaper: async (fileName) => { removedFiles.push(fileName); return true; },
      deleteAnswerKey: async (fileName) => { removedFiles.push(fileName); return true; },
    },
  });
  return { service, removedFiles, removedRows, wasSoftDeleted: () => softDeleted };
}

test('deleting an assessment removes its exam paper and answer key uploads', async () => {
  const { service, removedFiles, removedRows, wasSoftDeleted } = createDeleteService();

  await service.deleteAssessment(assessmentId, { id: teacherId, role: 'teacher' });

  assert.deepEqual(removedFiles, ['paper-one.pdf', 'key-one.pdf']);
  assert.deepEqual(removedRows, ['paper-1', 'key-1']);
  assert.equal(wasSoftDeleted(), true);
});

test('a storage failure during assessment delete still removes the upload records', async () => {
  const { service, removedRows } = createDeleteService({
    storage: {
      deleteExamPaper: async () => { throw new Error('Storage bucket unavailable'); },
      deleteAnswerKey: async () => { throw new Error('Storage bucket unavailable'); },
    },
  });

  await service.deleteAssessment(assessmentId, { id: teacherId, role: 'teacher' });

  assert.deepEqual(removedRows, ['paper-1', 'key-1']);
});
