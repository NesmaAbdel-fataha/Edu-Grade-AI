import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BrainCircuit,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Award,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  Check,
  X,
  Edit3,
  HelpCircle,
  Percent,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import LoadingState from '../../../components/ui/LoadingState';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import StatusBadge from '../../../components/ui/StatusBadge';
import Modal from '../../../components/ui/Modal';
import { evaluationsApi } from '../../../api/evaluations.api';
import { assessmentQuestionsApi } from '../../../api/assessmentQuestions.api';
import { createAuthoredQuestionLookup, resolveAuthoredQuestion } from '../utils/questionNumber';
import { useLocale } from '../../../i18n/LocaleProvider';

export default function AIEvaluationPanel({
  paperId,
  assessmentId,
  assessmentStatus,
  structuredQuestions = [],
  onEvaluationsUpdated,
}) {
  const queryClient = useQueryClient();
  const { t } = useLocale();

  const [overrideModalData, setOverrideModalData] = useState(null); // { evalId, questionNumber, maxMarks, currentMarks }
  const [overrideMarks, setOverrideMarks] = useState('');
  const [overrideFeedback, setOverrideFeedback] = useState('');
  const [rejectModalEvalId, setRejectModalEvalId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [expandedRubrics, setExpandedRubrics] = useState({});
  const [batchResult, setBatchResult] = useState(null);

  // 1. Fetch authored assessment questions for rubric & expected answer alignment
  const { data: authoredQuestionsData } = useQuery({
    queryKey: ['assessment-questions', assessmentId],
    queryFn: () => assessmentQuestionsApi.getByAssessment(assessmentId),
    enabled: Boolean(assessmentId),
  });

  const authoredQuestions =
    authoredQuestionsData?.data?.questions ||
    (Array.isArray(authoredQuestionsData?.data) ? authoredQuestionsData.data : []) ||
    [];

  // Authored questions indexed by id (authoritative) and by normalised number
  // (fallback only when a number resolves to exactly one authored question).
  const authoredQuestionLookup = useMemo(
    () => createAuthoredQuestionLookup(authoredQuestions),
    [authoredQuestions]
  );

  // 2. Fetch current evaluations for each structured question
  const canEvaluatePaper = assessmentStatus === 'Correcting' || assessmentStatus === 'Published';

  const batchMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      setBatchResult(null);
      return await evaluationsApi.evaluateAll(paperId);
    },
    onSuccess: (response) => {
      setBatchResult(response?.data || response);
      queryClient.invalidateQueries({ queryKey: ['evaluations', paperId] });
      queryClient.invalidateQueries({ queryKey: ['student-paper', paperId] });
      if (onEvaluationsUpdated) onEvaluationsUpdated();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to request AI evaluation.';
      setActionError(msg);
    },
  });

  // Approve Mutation
  const approveMutation = useMutation({
    mutationFn: async (evalId) => {
      setActionError(null);
      return await evaluationsApi.approve(evalId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluations', paperId] });
      queryClient.invalidateQueries({ queryKey: ['student-paper', paperId] });
      if (onEvaluationsUpdated) onEvaluationsUpdated();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to approve evaluation.';
      setActionError(msg);
    },
  });

  // Reject Mutation
  const rejectMutation = useMutation({
    mutationFn: async (evalId) => {
      setActionError(null);
      return await evaluationsApi.reject(evalId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluations', paperId] });
      queryClient.invalidateQueries({ queryKey: ['student-paper', paperId] });
      setRejectModalEvalId(null);
      if (onEvaluationsUpdated) onEvaluationsUpdated();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to reject evaluation.';
      setActionError(msg);
    },
  });

  // Override Mutation
  const overrideMutation = useMutation({
    mutationFn: async ({ id, marks, feedback }) => {
      setActionError(null);
      return await evaluationsApi.override(id, { marks: Number(marks), feedback });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evaluations', paperId] });
      queryClient.invalidateQueries({ queryKey: ['student-paper', paperId] });
      setOverrideModalData(null);
      if (onEvaluationsUpdated) onEvaluationsUpdated();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to save evaluation override.';
      setActionError(msg);
    },
  });

  const toggleRubric = (cardKey) => {
    setExpandedRubrics((prev) => ({
      ...prev,
      [cardKey]: !prev[cardKey],
    }));
  };

  const handleOpenOverride = (evalObj, questionNum, maxMarks) => {
    setOverrideModalData({
      evalId: evalObj._id || evalObj.id,
      questionNumber: questionNum,
      maxMarks,
      currentMarks: evalObj.overrideMarks ?? evalObj.awardedMarks ?? 0,
    });
    setOverrideMarks(String(evalObj.overrideMarks ?? evalObj.awardedMarks ?? 0));
    setOverrideFeedback(evalObj.overrideFeedback || evalObj.feedback || '');
  };

  const handleSaveOverride = (e) => {
    e.preventDefault();
    if (!overrideModalData) return;
    const num = Number(overrideMarks);
    if (isNaN(num) || num < 0 || num > overrideModalData.maxMarks) {
      setActionError(`Override marks must be a number between 0 and ${overrideModalData.maxMarks}.`);
      return;
    }
    overrideMutation.mutate({
      id: overrideModalData.evalId,
      marks: num,
      feedback: overrideFeedback.trim(),
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-purple-600" />
            <h3 className="text-lg font-bold text-slate-900">
              AI Evaluation &amp; Teacher Review
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            LLM evaluates student answers against authored rubrics and learning outcomes.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          icon={Sparkles}
          isLoading={batchMutation.isPending}
          disabled={!canEvaluatePaper || structuredQuestions.length === 0}
          onClick={() => batchMutation.mutate()}
          className="shrink-0"
        >
          Evaluate All Answers with AI
        </Button>
      </div>

      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      {batchResult && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs ${
            batchResult.summary?.failed
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <p className="font-semibold">
            Evaluated {batchResult.summary?.evaluated || 0} answer(s); {batchResult.summary?.skipped || 0} skipped; {batchResult.summary?.failed || 0} failed.
          </p>
          {batchResult.summary?.failed > 0 && (
            <ul className="mt-1 list-disc list-inside space-y-0.5">
              {batchResult.results
                ?.filter((result) => result.status === 'failed')
                .map((result) => (
                  <li key={result.structuredQuestionAnswerId}>
                    Question {result.questionNumber}: {result.reason}
                  </li>
                ))}
            </ul>
          )}
          {batchResult.summary?.skipped > 0 && (
            <ul className="mt-1 list-disc list-inside space-y-0.5">
              {batchResult.results
                ?.filter((result) => result.status === 'skipped' && result.skipCode === 'MISSING_STUDENT_ANSWER')
                .map((result) => (
                  <li key={result.structuredQuestionAnswerId}>
                    {t('Question')} {result.questionNumber}: {t('AI evaluation skipped because no student answer was detected. The answer key is reference material and will not be treated as the student response.')}
                  </li>
                ))}
            </ul>
          )}
          {batchResult.summary?.failed > 0 && (
            <p className="mt-1">Run the batch again to retry failed answers. Existing proposed or approved results will be preserved.</p>
          )}
        </div>
      )}

      {/* Assessment Status Guard */}
      {!canEvaluatePaper && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">{t('Assessment Must Be in "Correcting" or "Published" Status')}</p>
            <p className="text-amber-800">
              {t('AI evaluation and score application require the parent assessment to be in Correcting or Published status. Current status:')} <strong>{t(assessmentStatus)}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Structured Questions Guard */}
      {structuredQuestions.length === 0 ? (
        <div className="text-center py-8 space-y-2 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          <BrainCircuit className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            No Structured Questions Available
          </p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Please run OCR text extraction and segment into Q&amp;A pairs above before proceeding with AI evaluation.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {structuredQuestions.map((q, idx) => {
            const qId = q._id || q.id;
            const displayNumber = q.questionNumber || idx + 1;

            return (
              <QuestionEvaluationCard
                key={qId}
                paperId={paperId}
                structuredQA={q}
                displayNumber={displayNumber}
                authoredQuestionLookup={authoredQuestionLookup}
                canReviewPaper={canEvaluatePaper}
                onApprove={(evalId) => approveMutation.mutate(evalId)}
                isApproving={approveMutation.isPending}
                onReject={(evalId) => setRejectModalEvalId(evalId)}
                onOpenOverride={(evalObj, max) => handleOpenOverride(evalObj, displayNumber, max)}
                isRubricExpanded={Boolean(expandedRubrics[qId])}
                onToggleRubric={() => toggleRubric(qId)}
              />
            );
          })}
        </div>
      )}

      {/* Reject Confirmation Modal */}
      <Modal
        isOpen={Boolean(rejectModalEvalId)}
        onClose={() => setRejectModalEvalId(null)}
        title="Reject AI Evaluation"
        description="Rejecting this evaluation marks it as discarded and allows re-evaluating."
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Are you sure you want to reject this AI evaluation proposal?
          </p>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setRejectModalEvalId(null)}
              disabled={rejectMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={rejectMutation.isPending}
              disabled={!canEvaluatePaper}
              onClick={() => rejectMutation.mutate(rejectModalEvalId)}
            >
              Reject Evaluation
            </Button>
          </div>
        </div>
      </Modal>

      {/* Override Evaluation Modal */}
      <Modal
        isOpen={Boolean(overrideModalData)}
        onClose={() => setOverrideModalData(null)}
        title={`Override Score — Question ${overrideModalData?.questionNumber}`}
        description={`Set a teacher-verified score (Max: ${overrideModalData?.maxMarks} marks).`}
      >
        <form onSubmit={handleSaveOverride} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Teacher Assigned Marks (Max: {overrideModalData?.maxMarks}) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="0.25"
              min="0"
              max={overrideModalData?.maxMarks}
              value={overrideMarks}
              onChange={(e) => setOverrideMarks(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Teacher Feedback / Reason for Override
            </label>
            <textarea
              rows={4}
              value={overrideFeedback}
              onChange={(e) => setOverrideFeedback(e.target.value)}
              placeholder="Provide constructive feedback for the student..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOverrideModalData(null)}
              disabled={overrideMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={overrideMutation.isPending}
              disabled={!canEvaluatePaper}
            >
              Save &amp; Approve Override
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function QuestionEvaluationCard({
  paperId,
  structuredQA,
  displayNumber,
  authoredQuestionLookup,
  canReviewPaper,
  onApprove,
  isApproving,
  onReject,
  onOpenOverride,
  isRubricExpanded,
  onToggleRubric,
}) {
  const { t } = useLocale();
  const qaId = structuredQA._id || structuredQA.id;

  // Fetch current evaluation for this structured question
  const {
    data: evalData,
    isLoading: isLoadingEval,
    refetch,
  } = useQuery({
    queryKey: ['evaluations', paperId, 'current', qaId],
    queryFn: () => evaluationsApi.getCurrent(qaId),
    enabled: Boolean(qaId),
    refetchInterval: (query) => {
      const data = query.state.data;
      const status = data?.data?.evaluation?.status || data?.evaluation?.status;
      return status === 'Processing' ? 3000 : false;
    },
  });

  const evaluation =
    evalData?.data?.evaluation || evalData?.evaluation || null;

  // The evaluation stores the authored question it was graded against; use that
  // id first. A question number is only a fallback, and a miss stays missing.
  const authoredQuestion = resolveAuthoredQuestion(authoredQuestionLookup, {
    assessmentQuestionId: evaluation?.assessmentQuestion,
    questionNumber: structuredQA.questionNumber,
  });

  const maxMarks =
    authoredQuestion?.maximumMarks ||
    evaluation?.maximumMarksSnapshot ||
    0;

  const evalStatus = evaluation?.status || 'Pending';
  const effectiveMarks =
    evaluation?.overrideMarks !== undefined
      ? evaluation.overrideMarks
      : evaluation?.awardedMarks;

  const isProposed = evalStatus === 'Proposed';
  const isApproved = evalStatus === 'Approved';
  const isFailed = evalStatus === 'Failed';
  const isProcessing = evalStatus === 'Processing';

  return (
    <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 hover:border-indigo-200 transition-all space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600 text-white font-bold text-sm shadow-sm">
            Q{displayNumber}
          </span>
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold text-slate-800" data-user-content>
              {authoredQuestion?.questionText || structuredQA.questionText}
            </h4>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <span>Max Marks: <strong>{maxMarks}</strong></span>
              {authoredQuestion?.learningOutcome && (
                <>
                  <span>•</span>
                  <span className="text-indigo-600 font-medium">
                    LO: {authoredQuestion.learningOutcome.code || authoredQuestion.learningOutcome.title || 'Aligned'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <StatusBadge status={evalStatus} />
          {evaluation && (
            <span className="text-[11px] font-mono text-slate-400">
              (Att. {evaluation.attempt || 1})
            </span>
          )}
        </div>
      </div>

      {!authoredQuestion && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
          {t('No authored question matches this evaluation card. Re-link the evaluation to its authored question, or check the question number.')}
        </p>
      )}

      {/* Content Grid: Student Answer vs Expected / Rubric */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Student's Answer */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Extracted Student Answer:
          </span>
          <div className="p-3 bg-white rounded-lg border border-slate-200 text-xs text-slate-800 font-mono whitespace-pre-wrap leading-relaxed min-h-[70px] max-h-40 overflow-y-auto">
            {structuredQA.answerText ? (
              <span data-user-content>{structuredQA.answerText}</span>
            ) : (
              <span className="text-slate-400 italic">No answer detected in scan.</span>
            )}
          </div>
          {!structuredQA.answerText?.trim() && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
              {t('AI evaluation skipped because no student answer was detected. The answer key is reference material and will not be treated as the student response.')}
            </p>
          )}
        </div>

        {/* Authored Expected Answer & Rubric Toggle */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Expected Model Answer:
            </span>
            {authoredQuestion?.rubric && (
              <button
                type="button"
                onClick={onToggleRubric}
                className="text-[11px] text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1"
              >
                {isRubricExpanded ? 'Hide Rubric' : 'View Rubric'}
                {isRubricExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}
          </div>

          <div className="p-3 bg-white rounded-lg border border-slate-200 text-xs text-slate-700 leading-relaxed min-h-[70px] max-h-40 overflow-y-auto">
            {authoredQuestion?.expectedAnswer ? (
              <span data-user-content>{authoredQuestion.expectedAnswer}</span>
            ) : authoredQuestion ? (
              <span className="text-slate-400 italic">No expected answer authored.</span>
            ) : (
              <span className="text-amber-700">
                {t('No authored question is linked to this card, so its expected answer cannot be shown.')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Rubric Accordion */}
      {isRubricExpanded && authoredQuestion?.rubric && (
        <div className="p-3 rounded-lg bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-950 space-y-2">
          <div className="font-semibold flex items-center gap-1.5 text-indigo-900">
            <Award className="w-3.5 h-3.5 text-indigo-600" />
            Marking Rubric &amp; Guidance
          </div>
          <p className="text-xs text-indigo-900/80 whitespace-pre-wrap">
            {authoredQuestion.rubric}
          </p>

          {authoredQuestion.markingCriteria && authoredQuestion.markingCriteria.length > 0 && (
            <div className="pt-2 border-t border-indigo-100/80 space-y-1">
              <span className="text-[11px] font-semibold text-indigo-900">Marking Criteria:</span>
              <ul className="list-disc list-inside space-y-0.5 text-indigo-800 text-[11px]">
                {authoredQuestion.markingCriteria.map((c, i) => (
                  <li key={i}>
                    {c.criteria} ({c.marks} marks)
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* AI Evaluation Result Box */}
      {evaluation && (
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <span className="text-xs font-bold text-slate-800">
                AI Evaluation Result
              </span>
              {evaluation.confidence !== undefined && (
                <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[10px] font-semibold border border-purple-200">
                  Confidence: {Math.round(evaluation.confidence * 100)}%
                </span>
              )}
            </div>

            {/* Score Display */}
            {effectiveMarks !== undefined && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Score Awarded:</span>
                <span className="text-base font-bold text-indigo-600 font-mono">
                  {effectiveMarks} / {maxMarks}
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  ({evaluation.percentage ?? Math.round((effectiveMarks / maxMarks) * 100)}%)
                </span>
                {evaluation.reviewDecision === 'Overridden' && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                    Teacher Override
                  </span>
                )}
              </div>
            )}
          </div>

          {/* AI Feedback */}
          {evaluation.feedback && (
            <div className="p-3 bg-slate-50 rounded-lg text-xs text-slate-700 border border-slate-100 leading-relaxed">
              <span className="font-semibold text-slate-900 block mb-0.5">AI Feedback:</span>
              <span data-user-content>{evaluation.feedback}</span>
            </div>
          )}

          {/* Teacher Override Feedback */}
          {evaluation.overrideFeedback && (
            <div className="p-3 bg-amber-50/70 rounded-lg text-xs text-amber-900 border border-amber-200 leading-relaxed">
              <span className="font-semibold text-amber-950 block mb-0.5">Teacher Note:</span>
              <span data-user-content>{evaluation.overrideFeedback}</span>
            </div>
          )}

          {/* Failed Error Message */}
          {isFailed && (
            <div className="p-3 bg-rose-50 rounded-lg text-xs text-rose-800 border border-rose-200">
              <p className="font-semibold">Evaluation Failed:</p>
              <p className="text-[11px] text-rose-700">{evaluation.failureMessage || 'LLM service timeout or provider error.'}</p>
            </div>
          )}
        </div>
      )}

      {/* Action Footer: AI Trigger / Review Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div>
          {isProcessing ? (
            <div className="flex items-center gap-2 text-xs text-indigo-600 font-semibold">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Evaluating with AI...
            </div>
          ) : isApproved ? (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              <CheckCircle2 className="w-4 h-4" />
              Evaluation Approved
            </div>
          ) : isFailed ? (
            <p className="text-xs font-semibold text-rose-700">
              Failed — use “Evaluate All Answers with AI” to retry.
            </p>
          ) : null}
        </div>

        {/* Teacher Review Actions (Approve / Reject / Override) */}
        {isProposed && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Edit3}
              onClick={() => onOpenOverride(evaluation, maxMarks)}
              disabled={!canReviewPaper}
              className="text-amber-700 hover:text-amber-800 hover:bg-amber-50 border-amber-200 text-xs"
            >
              Override Score
            </Button>

            <Button
              variant="outline"
              size="sm"
              icon={X}
              onClick={() => onReject(evaluation._id || evaluation.id)}
              disabled={!canReviewPaper}
              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200 text-xs"
            >
              Reject
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={Check}
              isLoading={isApproving}
              onClick={() => onApprove(evaluation._id || evaluation.id)}
              disabled={!canReviewPaper}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
            >
              Approve Score
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
