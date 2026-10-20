import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  BookOpen,
  Layers,
  Edit2,
  Sparkles,
  Info,
  ListOrdered,
  ArrowRight,
  HelpCircle,
  FileText,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import AssessmentFormModal from './components/AssessmentFormModal';
import AssessmentWorkflowControls from './components/AssessmentWorkflowControls';
import AssessmentLearningOutcomes from './components/AssessmentLearningOutcomes';
import { assessmentsApi } from '../../api/assessments.api';
import { assessmentQuestionsApi } from '../../api/assessmentQuestions.api';
import AssessmentExamPaperWorkflow from './components/AssessmentExamPaperWorkflow';
import AssessmentAnswerKeyWorkflow from './components/AssessmentAnswerKeyWorkflow';
import { useLocale } from '../../i18n/LocaleProvider';
import { formatLocaleDate } from '../../i18n/translations';

export default function AssessmentDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { language } = useLocale();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Fetch Assessment details
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['assessment', id],
    queryFn: () => assessmentsApi.getById(id),
    enabled: Boolean(id),
  });

  const assessment = data?.data?.assessment || data?.data || data?.assessment;

  // Fetch Questions for this assessment
  const { data: questionsData } = useQuery({
    queryKey: ['assessment-questions', id],
    queryFn: () => assessmentQuestionsApi.getByAssessment(id),
    enabled: Boolean(id),
  });

  const questionsList = questionsData?.data?.questions || questionsData?.data || [];
  const questionsTotalMarks = questionsList.reduce(
    (sum, q) => sum + (q.maximumMarks || 0),
    0
  );

  if (isLoading) {
    return <LoadingState message="Loading assessment details..." />;
  }

  if (isError || !assessment) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate('/assessments')}
        >
          Back to Assessments
        </Button>
        <ErrorAlert
          title="Could not load assessment"
          message={error?.message || 'The requested assessment could not be retrieved.'}
          onRetry={refetch}
        />
      </div>
    );
  }

  const classId =
    assessment.class?._id ||
    (typeof assessment.class === 'string' ? assessment.class : '');
  const className =
    assessment.class?.name || (typeof assessment.class === 'string' ? 'Class' : 'Class');
  const classGrade = assessment.class?.gradeLevel || '';
  const isClosed = assessment.status === 'Closed';

  return (
    <div className="space-y-6">
      {/* Top Navigation & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate('/assessments')}
          className="self-start"
        >
          Back to Assessments
        </Button>

        <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
          <Button
            variant="primary"
            size="sm"
            icon={ListOrdered}
            onClick={() => navigate(`/assessments/${id}/questions`)}
          >
            Manage Questions
          </Button>

          <Button
            variant="outline"
            size="sm"
            icon={FileText}
            onClick={() => navigate(`/papers?assessmentId=${id}`)}
          >
            Student Papers
          </Button>

          {!isClosed && (
            <Button
              variant="outline"
              size="sm"
              icon={Edit2}
              onClick={() => setIsEditModalOpen(true)}
            >
              Edit Assessment
            </Button>
          )}

        </div>
      </div>

      <AssessmentWorkflowControls assessment={assessment} />

      {/* Main Header Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                {assessment.type || 'Custom Assessment'}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-slate-900 leading-tight">
              {assessment.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <Link
                to={`/classes/${classId}`}
                className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                {className} {classGrade ? `(${classGrade})` : ''}
              </Link>
              <span>•</span>
              <span className="font-medium text-slate-700">{assessment.subject}</span>
              <span>•</span>
              <span className="flex items-center gap-1.5 text-slate-500">
                <Calendar className="w-4 h-4 text-slate-400" />
                {assessment.date ? formatLocaleDate(assessment.date, language) : 'No date set'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-1 bg-slate-50 p-4 rounded-xl border border-slate-100 shrink-0">
            <span className="text-xs text-slate-500 font-medium">Maximum Score</span>
            <span className="text-2xl font-mono font-bold text-slate-900">
              {assessment.totalMarks || 100} <span className="text-sm font-normal text-slate-500">pts</span>
            </span>
          </div>
        </div>

        {assessment.notes && (
          <div className="pt-3 border-t border-slate-100">
            <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Instructions / Notes
            </h4>
            <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
              {assessment.notes}
            </p>
          </div>
        )}
      </div>

      {/* Target Learning Outcomes Relationship Section */}
      <AssessmentLearningOutcomes
        assessmentId={id}
        assessmentTotalMarks={assessment.totalMarks || 100}
        subject={assessment.subject}
        isClosed={isClosed}
      />

      <AssessmentExamPaperWorkflow
        assessmentId={id}
        assessmentStatus={assessment.status}
        assessmentTotalMarks={assessment.totalMarks}
        existingQuestions={questionsList}
      />
      <AssessmentAnswerKeyWorkflow
        assessmentId={id}
        assessmentStatus={assessment.status}
        questions={questionsList}
      />

      {/* Assessment Questions Summary & Entry Studio */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-indigo-50 text-indigo-700">
              <ListOrdered className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Assessment Questions & Rubric Builder
              </h3>
              <p className="text-xs text-slate-500">
                {questionsList.length} question{questionsList.length === 1 ? '' : 's'} authored • {questionsTotalMarks} of {assessment.totalMarks || 100} points configured
              </p>
            </div>
          </div>
        </div>

        <Button
          variant="primary"
          icon={ArrowRight}
          onClick={() => navigate(`/assessments/${id}/questions`)}
        >
          Open Question Studio
        </Button>
      </div>

      {/* Edit Modal */}
      <AssessmentFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        initialData={assessment}
      />

    </div>
  );
}
