import { BadRequestError } from '../core/errors/AppError.js';

export function isNewPublishedPaper(assessment, paper) {
  const publishedAt = assessment.publishedAt || assessment.updatedAt;
  const paperCreatedAt = new Date(paper.createdAt).getTime();
  const publishedTime = new Date(publishedAt).getTime();
  return assessment.status === 'Published' &&
    String(paper.assessment) === String(assessment._id) &&
    paper.correctionStatus === 'Pending' &&
    paper.teacherReviewStatus === 'Pending' &&
    Number.isFinite(paperCreatedAt) &&
    Number.isFinite(publishedTime) &&
    paperCreatedAt > publishedTime;
}

export async function assertNewPublishedPaper(assessment, paper, grades, { allowMatchingPublishedGrade = false } = {}) {
  if (!isNewPublishedPaper(assessment, paper)) {
    throw new BadRequestError('Only a new, ungraded student paper can be processed for a Published assessment');
  }
  const grade = await grades.findExistingGrade(paper.student, assessment._id);
  if (grade && !(allowMatchingPublishedGrade &&
    grade.status === 'Published' &&
    grade.studentPaper?.toString() === paper._id.toString())) {
    throw new BadRequestError('A student paper with an existing grade cannot be processed for a Published assessment');
  }
}
