import assert from 'node:assert/strict';
import test from 'node:test';
import { StudentPaperService } from './StudentPaperService.js';

const ids = {
  assessment: '64b000000000000000000131',
  student: '64b000000000000000000132',
  class: '64b000000000000000000133',
  teacher: '64b000000000000000000134',
};

function createPaperService(status = 'Published', teacherId = ids.teacher) {
  const service = Object.create(StudentPaperService.prototype);
  const created = [];
  Object.assign(service, {
    assessmentRepository: {
      findById: async () => ({ _id: ids.assessment, class: ids.class, status }),
    },
    studentRepository: {
      findById: async () => ({ _id: ids.student, class: ids.class }),
    },
    classRepository: {
      findById: async () => ({ teacher: teacherId }),
    },
    studentPaperRepository: {
      findSpecificPaper: async () => null,
      create: async (data) => {
        created.push(data);
        return data;
      },
    },
  });
  return { service, created };
}

test('a new paper can be added to a Published assessment without changing its status', async () => {
  const { service, created } = createPaperService();

  const paper = await service.createPaper(
    { role: 'teacher', id: ids.teacher },
    { student: ids.student, assessment: ids.assessment, uploadedImages: ['new-scan'] }
  );

  assert.equal(paper.ocrStatus, 'Pending');
  assert.equal(paper.correctionStatus, 'Pending');
  assert.equal(paper.teacherReviewStatus, 'Pending');
  assert.equal(created.length, 1);
});

test('paper upload still blocks closed assessments and unauthorized teachers', async () => {
  const closed = createPaperService('Closed');
  await assert.rejects(
    closed.service.createPaper(
      { role: 'teacher', id: ids.teacher },
      { student: ids.student, assessment: ids.assessment, uploadedImages: ['scan'] }
    ),
    /closed assessment/
  );
  assert.equal(closed.created.length, 0);

  const unauthorized = createPaperService('Published', 'another-teacher');
  await assert.rejects(
    unauthorized.service.createPaper(
      { role: 'teacher', id: ids.teacher },
      { student: ids.student, assessment: ids.assessment, uploadedImages: ['scan'] }
    ),
    /do not have permission/
  );
  assert.equal(unauthorized.created.length, 0);
});
