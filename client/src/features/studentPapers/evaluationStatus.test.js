import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveEvaluationStatus } from './evaluationStatus.js';

test('a graded paper shows the grade status, not Pending', () => {
  assert.equal(deriveEvaluationStatus({ grade: { status: 'Graded' } }), 'Graded');
  assert.equal(deriveEvaluationStatus({ grade: { status: 'Published' } }), 'Published');
});

test('evaluations without a grade show progress', () => {
  assert.equal(deriveEvaluationStatus({ evaluations: [{ status: 'Proposed' }] }), 'In Progress');
  assert.equal(deriveEvaluationStatus({ evaluations: [{ status: 'Approved' }] }), 'Approved');
  assert.equal(
    deriveEvaluationStatus({ evaluations: [{ status: 'Approved' }, { status: 'Processing' }] }),
    'Approved'
  );
});

test('a paper with nothing evaluated shows Pending', () => {
  assert.equal(deriveEvaluationStatus(), 'Pending');
  assert.equal(deriveEvaluationStatus({ grade: null, evaluations: [] }), 'Pending');
});
