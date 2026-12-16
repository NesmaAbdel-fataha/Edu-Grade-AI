const FINAL_GRADE_STATUSES = ['Graded', 'Reviewed', 'Published'];
const WORKED_EVALUATION_STATUSES = ['Pending', 'Processing', 'Proposed', 'Failed'];

/**
 * Derive the "Evaluation" chip on the paper review screen.
 *
 * The paper's correctionStatus field is not maintained after a grade is
 * applied, so the chip is derived from what actually happened: the grade
 * document for this paper, then the current evaluations of its structured
 * answers.
 */
export function deriveEvaluationStatus({ grade, evaluations } = {}) {
  const gradeStatus = typeof grade === 'string' ? grade : grade?.status;
  if (gradeStatus && FINAL_GRADE_STATUSES.includes(gradeStatus)) return gradeStatus;

  const current = (evaluations || []).filter(Boolean);

  if (current.some((evaluation) => evaluation.status === 'Approved')) return 'Approved';
  if (current.some((evaluation) => WORKED_EVALUATION_STATUSES.includes(evaluation.status))) {
    return 'In Progress';
  }

  return 'Pending';
}
