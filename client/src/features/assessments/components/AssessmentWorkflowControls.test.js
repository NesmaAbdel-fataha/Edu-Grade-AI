import assert from 'node:assert/strict';
import test from 'node:test';
import { getAssessmentWorkflowActions } from './assessmentWorkflow.js';

test('assessment workflow controls expose only supported transitions', () => {
  assert.deepEqual(getAssessmentWorkflowActions('Draft'), {
    correctionTransition: { status: 'ReadyForCorrection', label: 'Ready for Correction' },
    canPublish: true,
    canClose: true,
  });
  assert.deepEqual(getAssessmentWorkflowActions('ReadyForCorrection'), {
    correctionTransition: { status: 'Correcting', label: 'Start Correction' },
    canPublish: false,
    canClose: true,
  });
  assert.deepEqual(getAssessmentWorkflowActions('Correcting'), {
    correctionTransition: { status: 'Reviewed', label: 'Review Assessment Results' },
    canPublish: false,
    canClose: true,
  });
  assert.deepEqual(getAssessmentWorkflowActions('Reviewed'), {
    correctionTransition: null,
    canPublish: true,
    canClose: true,
  });
  assert.deepEqual(getAssessmentWorkflowActions('Published'), {
    correctionTransition: null,
    canPublish: false,
    canClose: true,
  });
  assert.deepEqual(getAssessmentWorkflowActions('Closed'), {
    correctionTransition: null,
    canPublish: false,
    canClose: false,
  });
  assert.deepEqual(getAssessmentWorkflowActions('Unknown'), {
    correctionTransition: null,
    canPublish: false,
    canClose: false,
  });
});
