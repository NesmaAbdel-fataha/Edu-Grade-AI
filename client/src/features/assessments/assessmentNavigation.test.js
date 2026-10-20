import assert from 'node:assert/strict';
import test from 'node:test';
import { getAssessmentQuestionStudioPath } from './assessmentNavigation.js';

test('confirmation navigation targets the existing assessment Question Studio route', () => {
  assert.equal(
    getAssessmentQuestionStudioPath('assessment-123'),
    '/assessments/assessment-123/questions'
  );
});
