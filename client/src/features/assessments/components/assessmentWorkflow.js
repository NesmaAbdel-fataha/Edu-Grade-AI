export function getAssessmentWorkflowActions(status) {
  const validStatuses = ['Draft', 'ReadyForCorrection', 'Correcting', 'Reviewed', 'Published', 'Closed'];
  const correctionTransition = {
    Draft: { status: 'ReadyForCorrection', label: 'Ready for Correction' },
    ReadyForCorrection: { status: 'Correcting', label: 'Start Correction' },
    Correcting: { status: 'Reviewed', label: 'Review Assessment Results' },
  }[status] || null;

  return {
    correctionTransition,
    canPublish: status === 'Draft' || status === 'Reviewed',
    canClose: validStatuses.includes(status) && status !== 'Closed',
  };
}
