import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, FileKey2, ScanText, Trash2, Upload } from 'lucide-react';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import LoadingState from '../../../components/ui/LoadingState';
import Modal from '../../../components/ui/Modal';
import StatusBadge from '../../../components/ui/StatusBadge';
import { assessmentAnswerKeysApi } from '../../../api/assessmentAnswerKeys.api';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleDate, formatLocaleNumber } from '../../../i18n/translations';

const editableStatuses = ['Draft', 'ReadyForCorrection', 'Correcting'];

export default function AssessmentAnswerKeyWorkflow({ assessmentId, assessmentStatus, questions = [] }) {
  const queryClient = useQueryClient();
  const { language } = useLocale();
  const [selectedFile, setSelectedFile] = useState(null);
  const [draftAnswers, setDraftAnswers] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const canEdit = editableStatuses.includes(assessmentStatus);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['assessment-answer-key', assessmentId],
    queryFn: () => assessmentAnswerKeysApi.getLatest(assessmentId),
    enabled: Boolean(assessmentId),
    refetchInterval: (query) => (
      query.state.data?.data?.answerKey?.status === 'Processing' ? 2000 : false
    ),
  });
  const answerKey = data?.data?.answerKey || null;

  useEffect(() => {
    setDraftAnswers((answerKey?.answers || []).map((answer) => ({
      questionNumber: answer.questionNumber || '',
      answerText: answer.answerText || '',
      matchStatus: answer.matchStatus,
      issue: answer.issue,
    })));
  }, [answerKey?._id, answerKey?.updatedAt]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['assessment-answer-key', assessmentId] });
    await queryClient.invalidateQueries({ queryKey: ['assessment-questions', assessmentId] });
  };
  const getError = (requestError, fallback) => (
    requestError.response?.data?.message || requestError.message || fallback
  );

  const uploadMutation = useMutation({
    mutationFn: () => assessmentAnswerKeysApi.upload(assessmentId, selectedFile),
    onSuccess: async () => {
      setSelectedFile(null);
      setErrorMessage('');
      setSuccessMessage('Official answer key uploaded. Run OCR to create reviewable answer drafts.');
      await refresh();
    },
    onError: (requestError) => setErrorMessage(getError(requestError, 'Answer key upload failed.')),
  });
  const ocrMutation = useMutation({
    mutationFn: () => assessmentAnswerKeysApi.processOCR(assessmentId, answerKey._id),
    onSuccess: async () => {
      setErrorMessage('');
      setSuccessMessage('OCR complete. Review every extracted answer and resolve flagged items before approval.');
      await refresh();
    },
    onError: async (requestError) => {
      setErrorMessage(getError(requestError, 'Answer-key OCR failed.'));
      await refresh();
    },
  });
  const saveMutation = useMutation({
    mutationFn: () => assessmentAnswerKeysApi.updateAnswers(assessmentId, answerKey._id, draftAnswers),
    onSuccess: async () => {
      setErrorMessage('');
      setSuccessMessage('Answer-key draft saved.');
      await refresh();
    },
    onError: (requestError) => setErrorMessage(getError(requestError, 'Answer drafts could not be saved.')),
  });
  const approveMutation = useMutation({
    mutationFn: async () => {
      await assessmentAnswerKeysApi.updateAnswers(assessmentId, answerKey._id, draftAnswers);
      return assessmentAnswerKeysApi.approve(assessmentId, answerKey._id);
    },
    onSuccess: async () => {
      setErrorMessage('');
      setSuccessMessage('Official answers approved and applied to their existing assessment questions. No student scores were evaluated or approved.');
      await refresh();
    },
    onError: (requestError) => setErrorMessage(getError(requestError, 'Answer key could not be approved.')),
  });
  const download = async () => {
    try {
      const blob = await assessmentAnswerKeysApi.download(assessmentId, answerKey._id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = answerKey.originalName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setErrorMessage(getError(requestError, 'Could not download the official answer key.'));
    }
  };

  const deleteMutation = useMutation({
    mutationFn: () => assessmentAnswerKeysApi.remove(assessmentId, answerKey._id),
    onSuccess: async () => {
      setIsDeleteOpen(false);
      setErrorMessage('');
      setSuccessMessage('');
      setDraftAnswers([]);
      await refresh();
    },
    onError: (requestError) => setErrorMessage(getError(requestError, 'The answer key could not be deleted.')),
  });

  const handleDelete = () => {
    if (!answerKey) return;
    deleteMutation.mutate();
  };

  const updateAnswer = (index, key, value) => {
    setDraftAnswers((current) => current.map((answer, answerIndex) =>
      answerIndex === index ? { ...answer, [key]: value } : answer
    ));
  };
  const canApprove = answerKey?.status === 'ReadyForReview' &&
    draftAnswers.length > 0 &&
    draftAnswers.every((answer) =>
      answer.matchStatus === 'Matched' &&
      answer.questionNumber.trim() &&
      answer.answerText.trim() &&
      !/\[unreadable\]/i.test(answer.answerText)
    ) &&
    draftAnswers.length === questions.length;
  const isBusy = uploadMutation.isPending || ocrMutation.isPending || saveMutation.isPending || approveMutation.isPending;

  if (isLoading) return <LoadingState message="Loading official answer key..." />;

  return (
    <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileKey2 className="w-5 h-5 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">Official Answer Key</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Upload separately from the exam paper. OCR answers remain drafts until explicitly approved.
          </p>
        </div>
        {answerKey && <StatusBadge status={answerKey.status} />}
      </div>

      {errorMessage && <ErrorAlert message={errorMessage} onClose={() => setErrorMessage('')} />}
      {isError && <ErrorAlert message={error?.response?.data?.message || error?.message || 'Could not load answer key.'} />}
      {successMessage && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {successMessage}
        </div>
      )}
      {answerKey?.error && answerKey.status === 'Failed' && <ErrorAlert message={answerKey.error} />}

      {answerKey && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">{answerKey.originalName}</p>
            <p className="text-xs text-slate-500">{formatLocaleNumber(Math.ceil(answerKey.fileSize / 1024), language)} KB · {answerKey.mimeType}</p>
            {answerKey.approvedAt && (
              <p className="mt-1 text-xs text-emerald-800">
                {language === 'ar' ? 'تم الاعتماد' : 'Approved'} {formatLocaleDate(answerKey.approvedAt, language, true)}
              </p>
            )}
          </div>
          <Button type="button" size="sm" variant="outline" icon={Download} onClick={download}>
            Download original
          </Button>
          {canEdit && !['Approved', 'Processing'].includes(answerKey.status) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              icon={Trash2}
              isLoading={deleteMutation.isPending}
              onClick={() => setIsDeleteOpen(true)}
              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
            >
              Delete answer key
            </Button>
          )}
        </div>
      )}

      {canEdit && (
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            onChange={(event) => {
              setSelectedFile(event.target.files?.[0] || null);
              setErrorMessage('');
              setSuccessMessage('');
            }}
            aria-label="Select official answer key"
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-emerald-800"
          />
          <Button
            type="button"
            icon={Upload}
            disabled={!selectedFile || isBusy}
            isLoading={uploadMutation.isPending}
            onClick={() => uploadMutation.mutate()}
            className="shrink-0 bg-emerald-700 hover:bg-emerald-800"
          >
            Upload answer key
          </Button>
        </div>
      )}

      {answerKey && ['Uploaded', 'Failed'].includes(answerKey.status) && canEdit && (
        <Button
          type="button"
          icon={ScanText}
          isLoading={ocrMutation.isPending}
          disabled={isBusy || questions.length === 0}
          onClick={() => ocrMutation.mutate()}
        >
          Extract answer drafts with OCR
        </Button>
      )}
      {answerKey?.status === 'Uploaded' && questions.length === 0 && (
        <p className="text-xs text-amber-800">Author questions in Question Studio before extracting and matching an answer key.</p>
      )}

      {answerKey?.status === 'ReadyForReview' && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Review question numbers and answer text. OCR confidence values are not provided by the configured document OCR provider; unreadable markers and all unmatched or missing answers must be resolved manually.
          </p>
          {draftAnswers.map((answer, index) => (
            <div key={`${answer.questionNumber}-${index}`} className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">Answer draft {index + 1}</span>
                <div className="flex items-center gap-2">
                  <StatusBadge status={answer.matchStatus || 'Unmatched'} />
                  <button
                    type="button"
                    aria-label={`Remove answer draft ${index + 1}`}
                    onClick={() => setDraftAnswers((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {answer.issue && <p className="text-xs text-amber-800">{answer.issue}</p>}
              <label className="block text-xs font-semibold text-slate-700">
                Matched question number
                <input
                  value={answer.questionNumber}
                  disabled={isBusy}
                  onChange={(event) => updateAnswer(index, 'questionNumber', event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Official answer
                <textarea
                  rows={4}
                  value={answer.answerText}
                  disabled={isBusy}
                  onChange={(event) => updateAnswer(index, 'answerText', event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                />
              </label>
            </div>
          ))}
          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" disabled={isBusy} onClick={() => saveMutation.mutate()}>
              Save answer drafts
            </Button>
            <Button
              type="button"
              icon={CheckCircle2}
              isLoading={approveMutation.isPending}
              disabled={isBusy || !canApprove}
              onClick={() => approveMutation.mutate()}
              className="bg-emerald-700 hover:bg-emerald-800"
            >
              Approve official answer key
            </Button>
          </div>
          {!canApprove && (
            <p className="text-right text-xs text-amber-800">
              Approval requires exactly one complete, matched, readable answer for every authored question.
            </p>
          )}
        </div>
      )}

      {answerKey?.status === 'Approved' && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          This answer-key version was explicitly approved. Its answers were applied to the existing authored questions; student evaluations still require separate teacher review.
        </div>
      )}

      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Delete answer key"
        description="Are you sure you want to delete this uploaded answer key?"
      >
        <div className="space-y-4">
          <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">
            <strong>{answerKey?.originalName}</strong> is removed from storage and its upload record is deleted. This cannot be undone.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={deleteMutation.isPending}>
              Cancel
            </Button>
            <Button variant="danger" isLoading={deleteMutation.isPending} onClick={handleDelete}>
              Delete answer key
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
