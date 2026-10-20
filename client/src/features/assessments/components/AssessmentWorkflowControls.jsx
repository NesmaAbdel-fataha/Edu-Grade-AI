import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileCheck, Lock, Send } from 'lucide-react';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import Modal from '../../../components/ui/Modal';
import StatusBadge from '../../../components/ui/StatusBadge';
import { assessmentsApi } from '../../../api/assessments.api';
import { useLocale } from '../../../i18n/LocaleProvider';
import { getAssessmentWorkflowActions } from './assessmentWorkflow';

export default function AssessmentWorkflowControls({ assessment, studentPaperId }) {
  const queryClient = useQueryClient();
  const { t } = useLocale();
  const [confirmation, setConfirmation] = useState(null);
  const [actionError, setActionError] = useState(null);
  const assessmentId = assessment?._id || assessment?.id;
  const { correctionTransition, canPublish, canClose } =
    getAssessmentWorkflowActions(assessment?.status);
  const localizeStatus = (status) => t(status === 'ReadyForCorrection' ? 'Ready for Correction' : status || '');
  const dismissConfirmation = () => {
    setConfirmation(null);
    setActionError(null);
  };

  const mutation = useMutation({
    mutationFn: ({ action, status }) => {
      if (action === 'publish') return assessmentsApi.publish(assessmentId);
      if (action === 'close') return assessmentsApi.close(assessmentId);
      return assessmentsApi.update(assessmentId, { status });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['assessment', assessmentId] }),
        queryClient.invalidateQueries({ queryKey: ['assessments'] }),
        queryClient.invalidateQueries({ queryKey: ['student-paper', studentPaperId] }),
        queryClient.invalidateQueries({ queryKey: ['student-papers'] }),
        queryClient.invalidateQueries({ queryKey: ['student-papers-by-assessment'] }),
      ]);
      setActionError(null);
      setConfirmation(null);
    },
    onError: (error) => {
      setActionError(
        error.response?.data?.message ||
        error.response?.data?.error ||
        t('Failed to update assessment workflow.')
      );
    },
  });

  if (!assessmentId) return null;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-slate-700">{t('Assessment workflow')}</span>
        <StatusBadge status={assessment.status || 'Draft'} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {correctionTransition && (
          <Button
            variant="outline"
            size="sm"
            icon={FileCheck}
            disabled={mutation.isPending}
            onClick={() => {
              setActionError(null);
              setConfirmation({ action: 'status', status: correctionTransition.status });
            }}
          >
            {t(correctionTransition.label)}
          </Button>
        )}
        {canPublish && (
          <Button
            variant="outline"
            size="sm"
            icon={Send}
            disabled={mutation.isPending}
            onClick={() => {
              setActionError(null);
              setConfirmation({ action: 'publish' });
            }}
          >
            {t('Publish')}
          </Button>
        )}
        {canClose && (
          <Button
            variant="outline"
            size="sm"
            icon={Lock}
            disabled={mutation.isPending}
            onClick={() => {
              setActionError(null);
              setConfirmation({ action: 'close' });
            }}
          >
            {t('Close')}
          </Button>
        )}
      </div>

      {actionError && !confirmation && (
        <div className="basis-full">
          <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
        </div>
      )}

      <Modal
        isOpen={confirmation?.action === 'status'}
        onClose={dismissConfirmation}
        title={confirmation?.status === 'ReadyForCorrection'
          ? t('Move Assessment to Ready for Correction')
          : confirmation?.status === 'Correcting'
            ? t('Start Assessment Correction')
            : t('Review Assessment Results')}
        description={`${t('This will transition the assessment to')} ${localizeStatus(confirmation?.status)}.`}
      >
        <div className="space-y-4">
          {actionError && <ErrorAlert message={actionError} onClose={() => setActionError(null)} />}
          <p className="text-sm text-slate-600">
            {t('Confirm changing')} <strong>{assessment.title}</strong> {t('from')}{' '}
            <strong>{localizeStatus(assessment.status)}</strong> {t('to')} <strong>{localizeStatus(confirmation?.status)}</strong>.
          </p>
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
            <Button variant="outline" onClick={dismissConfirmation} disabled={mutation.isPending}>
              {t('Cancel')}
            </Button>
            <Button
              variant="primary"
              isLoading={mutation.isPending}
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(confirmation)}
            >
              {t('Confirm Status Change')}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={confirmation?.action === 'publish'}
        onClose={dismissConfirmation}
        title={t('Publish Assessment')}
        description={t('Publishing makes this assessment available for grading and results reporting.')}
      >
        <div className="space-y-4">
          {actionError && <ErrorAlert message={actionError} onClose={() => setActionError(null)} />}
          <div className="flex items-start gap-2 rounded-lg bg-indigo-50 p-3 text-xs text-indigo-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              {t('Are you sure you want to transition')} <strong>{assessment.title}</strong> {t('to')} <strong>{t('Published')}</strong>?
            </span>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={dismissConfirmation} disabled={mutation.isPending}>{t('Cancel')}</Button>
            <Button variant="primary" isLoading={mutation.isPending} onClick={() => mutation.mutate(confirmation)}>
              {t('Confirm & Publish')}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={confirmation?.action === 'close'}
        onClose={dismissConfirmation}
        title={t('Close Assessment')}
        description={t('Closing prevents further edits to this assessment.')}
      >
        <div className="space-y-4">
          {actionError && <ErrorAlert message={actionError} onClose={() => setActionError(null)} />}
          <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              {t('Closing this assessment marks it as finished. No further modifications to outcomes or settings will be allowed.')}
            </span>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={dismissConfirmation} disabled={mutation.isPending}>{t('Cancel')}</Button>
            <Button variant="danger" isLoading={mutation.isPending} onClick={() => mutation.mutate(confirmation)}>
              {t('Confirm & Close')}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
