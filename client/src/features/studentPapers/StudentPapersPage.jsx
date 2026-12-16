import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  FileText,
  AlertCircle,
  Filter,
  Layers,
  BrainCircuit,
  BookOpen,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import Modal from '../../components/ui/Modal';
import StudentPaperTable from './components/StudentPaperTable';
import StudentPaperCard from './components/StudentPaperCard';
import StudentPaperUploadModal from './components/StudentPaperUploadModal';
import { assessmentsApi } from '../../api/assessments.api';
import { studentPapersApi } from '../../api/studentPapers.api';
import { gradesApi } from '../../api/grades.api';
import { evaluationsApi } from '../../api/evaluations.api';
import { deriveEvaluationStatus } from './evaluationStatus';

export default function StudentPapersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const assessmentParam = searchParams.get('assessmentId') || '';
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(assessmentParam);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOcrStatus, setSelectedOcrStatus] = useState('');
  const [selectedGradingStatus, setSelectedGradingStatus] = useState('');

  // Modal States
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [deletingPaper, setDeletingPaper] = useState(null);
  const [actionError, setActionError] = useState(null);

  // 1. Fetch Teacher's Assessments
  const {
    data: assessmentsData,
    isLoading: isLoadingAssessments,
    isError: isErrorAssessments,
  } = useQuery({
    queryKey: ['assessments', 'for-papers-page'],
    queryFn: () => assessmentsApi.getAll({ limit: 100 }),
  });

  const assessmentsList =
    assessmentsData?.data?.docs ||
    (Array.isArray(assessmentsData?.data) ? assessmentsData.data : []);

  // Default active assessment ID
  const activeAssessmentId =
    selectedAssessmentId ||
    (assessmentsList.length > 0 ? assessmentsList[0]._id || assessmentsList[0].id : '');

  // 2. Fetch Papers for Active Assessment
  const {
    data: papersData,
    isLoading: isLoadingPapers,
    isError: isErrorPapers,
    error: errorPapers,
    refetch,
  } = useQuery({
    queryKey: ['student-papers-by-assessment', activeAssessmentId],
    queryFn: () => studentPapersApi.getByAssessment(activeAssessmentId),
    enabled: Boolean(activeAssessmentId),
  });

  const rawPapers = papersData?.data?.papers || papersData?.data || [];

  // Real evaluation status per paper: the grade document for that paper, then
  // its current evaluations. correctionStatus is never updated after grading,
  // so it is not used for display.
  const { data: gradesResponse } = useQuery({
    queryKey: ['grades', 'assessment', activeAssessmentId],
    queryFn: () => gradesApi.getAll({ assessmentId: activeAssessmentId, limit: 200 }),
    enabled: Boolean(activeAssessmentId),
  });
  const { data: evaluationSummaryResponse } = useQuery({
    queryKey: ['evaluations', 'assessment-summary', activeAssessmentId],
    queryFn: () => evaluationsApi.getAssessmentSummary(activeAssessmentId),
    enabled: Boolean(activeAssessmentId),
  });

  const gradeByPaperId = useMemo(() => {
    const map = new Map();
    for (const grade of gradesResponse?.data?.docs || []) {
      const paperId = grade.studentPaper?._id || grade.studentPaper?.id || grade.studentPaper;
      if (paperId) map.set(String(paperId), grade);
    }
    return map;
  }, [gradesResponse]);

  const evaluationsByPaperId = useMemo(() => {
    const map = new Map();
    for (const entry of evaluationSummaryResponse?.data?.papers || []) {
      if (!entry?.studentPaper) continue;
      map.set(String(entry.studentPaper), (entry.statuses || []).map((status) => ({ status })));
    }
    return map;
  }, [evaluationSummaryResponse]);

  const resolveEvaluationStatus = (paper) => {
    const paperId = String(paper?._id || paper?.id || '');
    return deriveEvaluationStatus({
      grade: gradeByPaperId.get(paperId) || null,
      evaluations: evaluationsByPaperId.get(paperId) || [],
    });
  };

  // Filter papers locally
  const filteredPapers = rawPapers.filter((paper) => {
    const student = paper.student || {};
    const studentName = (student.fullName || `${student.firstName || ''} ${student.lastName || ''}`).toLowerCase();
    const rollNumber = (student.rollNumber || '').toLowerCase();
    const q = searchQuery.toLowerCase().trim();

    if (q && !studentName.includes(q) && !rollNumber.includes(q)) {
      return false;
    }
    if (selectedOcrStatus && paper.ocrStatus !== selectedOcrStatus) {
      return false;
    }
    if (selectedGradingStatus && resolveEvaluationStatus(paper) !== selectedGradingStatus) {
      return false;
    }
    return true;
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (paperId) => {
      return await studentPapersApi.delete(paperId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-papers-by-assessment', activeAssessmentId] });
      setDeletingPaper(null);
      setActionError(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to delete student paper.';
      setActionError(msg);
    },
  });

  const handleDeleteConfirm = () => {
    if (!deletingPaper) return;
    const id = deletingPaper._id || deletingPaper.id;
    deleteMutation.mutate(id);
  };

  const handleAssessmentChange = (id) => {
    setSelectedAssessmentId(id);
    setSearchParams(id ? { assessmentId: id } : {});
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Student Papers</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage student answer papers, scan uploads, and OCR extraction status.
          </p>
        </div>

        <Button
          variant="primary"
          icon={Plus}
          onClick={() => setIsUploadOpen(true)}
          className="shrink-0 self-start sm:self-auto"
        >
          Upload Student Paper
        </Button>
      </div>

      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Assessment Selector */}
          <div className="w-full md:w-80">
            <select
              value={activeAssessmentId}
              onChange={(e) => handleAssessmentChange(e.target.value)}
              disabled={isLoadingAssessments || assessmentsList.length === 0}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors font-medium text-slate-900"
            >
              {assessmentsList.length === 0 ? (
                <option value="" disabled>
                  {isLoadingAssessments ? 'Loading assessments...' : 'No assessments found'}
                </option>
              ) : (
                assessmentsList.map((a) => {
                  const id = a._id || a.id;
                  const className = a.class?.name || 'Class';
                  return (
                    <option key={id} value={id}>
                      {a.title} ({className})
                    </option>
                  );
                })
              )}
            </select>
          </div>

          {/* Student Search */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student by name or roll number..."
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors"
            />
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          <div className="w-full sm:w-auto">
            <select
              value={selectedOcrStatus}
              onChange={(e) => setSelectedOcrStatus(e.target.value)}
              className="w-full sm:w-44 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All OCR Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
              <option value="Completed">Completed</option>
              <option value="Failed">Failed</option>
            </select>
          </div>

          <div className="w-full sm:w-auto">
            <select
              value={selectedGradingStatus}
              onChange={(e) => setSelectedGradingStatus(e.target.value)}
              className="w-full sm:w-44 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Evaluation Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Approved">Approved</option>
              <option value="Graded">Graded</option>
              <option value="Published">Published</option>
            </select>
          </div>

          {(searchQuery || selectedOcrStatus || selectedGradingStatus) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedOcrStatus('');
                setSelectedGradingStatus('');
              }}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium px-2 py-1"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Content Area */}
      {isLoadingAssessments || (isLoadingPapers && activeAssessmentId) ? (
        <LoadingState message="Loading submitted student papers..." />
      ) : isErrorPapers ? (
        <ErrorAlert
          title="Could not load student papers"
          message={errorPapers?.message || 'Error communicating with server.'}
          onRetry={refetch}
        />
      ) : assessmentsList.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No assessments available"
          description="Create an assessment first before uploading and managing student answer papers."
        />
      ) : filteredPapers.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={
            searchQuery || selectedOcrStatus || selectedGradingStatus
              ? 'No matching student papers'
              : 'No papers uploaded for this assessment'
          }
          description={
            searchQuery || selectedOcrStatus || selectedGradingStatus
              ? 'Try adjusting your search or status filter options.'
              : 'Upload scanned student answer sheets to extract handwritten text and begin grading.'
          }
          action={
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => setIsUploadOpen(true)}
            >
              Upload First Student Paper
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <StudentPaperTable
              papers={filteredPapers}
              onDelete={(p) => setDeletingPaper(p)}
              resolveEvaluationStatus={resolveEvaluationStatus}
            />
          </div>

          {/* Mobile Cards Grid View */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {filteredPapers.map((paper) => (
              <StudentPaperCard
                key={paper._id || paper.id}
                paper={paper}
                onDelete={(p) => setDeletingPaper(p)}
                evaluationStatus={resolveEvaluationStatus(paper)}
              />
            ))}
          </div>
        </>
      )}

      {/* Upload Modal */}
      <StudentPaperUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        presetAssessmentId={activeAssessmentId}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingPaper)}
        onClose={() => setDeletingPaper(null)}
        title="Delete Student Paper"
        description="Are you sure you want to delete this student paper submission?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will remove the paper submission for{' '}
              <strong>
                {deletingPaper?.student?.fullName ||
                  deletingPaper?.student?.firstName ||
                  'this student'}
              </strong>
              , along with any OCR extractions.
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingPaper(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Delete Paper
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
