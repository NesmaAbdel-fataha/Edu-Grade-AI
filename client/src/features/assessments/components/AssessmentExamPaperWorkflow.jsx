import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, LoaderCircle, Save, ScanText, Trash2, Upload } from 'lucide-react';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import LoadingState from '../../../components/ui/LoadingState';
import Modal from '../../../components/ui/Modal';
import { assessmentExamPapersApi } from '../../../api/assessmentExamPapers.api';
import { assessmentLearningOutcomesApi } from '../../../api/assessmentLearningOutcomes.api';
import { getAssessmentQuestionStudioPath } from '../assessmentNavigation.js';

const editableStatuses = ['Draft', 'ReadyForCorrection'];

export default function AssessmentExamPaperWorkflow({
  assessmentId,
  assessmentStatus,
  assessmentTotalMarks,
  existingQuestions = [],
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState(null);
  const [draftQuestions, setDraftQuestions] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const canEdit = editableStatuses.includes(assessmentStatus);

  const { data: examPaperResponse, isLoading, isError, error } = useQuery({
    queryKey: ['assessment-exam-paper', assessmentId],
    queryFn: () => assessmentExamPapersApi.getLatest(assessmentId),
    enabled: Boolean(assessmentId),
    refetchInterval: (query) => (
      query.state.data?.data?.examPaper?.status === 'Processing' ? 2000 : false
    ),
  });
  const examPaper = examPaperResponse?.data?.examPaper || null;

  const { data: mappingsResponse } = useQuery({
    queryKey: ['assessment-learning-outcomes', assessmentId],
    queryFn: () => assessmentLearningOutcomesApi.getByAssessment(assessmentId),
    enabled: Boolean(assessmentId),
  });
  const mappings = mappingsResponse?.data?.mappings || [];
  const serializedQuestions = () => draftQuestions.map((question) => ({
    ...question,
    maximumMarks: question.maximumMarks === '' ? null : Number(question.maximumMarks),
    questionOrder: Number(question.questionOrder),
  }));

  useEffect(() => {
    setDraftQuestions((examPaper?.questions || []).map((question) => ({
      ...question,
      maximumMarks: question.maximumMarks ?? '',
      learningOutcome: question.learningOutcome?._id || question.learningOutcome || '',
      expectedAnswer: question.expectedAnswer || '',
      rubric: question.rubric || '',
    })));
  }, [examPaper?._id, examPaper?.updatedAt]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['assessment-exam-paper', assessmentId] });
    await queryClient.invalidateQueries({ queryKey: ['assessment-questions', assessmentId] });
    await queryClient.invalidateQueries({ queryKey: ['assessment', assessmentId] });
  };

  const uploadMutation = useMutation({
    mutationFn: () => assessmentExamPapersApi.upload(assessmentId, selectedFile),
    onSuccess: async () => {
      setSelectedFile(null);
      setErrorMessage('');
      await refresh();
    },
    onError: (uploadError) => setErrorMessage(
      uploadError.response?.data?.message || uploadError.message || 'Exam paper upload failed.'
    ),
  });

  const ocrMutation = useMutation({
    mutationFn: () => assessmentExamPapersApi.processOCR(assessmentId, examPaper._id),
    onSuccess: refresh,
    onError: (ocrError) => {
      setErrorMessage(ocrError.response?.data?.message || ocrError.message || 'Exam paper OCR failed.');
      refresh();
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => assessmentExamPapersApi.updateQuestions(
      assessmentId,
      examPaper._id,
      serializedQuestions()
    ),
    onSuccess: async () => {
      setErrorMessage('');
      await refresh();
    },
    onError: (saveError) => setErrorMessage(
      saveError.response?.data?.message || saveError.message || 'Question draft could not be saved.'
    ),
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      setErrorMessage('');
      await assessmentExamPapersApi.updateQuestions(
        assessmentId,
        examPaper._id,
        serializedQuestions()
      );
      return assessmentExamPapersApi.confirmQuestions(assessmentId, examPaper._id);
    },
    onSuccess: async () => {
      setErrorMessage('');
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['assessment-exam-paper', assessmentId],
          refetchType: 'none',
        }),
        queryClient.invalidateQueries({
          queryKey: ['assessment-questions', assessmentId],
          refetchType: 'none',
        }),
        queryClient.invalidateQueries({
          queryKey: ['assessment', assessmentId],
          refetchType: 'none',
        }),
      ]);
      navigate(getAssessmentQuestionStudioPath(assessmentId));
    },
    onError: (confirmError) => setErrorMessage(
      confirmError.response?.data?.message || confirmError.message || 'Questions could not be confirmed.'
    ),
  });

  const deleteMutation = useMutation({
    mutationFn: () => assessmentExamPapersApi.remove(assessmentId, examPaper._id),
    onSuccess: async () => {
      setIsDeleteOpen(false);
      setErrorMessage('');
      setDraftQuestions([]);
      await refresh();
    },
    onError: (deleteError) => setErrorMessage(
      deleteError.response?.data?.message || deleteError.message || 'The exam paper could not be deleted.'
    ),
  });

  const handleDelete = () => {
    if (!examPaper) return;
    deleteMutation.mutate();
  };

  const handleDownload = async () => {
    try {
      const blob = await assessmentExamPapersApi.download(assessmentId, examPaper._id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = examPaper.originalName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setErrorMessage(downloadError.response?.data?.message || 'Could not download the original exam paper.');
    }
  };

  const updateQuestion = (index, key, value) => {
    setDraftQuestions((current) => current.map((question, questionIndex) =>
      questionIndex === index ? { ...question, [key]: value } : question
    ));
  };

  const mappedOutcomeIds = new Set(mappings.map((mapping) => {
    const outcome = mapping.learningOutcome || {};
    return String(outcome._id || outcome.id || mapping.learningOutcome || '');
  }));
  const hasMissingRequiredDetails = draftQuestions.some((question) =>
    !(Number(question.maximumMarks) > 0) ||
    !question.expectedAnswer.trim() ||
    !question.learningOutcome ||
    !mappedOutcomeIds.has(String(question.learningOutcome))
  );
  const alreadyAuthoredMarks = existingQuestions
    .filter((question) => String(question.sourceExamPaper || '') !== String(examPaper?._id || ''))
    .reduce((sum, question) => sum + (question.maximumMarks || 0), 0);
  const totalConfiguredMarks = alreadyAuthoredMarks + draftQuestions.reduce(
    (sum, question) => sum + (Number(question.maximumMarks) || 0),
    0
  );
  const marksMatchAssessment = Math.abs(totalConfiguredMarks - assessmentTotalMarks) < 0.001;

  if (isLoading) return <LoadingState message="Loading exam paper..." />;

  return (
    <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">Original Exam Paper &amp; OCR</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Upload the exam prompt, review the extracted questions, and explicitly confirm them before they enter the question studio.
          </p>
        </div>
        {examPaper && (
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700">
            {examPaper.status}
          </span>
        )}
      </div>

      {errorMessage && <ErrorAlert message={errorMessage} onClose={() => setErrorMessage('')} />}
      {isError && <ErrorAlert message={error?.response?.data?.message || error?.message || 'Could not load exam paper.'} />}
      {examPaper?.error && examPaper.status === 'Failed' && (
        <ErrorAlert message={examPaper.error} />
      )}

      {examPaper && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">{examPaper.originalName}</p>
            <p className="text-xs text-slate-500">
              {Math.ceil(examPaper.fileSize / 1024)} KB · {examPaper.mimeType}
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" icon={Download} onClick={handleDownload}>
            Download original
          </Button>
          {canEdit && !['Confirmed', 'Processing'].includes(examPaper.status) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              icon={Trash2}
              isLoading={deleteMutation.isPending}
              onClick={() => setIsDeleteOpen(true)}
              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
            >
              Delete paper
            </Button>
          )}
        </div>
      )}

      {canEdit && examPaper?.status !== 'Confirmed' && (
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            onChange={(event) => {
              setSelectedFile(event.target.files?.[0] || null);
              setErrorMessage('');
            }}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
            aria-label="Select original exam paper"
          />
          <Button
            type="button"
            icon={Upload}
            disabled={!selectedFile || uploadMutation.isPending}
            isLoading={uploadMutation.isPending}
            onClick={() => uploadMutation.mutate()}
            className="shrink-0"
          >
            Upload paper
          </Button>
        </div>
      )}

      {canEdit && examPaper && ['Uploaded', 'Failed'].includes(examPaper.status) && (
        <Button
          type="button"
          variant="outline"
          icon={ScanText}
          isLoading={ocrMutation.isPending}
          disabled={ocrMutation.isPending}
          onClick={() => ocrMutation.mutate()}
        >
          {examPaper.status === 'Failed' ? 'Retry OCR' : 'Extract questions with OCR'}
        </Button>
      )}

      {examPaper?.status === 'Processing' && (
        <p className="flex items-center gap-2 text-sm text-indigo-700" role="status">
          <LoaderCircle className="h-4 w-4 animate-spin" /> OCR is processing this exam paper.
        </p>
      )}

      {examPaper?.status === 'ReadyForReview' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            OCR output is a draft. Verify the source document and enter each question&apos;s marks, expected answer, and learning outcome. These details are never inferred or auto-approved.
          </div>
          <div className="text-xs text-slate-500">
            Configured question marks: {totalConfiguredMarks} / {assessmentTotalMarks}
          </div>
          {!marksMatchAssessment && (
            <p className="text-xs text-amber-800">
              Teacher-entered question marks must total exactly {assessmentTotalMarks} before confirmation.
            </p>
          )}

          {draftQuestions.map((question, index) => (
            <article key={question._id || index} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold text-slate-700">
                  Question number
                  <input
                    value={question.questionNumber}
                    disabled={!canEdit}
                    onChange={(event) => updateQuestion(index, 'questionNumber', event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Order
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={question.questionOrder}
                    disabled={!canEdit}
                    onChange={(event) => updateQuestion(index, 'questionOrder', event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Maximum marks <span className="font-normal text-amber-700">(teacher input required)</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.5"
                    value={question.maximumMarks}
                    disabled={!canEdit}
                    onChange={(event) => updateQuestion(index, 'maximumMarks', event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                  />
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-700">
                Question text
                <textarea
                  rows={4}
                  value={question.questionText}
                  disabled={!canEdit}
                  onChange={(event) => updateQuestion(index, 'questionText', event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Expected answer <span className="font-normal text-amber-700">(teacher input required)</span>
                <textarea
                  rows={3}
                  value={question.expectedAnswer}
                  disabled={!canEdit}
                  onChange={(event) => updateQuestion(index, 'expectedAnswer', event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Learning outcome <span className="font-normal text-amber-700">(teacher input required)</span>
                <select
                  value={question.learningOutcome}
                  disabled={!canEdit}
                  onChange={(event) => updateQuestion(index, 'learningOutcome', event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                >
                  <option value="">Select an assessment learning outcome</option>
                  {mappings.map((mapping) => {
                    const outcome = mapping.learningOutcome || {};
                    const outcomeId = outcome._id || outcome.id || mapping.learningOutcome;
                    return (
                      <option key={mapping._id || outcomeId} value={outcomeId}>
                        {outcome.code ? `${outcome.code}: ` : ''}{outcome.title || 'Learning outcome'}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Rubric / marking notes (optional)
                <textarea
                  rows={2}
                  value={question.rubric}
                  disabled={!canEdit}
                  onChange={(event) => updateQuestion(index, 'rubric', event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                />
              </label>
            </article>
          ))}

          {!mappings.length && (
            <p className="text-sm text-amber-800">
              Map at least one learning outcome to this assessment above before questions can be confirmed.
            </p>
          )}
          {mappings.length > 0 && hasMissingRequiredDetails && (
            <p className="text-sm text-amber-800" role="alert">
              Complete positive marks and an expected answer for every question, and select a currently mapped learning outcome before confirming.
            </p>
          )}

          {canEdit && (
            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                icon={Save}
                isLoading={saveMutation.isPending}
                disabled={saveMutation.isPending || confirmMutation.isPending || !draftQuestions.length}
                onClick={() => saveMutation.mutate()}
              >
                Save question edits
              </Button>
              <Button
                type="button"
                disabled={confirmMutation.isPending || saveMutation.isPending || !draftQuestions.length || hasMissingRequiredDetails || !marksMatchAssessment}
                isLoading={confirmMutation.isPending}
                onClick={() => confirmMutation.mutate()}
              >
                Confirm questions for Question Studio
              </Button>
            </div>
          )}
        </div>
      )}

      {examPaper?.status === 'Confirmed' && (
        <p className="text-sm text-emerald-800">
          Teacher-confirmed questions were added to the existing Question Studio. The original OCR draft is retained for review.
        </p>
      )}

      {!examPaper && canEdit && (
        <p className="text-xs text-slate-500">Accepted formats: PDF up to 20 MB; JPEG, PNG, or WEBP up to 5 MB.</p>
      )}

      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Delete exam paper"
        description="Are you sure you want to delete this uploaded exam paper?"
      >
        <div className="space-y-4">
          <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">
            <strong>{examPaper?.originalName}</strong> is removed from storage and its upload record is deleted. This cannot be undone.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={deleteMutation.isPending}>
              Cancel
            </Button>
            <Button variant="danger" isLoading={deleteMutation.isPending} onClick={handleDelete}>
              Delete paper
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
