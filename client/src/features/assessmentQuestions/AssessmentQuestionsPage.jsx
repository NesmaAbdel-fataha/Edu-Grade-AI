import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Plus,
  HelpCircle,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  Layers,
  GraduationCap,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import Modal from '../../components/ui/Modal';
import ProgressBar from '../../components/ui/ProgressBar';
import QuestionCard from './components/QuestionCard';
import QuestionFormModal from './components/QuestionFormModal';
import { assessmentsApi } from '../../api/assessments.api';
import { assessmentQuestionsApi } from '../../api/assessmentQuestions.api';
import { assessmentLearningOutcomesApi } from '../../api/assessmentLearningOutcomes.api';

export default function AssessmentQuestionsPage() {
  const { id: assessmentId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [deletingQuestion, setDeletingQuestion] = useState(null);
  const [actionError, setActionError] = useState(null);

  // 1. Fetch Assessment Details
  const {
    data: assessmentData,
    isLoading: isLoadingAssessment,
    isError: isErrorAssessment,
    error: errorAssessment,
  } = useQuery({
    queryKey: ['assessment', assessmentId],
    queryFn: () => assessmentsApi.getById(assessmentId),
    enabled: Boolean(assessmentId),
  });

  const assessment =
    assessmentData?.data?.assessment || assessmentData?.data || assessmentData?.assessment;

  // 2. Fetch Mapped Learning Outcomes for this Assessment
  const { data: mappedOutcomesData, isLoading: isLoadingMappedOutcomes } = useQuery({
    queryKey: ['assessment-learning-outcomes', assessmentId],
    queryFn: () => assessmentLearningOutcomesApi.getByAssessment(assessmentId),
    enabled: Boolean(assessmentId),
  });

  const mappedOutcomes = mappedOutcomesData?.data?.mappings || [];

  // 3. Fetch Questions for this Assessment
  const {
    data: questionsData,
    isLoading: isLoadingQuestions,
    isError: isErrorQuestions,
    error: errorQuestions,
    refetch,
  } = useQuery({
    queryKey: ['assessment-questions', assessmentId],
    queryFn: () => assessmentQuestionsApi.getByAssessment(assessmentId),
    enabled: Boolean(assessmentId),
  });

  const rawQuestions = questionsData?.data?.questions || questionsData?.data || [];
  const questionsList = [...rawQuestions].sort(
    (a, b) => (a.questionOrder ?? 0) - (b.questionOrder ?? 0)
  );

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (questionId) => {
      return await assessmentQuestionsApi.delete(questionId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessment-questions', assessmentId] });
      setDeletingQuestion(null);
      setActionError(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to delete question.';
      setActionError(msg);
    },
  });

  // Reorder Mutation
  const reorderMutation = useMutation({
    mutationFn: async ({ q1Id, q1Order, q2Id, q2Order }) => {
      await assessmentQuestionsApi.update(q1Id, { questionOrder: q1Order });
      await assessmentQuestionsApi.update(q2Id, { questionOrder: q2Order });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessment-questions', assessmentId] });
    },
    onError: (err) => {
      setActionError(err.response?.data?.message || 'Failed to reorder questions.');
    },
  });

  const handleMoveUp = (index) => {
    if (index <= 0) return;
    const current = questionsList[index];
    const prev = questionsList[index - 1];
    const currentId = current._id || current.id;
    const prevId = prev._id || prev.id;

    reorderMutation.mutate({
      q1Id: currentId,
      q1Order: prev.questionOrder ?? index - 1,
      q2Id: prevId,
      q2Order: current.questionOrder ?? index,
    });
  };

  const handleMoveDown = (index) => {
    if (index >= questionsList.length - 1) return;
    const current = questionsList[index];
    const next = questionsList[index + 1];
    const currentId = current._id || current.id;
    const nextId = next._id || next.id;

    reorderMutation.mutate({
      q1Id: currentId,
      q1Order: next.questionOrder ?? index + 1,
      q2Id: nextId,
      q2Order: current.questionOrder ?? index,
    });
  };

  const handleOpenCreate = () => {
    setEditingQuestion(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (q) => {
    setEditingQuestion(q);
    setIsFormOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!deletingQuestion) return;
    const qId = deletingQuestion._id || deletingQuestion.id;
    deleteMutation.mutate(qId);
  };

  if (isLoadingAssessment || isLoadingQuestions) {
    return <LoadingState message="Loading question studio..." />;
  }

  if (isErrorAssessment || !assessment) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate(`/assessments`)}
        >
          Back to Assessments
        </Button>
        <ErrorAlert
          title="Could not load assessment"
          message={errorAssessment?.message || 'Assessment not found.'}
        />
      </div>
    );
  }

  const isClosed = assessment.status === 'Closed';
  const totalAssessmentMarks = assessment.totalMarks || 100;
  const questionsTotalMarks = questionsList.reduce(
    (sum, q) => sum + (q.maximumMarks || 0),
    0
  );
  const remainingMarks = totalAssessmentMarks - questionsTotalMarks;
  const percentComplete = Math.min(
    100,
    Math.round((questionsTotalMarks / totalAssessmentMarks) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Top Bar Navigation & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate(`/assessments/${assessmentId}`)}
          className="self-start"
        >
          Back to Assessment Details
        </Button>

        {!isClosed && (
          <Button
            variant="primary"
            icon={Plus}
            onClick={handleOpenCreate}
            className="shrink-0 self-end sm:self-auto"
          >
            Add Question
          </Button>
        )}
      </div>

      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      {/* Assessment Context Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-700">
                {assessment.type || 'Assessment'}
              </span>
              <span className="text-xs text-slate-500">•</span>
              <span className="text-xs font-medium text-slate-600">
                {assessment.subject}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {assessment.title}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <span className="text-xs text-slate-500 font-medium block">
                Question Configuration
              </span>
              <span className="text-lg font-mono font-bold text-slate-900">
                {questionsTotalMarks} / {totalAssessmentMarks} pts
              </span>
            </div>
          </div>
        </div>

        {/* Progress Gauge */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-600" />
              Points Allocation Progress:
            </span>
            <span className="font-mono font-bold text-slate-900">
              {questionsList.length} question{questionsList.length === 1 ? '' : 's'} configured ({percentComplete}%)
            </span>
          </div>

          <ProgressBar
            value={questionsTotalMarks}
            max={totalAssessmentMarks}
            variant={
              questionsTotalMarks === totalAssessmentMarks
                ? 'success'
                : questionsTotalMarks > totalAssessmentMarks
                ? 'danger'
                : 'default'
            }
          />

          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
            {questionsTotalMarks === totalAssessmentMarks ? (
              <span className="text-emerald-600 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                All {totalAssessmentMarks} assessment points accounted for
              </span>
            ) : remainingMarks > 0 ? (
              <span className="text-amber-600 font-medium flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {remainingMarks} pts remaining to reach total assessment score
              </span>
            ) : (
              <span className="text-rose-600 font-medium flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Question points exceed assessment total by {Math.abs(remainingMarks)} pts
              </span>
            )}
            <span>
              {mappedOutcomes.length} outcome{mappedOutcomes.length === 1 ? '' : 's'} mapped
            </span>
          </div>
        </div>
      </div>

      {/* Questions List */}
      {isErrorQuestions ? (
        <ErrorAlert
          title="Could not load assessment questions"
          message={errorQuestions?.message || 'Error communicating with server.'}
          onRetry={refetch}
        />
      ) : questionsList.length === 0 ? (
        <EmptyState
          icon={HelpCircle}
          title="No questions authored yet"
          description="Create structured question items with prompt statements, expected answer keys, point weightings, and rubric criteria."
          action={
            !isClosed ? (
              <Button variant="primary" icon={Plus} onClick={handleOpenCreate}>
                Add First Question
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-4">
          {questionsList.map((question, index) => (
            <QuestionCard
              key={question._id || question.id}
              question={question}
              index={index}
              totalCount={questionsList.length}
              onEdit={handleOpenEdit}
              onDelete={(q) => setDeletingQuestion(q)}
              onMoveUp={handleMoveUp}
              onMoveDown={handleMoveDown}
              isClosed={isClosed}
            />
          ))}
        </div>
      )}

      {/* Add / Edit Question Modal */}
      <QuestionFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialData={editingQuestion}
        assessmentId={assessmentId}
        mappedOutcomes={mappedOutcomes}
        existingQuestionsCount={questionsList.length}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingQuestion)}
        onClose={() => setDeletingQuestion(null)}
        title="Delete Assessment Question"
        description="Are you sure you want to remove this authored question?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will remove <strong>{deletingQuestion?.questionNumber}</strong> ({deletingQuestion?.maximumMarks} pts).
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingQuestion(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Delete Question
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
