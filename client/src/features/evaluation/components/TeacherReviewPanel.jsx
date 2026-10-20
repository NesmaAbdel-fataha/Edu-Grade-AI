import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  FileCheck2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  TrendingUp,
  BookOpen,
  HelpCircle,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import LoadingState from '../../../components/ui/LoadingState';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import StatusBadge from '../../../components/ui/StatusBadge';
import Modal from '../../../components/ui/Modal';
import { evaluationsApi } from '../../../api/evaluations.api';
import { gradesApi } from '../../../api/grades.api';
import { assessmentQuestionsApi } from '../../../api/assessmentQuestions.api';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleDate, formatLocaleNumber } from '../../../i18n/translations';

export default function TeacherReviewPanel({
  paperId,
  assessmentId,
  assessmentStatus,
  structuredQuestions = [],
  onGradeApplied,
}) {
  const queryClient = useQueryClient();
  const { language, t } = useLocale();
  const [actionError, setActionError] = useState(null);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [appliedResults, setAppliedResults] = useState(null);
  const [pendingGradeStatus, setPendingGradeStatus] = useState('');

  // 1. Fetch authored questions to get total marks
  const { data: questionsData } = useQuery({
    queryKey: ['assessment-questions', assessmentId],
    queryFn: () => assessmentQuestionsApi.getByAssessment(assessmentId),
    enabled: Boolean(assessmentId),
  });

  const gradeStatusMutation = useMutation({
    mutationFn: (status) => gradesApi.update(grade._id || grade.id, { status }),
    onSuccess: async () => {
      setPendingGradeStatus('');
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['grades'] }),
        queryClient.invalidateQueries({ queryKey: ['student-learning-outcome-results'] }),
        queryClient.invalidateQueries({ queryKey: ['reports'] }),
      ]);
    },
    onError: (err) => setActionError(
      err.response?.data?.message || err.response?.data?.error || 'Could not update grade status.'
    ),
  });

  const authoredQuestions =
    questionsData?.data?.questions ||
    (Array.isArray(questionsData?.data) ? questionsData.data : []) ||
    [];

  const totalPossibleMarks = authoredQuestions.reduce(
    (sum, q) => sum + (q.maximumMarks || 0),
    0
  );

  const { data: gradeResponse } = useQuery({
    queryKey: ['grades', 'student-paper', paperId],
    queryFn: () => gradesApi.getAll({ studentPaper: paperId, limit: 1 }),
    enabled: Boolean(paperId),
  });
  const grade = gradeResponse?.data?.docs?.[0] || null;

  // 2. Fetch current evaluations for all structured questions
  const { data: evaluationsQueries } = useQuery({
    queryKey: ['evaluations', paperId, 'for-paper-summary', structuredQuestions.map((q) => q._id).join(',')],
    queryFn: async () => {
      if (!structuredQuestions.length) return [];
      const evals = await Promise.all(
        structuredQuestions.map(async (q) => {
          try {
            const res = await evaluationsApi.getCurrent(q._id || q.id);
            return res?.data?.evaluation || res?.evaluation || null;
          } catch (e) {
            return null;
          }
        })
      );
      return evals.filter(Boolean);
    },
    enabled: Boolean(paperId) && structuredQuestions.length > 0,
  });

  const currentEvaluations = evaluationsQueries || [];

  // Calculate statistics
  const approvedEvaluations = currentEvaluations.filter(
    (e) => e.status === 'Approved'
  );
  const proposedEvaluations = currentEvaluations.filter(
    (e) => e.status === 'Proposed'
  );
  const failedEvaluations = currentEvaluations.filter(
    (e) => e.status === 'Failed'
  );

  const totalAwardedMarks = approvedEvaluations.reduce((sum, e) => {
    const marks = e.overrideMarks !== undefined ? e.overrideMarks : e.awardedMarks;
    return sum + (marks || 0);
  }, 0);

  const isAllApproved =
    structuredQuestions.length > 0 &&
    authoredQuestions.length > 0 &&
    structuredQuestions.length === authoredQuestions.length &&
    approvedEvaluations.length === structuredQuestions.length;

  const isApplied =
    appliedResults !== null ||
    Boolean(grade) ||
    approvedEvaluations.some((e) => Boolean(e.appliedGrade));
  const canApplyScore = assessmentStatus === 'Correcting' || assessmentStatus === 'Published';
  const nextGradeStatus = grade?.status === 'Graded' && assessmentStatus === 'Reviewed'
    ? 'Reviewed'
    : grade?.status === 'Reviewed' && assessmentStatus === 'Published'
      ? 'Published'
      : null;

  // Apply Grade Mutation
  const applyMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      return await evaluationsApi.apply(paperId);
    },
    onSuccess: (data) => {
      setAppliedResults(data?.data || data);
      setIsApplyModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['evaluations', paperId] });
      queryClient.invalidateQueries({ queryKey: ['student-paper', paperId] });
      queryClient.invalidateQueries({ queryKey: ['grades'] });
      queryClient.invalidateQueries({ queryKey: ['grades', 'student-paper', paperId] });
      if (onGradeApplied) onGradeApplied();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to finalize and apply grade.';
      setActionError(msg);
      setIsApplyModalOpen(false);
    },
  });

  if (structuredQuestions.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-indigo-600" />
            <h3 className="text-lg font-bold text-slate-900">
              Evaluation Summary &amp; Grade Finalization
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Review overall score and apply finalized grades and learning outcome mastery.
          </p>
        </div>

        {isApplied ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-teal-600" />
              Grade Finalized &amp; Applied
            </div>
            {assessmentStatus === 'Published' && isAllApproved && (
              <Button
                variant="outline"
                size="sm"
                icon={FileCheck2}
                disabled={applyMutation.isPending}
                isLoading={applyMutation.isPending}
                onClick={() => setIsApplyModalOpen(true)}
              >
                {t('Reapply & Update Grade')}
              </Button>
            )}
          </div>
        ) : (
          <Button
            variant="primary"
            size="sm"
            icon={FileCheck2}
            disabled={!isAllApproved || !canApplyScore || applyMutation.isPending}
            onClick={() => setIsApplyModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            Apply &amp; Finalize Grade
          </Button>
        )}
      </div>

      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      {grade && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
          <div>
            <p className="text-xs font-semibold text-indigo-950">
              {t('Persisted grade:')} {formatLocaleNumber(grade.marksObtained, language)} / {formatLocaleNumber(grade.totalMarks, language)} ({formatLocaleNumber(grade.percentage, language)}%)
            </p>
            <p className="mt-1 text-xs text-indigo-800">
              {t('Grade lifecycle status:')} <strong>{t(grade.status)}</strong>
              {grade.status === 'Reviewed' && grade.reviewedAt && ` · ${t('Reviewed')} ${formatLocaleDate(grade.reviewedAt, language, true)}`}
              {grade.status === 'Published' && grade.publishedAt && ` · ${t('Published')} ${formatLocaleDate(grade.publishedAt, language, true)}`}
            </p>
          </div>
          {nextGradeStatus && (
            <Button
              variant="primary"
              size="sm"
              disabled={gradeStatusMutation.isPending}
              isLoading={gradeStatusMutation.isPending}
              onClick={() => setPendingGradeStatus(nextGradeStatus)}
            >
              {nextGradeStatus === 'Reviewed' ? 'Review Final Grade' : 'Publish Final Grade'}
            </Button>
          )}
        </div>
      )}

      {/* Score Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Questions Approved
          </span>
          <div className="text-xl font-bold text-slate-900 font-mono">
            {approvedEvaluations.length} / {authoredQuestions.length || structuredQuestions.length}
          </div>
          <span className="text-[10px] text-slate-500">
            {proposedEvaluations.length > 0
              ? `${proposedEvaluations.length} awaiting review`
              : 'All evaluated'}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Score Awarded
          </span>
          <div className="text-xl font-bold text-indigo-600 font-mono">
            {totalAwardedMarks} / {totalPossibleMarks}
          </div>
          <span className="text-[10px] text-slate-500">
            {totalPossibleMarks > 0
              ? `${formatLocaleNumber(Math.round((totalAwardedMarks / totalPossibleMarks) * 100), language)}% ${t('overall score')}`
              : 'N/A'}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Review Status
          </span>
          <div className="pt-1">
            <StatusBadge
              status={isApplied ? 'Graded' : isAllApproved ? 'Approved' : 'In Progress'}
            />
          </div>
          <span className="text-[10px] text-slate-500 block pt-1">
            {isAllApproved ? 'Ready to finalize grade' : 'Questions pending approval'}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Assessment Total
          </span>
          <div className="text-xl font-bold text-slate-800 font-mono">
            {totalPossibleMarks} Marks
          </div>
          <span className="text-[10px] text-slate-500">
            Status: {assessmentStatus}
          </span>
        </div>
      </div>

      {/* Applied Grade Result Showcase */}
      {appliedResults && (
        <div className="p-5 rounded-xl bg-teal-50/70 border border-teal-200 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-teal-900 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 text-teal-600" />
              Grade Recorded Successfully
            </div>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-100 text-teal-800 border border-teal-300">
              Grade ID: {appliedResults.grade?._id?.slice(-8) || 'Applied'}
            </span>
          </div>

          <p className="text-xs text-teal-800 leading-relaxed">
            The student&apos;s exam submission has been officially marked and graded with total <strong>{appliedResults.grade?.marksObtained} marks</strong>. Learning outcome mastery results have been attributed to the class performance database.
          </p>

          {appliedResults.outcomeResults && appliedResults.outcomeResults.length > 0 && (
            <div className="pt-2 border-t border-teal-200 space-y-2">
              <span className="text-xs font-semibold text-teal-900">
                Learning Outcome Results:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {appliedResults.outcomeResults.map((lor, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-white border border-teal-200 text-xs text-slate-700 flex justify-between items-center"
                  >
                    <span>Learning Outcome #{idx + 1}</span>
                    <span className="font-bold text-teal-700 font-mono">
                      {lor.marksObtained} Marks
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Confirm Finalize Modal */}
      <Modal
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        title="Finalize &amp; Apply Student Grade"
        description="This will lock approved evaluations and record official grade &amp; outcome records."
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-950 space-y-2">
            <p className="font-semibold text-sm">
              {t('Total Score to Apply:')} {formatLocaleNumber(totalAwardedMarks, language)} / {formatLocaleNumber(totalPossibleMarks, language)} {t('Marks')} ({formatLocaleNumber(Math.round((totalAwardedMarks / totalPossibleMarks) * 100), language)}%)
            </p>
            <p className="text-indigo-900/80">
              All {approvedEvaluations.length} questions have been teacher-approved. Finalizing will generate the student&apos;s grade record and update learning gap mastery.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setIsApplyModalOpen(false)}
              disabled={applyMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={applyMutation.isPending}
              onClick={() => applyMutation.mutate()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              Confirm &amp; Record Grade
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(pendingGradeStatus)}
        onClose={() => setPendingGradeStatus('')}
        title={pendingGradeStatus === 'Reviewed' ? 'Review Final Grade' : 'Publish Final Grade'}
        description={`This will transition the persisted grade and its Learning Outcome results to ${pendingGradeStatus}.`}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Confirm the teacher-approved grade for {grade?.marksObtained} / {grade?.totalMarks} marks.
            This action does not approve any proposed AI evaluation.
          </p>
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
            <Button
              variant="outline"
              disabled={gradeStatusMutation.isPending}
              onClick={() => setPendingGradeStatus('')}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={gradeStatusMutation.isPending}
              onClick={() => gradeStatusMutation.mutate(pendingGradeStatus)}
            >
              Confirm {pendingGradeStatus}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
