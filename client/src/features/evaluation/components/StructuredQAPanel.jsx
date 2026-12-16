import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Layers,
  Sparkles,
  Edit2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  FileText,
  RefreshCw,
  Plus,
  Trash2,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import LoadingState from '../../../components/ui/LoadingState';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import StatusBadge from '../../../components/ui/StatusBadge';
import Modal from '../../../components/ui/Modal';
import { structuredQuestionAnswersApi } from '../../../api/structuredQuestionAnswers.api';

const EMPTY_QUESTIONS = [];

export default function StructuredQAPanel({
  paperId,
  assessmentId,
  ocrStatus,
  publishedPaperCanCorrect = false,
  assessmentStatus,
  onQuestionsLoaded,
}) {
  const queryClient = useQueryClient();
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [editAnswerText, setEditAnswerText] = useState('');
  const [editQuestionText, setEditQuestionText] = useState('');
  const [actionError, setActionError] = useState(null);

  // Fetch structured question-answers for this paper
  const {
    data: qaData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['structured-question-answers', paperId],
    queryFn: () => structuredQuestionAnswersApi.getByPaper(paperId),
    enabled: Boolean(paperId) && ocrStatus === 'Completed',
  });

  const questions =
    qaData?.data?.questions ||
    (Array.isArray(qaData?.data) ? qaData.data : EMPTY_QUESTIONS);

  // Auto notify parent if needed
  React.useEffect(() => {
    if (onQuestionsLoaded) {
      onQuestionsLoaded(questions);
    }
  }, [questions, onQuestionsLoaded]);

  // Segment Mutation
  const segmentMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      return await structuredQuestionAnswersApi.segment(paperId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['structured-question-answers', paperId],
      });
      queryClient.invalidateQueries({
        queryKey: ['student-paper', paperId],
      });
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to segment OCR extraction into question-answer pairs.';
      setActionError(msg);
    },
  });

  // Update Question-Answer Mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      setActionError(null);
      return await structuredQuestionAnswersApi.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['structured-question-answers', paperId],
      });
      setEditingQuestion(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to update structured answer.';
      setActionError(msg);
    },
  });

  const handleOpenEdit = (q) => {
    setEditingQuestion(q);
    setEditQuestionText(q.questionText || '');
    setEditAnswerText(q.answerText || '');
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingQuestion) return;
    updateMutation.mutate({
      id: editingQuestion._id || editingQuestion.id,
      data: {
        questionText: editQuestionText.trim(),
        answerText: editAnswerText.trim(),
      },
    });
  };

  const isOcrCompleted = ocrStatus === 'Completed';
  const isAssessmentReady =
    assessmentStatus === 'ReadyForCorrection' ||
    assessmentStatus === 'Correcting' ||
    (assessmentStatus === 'Published' && publishedPaperCanCorrect);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            <h3 className="text-lg font-bold text-slate-900">
              Student Answer Segmentation
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Match this student&apos;s OCR responses to the assessment&apos;s authored questions for evaluation.
          </p>
        </div>

        {isOcrCompleted && (
          <Button
            variant={questions.length > 0 ? 'outline' : 'primary'}
            size="sm"
            icon={questions.length > 0 ? RefreshCw : Sparkles}
            isLoading={segmentMutation.isPending}
            onClick={() => segmentMutation.mutate()}
            disabled={segmentMutation.isPending || !isAssessmentReady}
          >
            {questions.length > 0 ? 'Re-Segment Student Answers' : 'Segment Student Answers'}
          </Button>
        )}
      </div>

      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      <p className="rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs text-indigo-900">
        This action is only for a student&apos;s answer sheet and requires authored assessment questions.
        {assessmentId && (
          <> To extract questions from the original exam paper, use{' '}
            <Link
              to={`/assessments/${assessmentId}`}
              className="font-semibold underline underline-offset-2"
            >
              Original Exam Paper &amp; OCR
            </Link>{' '}
            on the assessment page.
          </>
        )}
      </p>

      {/* OCR Not Completed Guard */}
      {!isOcrCompleted && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">OCR Processing Required</p>
            <p className="text-amber-800">
              Please run and complete OCR text extraction before structuring question-answer pairs.
            </p>
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <LoadingState message="Loading structured question answers..." />
      )}

      {/* Questions List */}
      {isOcrCompleted && !isLoading && (
        <>
          {questions.length === 0 ? (
            <div className="text-center py-8 space-y-3 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <Layers className="w-10 h-10 text-slate-400 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-700">
                  No structured Q&amp;A pairs found yet
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Segment this student&apos;s answer sheet against the questions already authored for the assessment.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                icon={Sparkles}
                isLoading={segmentMutation.isPending}
                onClick={() => segmentMutation.mutate()}
                disabled={!isAssessmentReady}
              >
                Segment Student Answers
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>Total Identified Questions: {questions.length}</span>
                <span className="text-indigo-600">✓ Segmented &amp; Verified</span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {questions.map((q, idx) => {
                  const qId = q._id || q.id;
                  return (
                    <div
                      key={qId}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-indigo-200 transition-all space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-600 text-white font-bold text-xs shadow-sm">
                            Q{q.questionNumber || idx + 1}
                          </span>
                          <h4 className="text-sm font-bold text-slate-800 line-clamp-1" data-user-content>
                            {q.questionText || `Question ${q.questionNumber || idx + 1}`}
                          </h4>
                          {q.answerStatus === 'Unreadable' ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                              <AlertCircle className="w-3 h-3" />
                              Needs review - unreadable
                            </span>
                          ) : (
                            typeof q.answerConfidence === 'number' && q.answerConfidence < 0.5 && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                                <HelpCircle className="w-3 h-3" />
                                Low confidence - check the text
                              </span>
                            )
                          )}
                        </div>

                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Edit2}
                          onClick={() => handleOpenEdit(q)}
                          disabled={!isAssessmentReady}
                          className="text-xs text-slate-600 hover:text-indigo-600"
                        >
                          Edit Answer Text
                        </Button>
                      </div>

                      {/* Student Answer Text Area */}
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Extracted Student Answer:
                        </span>
                        <div className="p-3 bg-white rounded-lg border border-slate-200 text-xs text-slate-800 font-mono whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                          {q.answerText ? (
                            <span data-user-content>{q.answerText}</span>
                          ) : (
                            <span className="text-slate-400 italic">
                              {q.answerStatus === 'Unreadable'
                                ? q.extractionNote ||
                                  'No readable student answer was found for this question. Review the sheet or type the answer.'
                                : 'No handwritten answer text detected for this question.'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Metadata Footer */}
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
                        {q.pageStart && (
                          <span>Page: {q.pageStart}{q.pageEnd && q.pageEnd !== q.pageStart ? `-${q.pageEnd}` : ''}</span>
                        )}
                        {q.sourceTextRange && (
                          <span>Text Range: {q.sourceTextRange}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit Structured Q&A Modal */}
      <Modal
        isOpen={Boolean(editingQuestion)}
        onClose={() => setEditingQuestion(null)}
        title={`Edit Extracted Q&A — Question ${editingQuestion?.questionNumber || ''}`}
        description="Correct any OCR misreadings before submitting to AI evaluation."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Question Title / Prompt
            </label>
            <input
              type="text"
              value={editQuestionText}
              onChange={(e) => setEditQuestionText(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Extracted Student Answer Text
            </label>
            <textarea
              rows={5}
              value={editAnswerText}
              onChange={(e) => setEditAnswerText(e.target.value)}
              placeholder="Enter student handwritten answer text..."
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingQuestion(null)}
              disabled={updateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={updateMutation.isPending}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
