import React, { useCallback, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQueries, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  User,
  BookOpen,
  Calendar,
  Image as ImageIcon,
  Trash2,
  AlertCircle,
  Sparkles,
  Layers,
  BrainCircuit,
  Eye,
  ExternalLink,
  ChevronRight,
  Maximize2,
  Award,
  FileCheck2,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import StatusBadge from '../../components/ui/StatusBadge';
import Modal from '../../components/ui/Modal';
import OCRExtractionPanel from './components/OCRExtractionPanel';
import StructuredQAPanel from '../evaluation/components/StructuredQAPanel';
import AIEvaluationPanel from '../evaluation/components/AIEvaluationPanel';
import TeacherReviewPanel from '../evaluation/components/TeacherReviewPanel';
import AssessmentWorkflowControls from '../assessments/components/AssessmentWorkflowControls';
import { studentPapersApi } from '../../api/studentPapers.api';
import { gradesApi } from '../../api/grades.api';
import { evaluationsApi } from '../../api/evaluations.api';
import { structuredQuestionAnswersApi } from '../../api/structuredQuestionAnswers.api';
import { useLocale } from '../../i18n/LocaleProvider';
import { formatLocaleDate } from '../../i18n/translations';
import { getQuestionsForPaper } from './studentPaperQuestionsState';
import { deriveEvaluationStatus } from './evaluationStatus';

export default function StudentPaperDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language, t } = useLocale();

  const [activeTab, setActiveTab] = useState('pipeline'); // 'pipeline' | 'ocr' | 'qa' | 'evaluation'
  const [previewImage, setPreviewImage] = useState(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [structuredQuestionState, setStructuredQuestionState] = useState({
    paperId: null,
    questions: [],
  });
  const [failedImages, setFailedImages] = useState({});

  // Fetch Paper by ID
  const {
    data: paperData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['student-paper', id],
    queryFn: () => studentPapersApi.getById(id),
    enabled: Boolean(id),
  });

  const paper = paperData?.data?.paper || paperData?.data || paperData?.paper;
  const assessmentStatus = paper?.assessment?.status || 'Draft';
  const { data: publishedGradeResponse, isSuccess: hasCheckedPublishedGrade } = useQuery({
    queryKey: ['grades', 'student-paper', id],
    queryFn: () => gradesApi.getAll({ studentPaper: id, limit: 1 }),
    enabled: Boolean(id),
  });

  // Evaluation chip source of truth: the grade document for this paper plus the
  // current evaluations of its structured answers. The paper's correctionStatus
  // field is not maintained after Apply & Finalize Grade, so it is not used.
  const { data: paperQuestionsResponse } = useQuery({
    queryKey: ['structured-question-answers', id],
    queryFn: () => structuredQuestionAnswersApi.getByPaper(id),
    enabled: Boolean(id) && paper?.ocrStatus === 'Completed',
  });
  const paperQuestions =
    paperQuestionsResponse?.data?.questions ||
    (Array.isArray(paperQuestionsResponse?.data) ? paperQuestionsResponse.data : []);
  const currentEvaluationQueries = useQueries({
    queries: paperQuestions.map((question) => {
      const structuredQuestionAnswerId = question._id || question.id;
      return {
        queryKey: ['evaluations', id, 'current', structuredQuestionAnswerId],
        queryFn: () => evaluationsApi.getCurrent(structuredQuestionAnswerId),
        enabled: Boolean(structuredQuestionAnswerId),
        retry: false,
        staleTime: 15000,
      };
    }),
  });
  const currentEvaluations = currentEvaluationQueries
    .map((query) => query.data?.data?.evaluation || query.data?.evaluation || null)
    .filter(Boolean);
  const paperGrade = (publishedGradeResponse?.data?.docs || [])[0] || null;
  const evaluationStatus = deriveEvaluationStatus({
    grade: paperGrade,
    evaluations: currentEvaluations,
  });
  const publishedAt = paper?.assessment?.publishedAt || paper?.assessment?.updatedAt;
  const paperCreatedAt = new Date(paper?.createdAt).getTime();
  const assessmentPublishedAt = new Date(publishedAt).getTime();
  const publishedPaperCanCorrect = assessmentStatus === 'Published' &&
    hasCheckedPublishedGrade &&
    !(publishedGradeResponse?.data?.docs || []).length &&
    paper?.correctionStatus === 'Pending' &&
    paper?.teacherReviewStatus === 'Pending' &&
    Number.isFinite(paperCreatedAt) &&
    Number.isFinite(assessmentPublishedAt) &&
    paperCreatedAt > assessmentPublishedAt;
  const structuredQuestions = getQuestionsForPaper(structuredQuestionState, id);
  const handleQuestionsLoaded = useCallback((questions) => {
    setStructuredQuestionState({ paperId: id, questions });
  }, [id]);

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async () => {
      return await studentPapersApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-papers'] });
      queryClient.invalidateQueries({ queryKey: ['student-papers-by-assessment'] });
      navigate('/papers');
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to delete student paper.';
      setActionError(msg);
      setIsDeleteOpen(false);
    },
  });

  if (isLoading) {
    return <LoadingState message="Loading student paper details..." />;
  }

  if (isError || !paper) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate('/papers')}
        >
          Back to Student Papers
        </Button>
        <ErrorAlert
          title="Could not load student paper"
          message={
            error?.response?.data?.message ||
            error?.message ||
            'The requested student paper could not be found.'
          }
          onRetry={refetch}
        />
      </div>
    );
  }

  const student = paper.student || {};
  const assessment = paper.assessment || {};
  const studentName =
    student.fullName ||
    `${student.firstName || ''} ${student.lastName || ''}`.trim() ||
    'Student';
  const rollNumber = student.rollNumber || '';
  const assessmentId = assessment._id || assessment.id;
  const assessmentTitle = assessment.title || 'Assessment';
  const classId = assessment.class?._id || assessment.class?.id || assessment.class;
  const className = assessment.class?.name || 'Class';
  const uploadedImages = paper.uploadedImages || [];
  const dateFormatted = paper.createdAt
    ? formatLocaleDate(paper.createdAt, language, true)
    : 'N/A';

  return (
    <div className="space-y-6">
      {/* Top Navigation & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Button
          variant="outline"
          size="sm"
          icon={ArrowLeft}
          onClick={() => navigate('/papers')}
          className="self-start"
        >
          Back to Student Papers
        </Button>

        <Button
          variant="outline"
          size="sm"
          icon={Trash2}
          onClick={() => setIsDeleteOpen(true)}
          className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200 self-end sm:self-auto"
        >
          Delete Submission
        </Button>
      </div>

      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      {/* Main Header Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shrink-0 shadow-md shadow-indigo-600/20">
              {studentName.charAt(0)}
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900 leading-tight">
                  <span data-user-content>{studentName}</span>
                </h1>
                {rollNumber && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                    Roll: {rollNumber}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                <Link
                  to={`/assessments/${assessmentId}`}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-indigo-500" />
                  <span data-user-content>{assessmentTitle}</span>
                </Link>
                <span>•</span>
                {classId ? (
                  <Link
                    to={`/classes/${classId}`}
                    className="hover:underline text-slate-700"
                  >
                    <span data-user-content>{className}</span>
                  </Link>
                ) : (
                  <span>{className}</span>
                )}
                <span>•</span>
                <span className="flex items-center gap-1 text-slate-500 text-xs">
                  <Calendar className="w-3.5 h-3.5" />
                  Submitted: {dateFormatted}
                </span>
              </div>
            </div>
          </div>

          {/* Workflow Badges */}
          <div className="flex flex-wrap items-center sm:justify-end gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100 shrink-0">
            <div className="text-right space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span>OCR Status:</span>
                <StatusBadge status={paper.ocrStatus || 'Pending'} />
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span>Evaluation:</span>
                <StatusBadge status={evaluationStatus} />
              </div>
            </div>
          </div>
        </div>

        {/* Workflow Phase Indicator Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab('pipeline')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 ${
              activeTab === 'pipeline'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Complete Review Workspace
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ocr')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 ${
              activeTab === 'ocr'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            1. Scans &amp; OCR
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('qa')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 ${
              activeTab === 'qa'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            2. Structured Q&amp;A
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('evaluation')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 ${
              activeTab === 'evaluation'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            3. AI Evaluation &amp; Review
          </button>
        </div>
      </div>

      <AssessmentWorkflowControls assessment={assessment} studentPaperId={id} />

      {assessmentStatus === 'Published' && !publishedPaperCanCorrect && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {t('Published assessment OCR and answer structuring are limited to new papers without an existing grade. Evaluation and score application remain available for existing papers.')}
        </p>
      )}

      {/* SECTION 1: Paper Scans & OCR (Visible on 'pipeline' or 'ocr' tabs) */}
      {(activeTab === 'pipeline' || activeTab === 'ocr') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Uploaded Paper Images (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-indigo-600" />
                  Submitted Paper Scans
                </h3>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  {uploadedImages.length} Image{uploadedImages.length === 1 ? '' : 's'}
                </span>
              </div>

              {uploadedImages.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-4 text-center">
                  No images attached to this student paper.
                </p>
              ) : (
                <div className="space-y-3">
                  {uploadedImages.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3] cursor-pointer"
                      onClick={() => setPreviewImage({ url: imgUrl, page: idx + 1 })}
                    >
                      {failedImages[imgUrl] ? (
                        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-slate-50 text-slate-500">
                          <AlertCircle className="w-8 h-8 text-slate-400 mb-1.5" />
                          <p className="text-xs font-semibold text-slate-700">
                            Student paper image unavailable
                          </p>
                          <p className="text-[10px] text-slate-400">Page {idx + 1}</p>
                        </div>
                      ) : (
                        <>
                          <img
                            src={imgUrl}
                            alt={`Student Paper Page ${idx + 1}`}
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [imgUrl]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end justify-between p-3">
                            <span className="text-xs font-mono font-bold text-white bg-slate-900/80 px-2 py-1 rounded backdrop-blur-sm border border-slate-700">
                              Page {idx + 1}
                            </span>
                            <span className="text-xs text-indigo-300 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity font-medium">
                              <Maximize2 className="w-3.5 h-3.5" />
                              Enlarge
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: OCR Extraction Panel (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <OCRExtractionPanel
              paperId={id}
              ocrStatus={paper.ocrStatus || 'Pending'}
              publishedPaperCanCorrect={publishedPaperCanCorrect}
              assessmentStatus={assessmentStatus}
              onStatusUpdated={() => refetch()}
            />
          </div>
        </div>
      )}

      {/* SECTION 2: Structured Question Answers (Visible on 'pipeline' or 'qa' tabs) */}
      <div hidden={activeTab !== 'pipeline' && activeTab !== 'qa'}>
        <StructuredQAPanel
          key={id}
          paperId={id}
          assessmentId={assessmentId}
          ocrStatus={paper.ocrStatus || 'Pending'}
          publishedPaperCanCorrect={publishedPaperCanCorrect}
          assessmentStatus={assessmentStatus}
          onQuestionsLoaded={handleQuestionsLoaded}
        />
      </div>

      {/* SECTION 3: AI Evaluation & Teacher Review (Visible on 'pipeline' or 'evaluation' tabs) */}
      {(activeTab === 'pipeline' || activeTab === 'evaluation') && (
        <div className="space-y-6">
          <AIEvaluationPanel
            key={id}
            paperId={id}
            assessmentId={assessmentId}
            assessmentStatus={assessmentStatus}
            structuredQuestions={structuredQuestions}
            onEvaluationsUpdated={() => refetch()}
          />

          <TeacherReviewPanel
            key={id}
            paperId={id}
            assessmentId={assessmentId}
            assessmentStatus={assessmentStatus}
            structuredQuestions={structuredQuestions}
            onGradeApplied={() => refetch()}
          />
        </div>
      )}

      {/* Enlarge Image Modal */}
      <Modal
        isOpen={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        title={`Student Answer Paper — Page ${previewImage?.page || 1}`}
        size="lg"
      >
        <div className="space-y-4">
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-950 flex items-center justify-center max-h-[70vh] min-h-[250px]">
            {failedImages[previewImage?.url] ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 flex flex-col items-center justify-center space-y-2 w-full">
                <AlertCircle className="w-10 h-10 text-slate-400" />
                <p className="text-sm font-semibold text-slate-700">
                  Student paper image unavailable
                </p>
                <p className="text-xs text-slate-400 font-mono break-all max-w-md">
                  {previewImage?.url}
                </p>
              </div>
            ) : (
              <img
                src={previewImage?.url}
                alt={`Page ${previewImage?.page}`}
                onError={() =>
                  setFailedImages((prev) => ({
                    ...prev,
                    [previewImage?.url]: true,
                  }))
                }
                className="max-h-[70vh] w-auto object-contain"
              />
            )}
          </div>
          <div className="flex justify-between items-center text-xs text-slate-500 pt-2">
            <span>
              {studentName} • {assessmentTitle}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreviewImage(null)}
            >
              Close Preview
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Delete Student Paper"
        description="Are you sure you want to delete this student submission?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will delete the submission for <strong>{studentName}</strong>, including all uploaded images and OCR extractions.
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setIsDeleteOpen(false)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              Delete Paper
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
