import assert from 'node:assert/strict';
import test from 'node:test';
import { FINAL_GRADE_STATUSES, ReportService } from './ReportService.js';

test('final grade reports include Reviewed and Published, but not Graded', async () => {
  assert.deepEqual(FINAL_GRADE_STATUSES, ['Reviewed', 'Published']);
  let query;
  const service = Object.create(ReportService.prototype);
  service.gradeRepository = {
    find: async (filter) => {
      query = filter;
      return [];
    },
  };
  await service.getFinalGrades(['assessment-id'], ['student-id']);
  assert.deepEqual(query.status, { $in: ['Reviewed', 'Published'] });
});
