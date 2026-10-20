import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, FileCheck, AlertCircle } from 'lucide-react';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import Modal from '../../components/ui/Modal';
import AssessmentCard from './components/AssessmentCard';
import AssessmentFormModal from './components/AssessmentFormModal';
import { assessmentsApi } from '../../api/assessments.api';
import { classesApi } from '../../api/classes.api';

const ASSESSMENT_TYPES = [
  'Monthly Exam',
  'Weekly Assessment',
  'Homework',
  'Quiz',
  'Midterm',
  'Final Exam',
  'Practical',
  'Custom',
];

const ASSESSMENT_STATUSES = [
  'Draft',
  'ReadyForCorrection',
  'Correcting',
  'Reviewed',
  'Published',
  'Closed',
];

export default function AssessmentsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(9);

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState(null);
  const [deletingAssessment, setDeletingAssessment] = useState(null);
  const [actionError, setActionError] = useState(null);

  const queryClient = useQueryClient();

  // Load teacher classes for filter dropdown
  const { data: classesData } = useQuery({
    queryKey: ['classes', 'for-filter'],
    queryFn: () => classesApi.getAll({ limit: 100 }),
  });

  const classesList = classesData?.data?.docs || [];

  // Query Parameters
  const queryParams = {
    page,
    limit,
    ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
    ...(selectedClassId ? { classId: selectedClassId } : {}),
    ...(selectedType ? { type: selectedType } : {}),
    ...(selectedStatus ? { status: selectedStatus } : {}),
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['assessments', queryParams],
    queryFn: () => assessmentsApi.getAll(queryParams),
  });

  const pagination = data?.data || {};
  const assessmentsList = pagination.docs || (Array.isArray(data?.data) ? data.data : []);
  const totalPages = pagination.totalPages || 1;

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      return await assessmentsApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessments'] });
      setDeletingAssessment(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to delete assessment.';
      setActionError(msg);
    },
  });

  const handleOpenCreate = () => {
    setEditingAssessment(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (assessment) => {
    setEditingAssessment(assessment);
    setIsFormOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!deletingAssessment) return;
    const id = deletingAssessment._id || deletingAssessment.id;
    deleteMutation.mutate(id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Assessments</h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, configure, and monitor examination papers, tests, and homework tasks.
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          onClick={handleOpenCreate}
          className="shrink-0"
        >
          Create Assessment
        </Button>
      </div>

      {actionError && (
        <ErrorAlert
          message={actionError}
          onClose={() => setActionError(null)}
        />
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search assessments by title, subject..."
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors"
            />
          </div>

          {/* Class Filter */}
          <div className="w-full md:w-56">
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
            >
              <option value="">All Classes</option>
              {classesList.map((cls) => (
                <option key={cls._id || cls.id} value={cls._id || cls.id}>
                  {cls.name} ({cls.gradeLevel})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          <div className="w-full sm:w-auto">
            <select
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-44 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Types</option>
              {ASSESSMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-auto">
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-44 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Statuses</option>
              {ASSESSMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {(searchQuery || selectedClassId || selectedType || selectedStatus) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedClassId('');
                setSelectedType('');
                setSelectedStatus('');
                setPage(1);
              }}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium px-2 py-1"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <LoadingState message="Loading assessments..." />
      ) : isError ? (
        <ErrorAlert
          title="Could not load assessments"
          message={error?.message || 'Error communicating with server.'}
          onRetry={refetch}
        />
      ) : assessmentsList.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title={
            searchQuery || selectedClassId || selectedType || selectedStatus
              ? 'No matching assessments'
              : 'No assessments created yet'
          }
          description={
            searchQuery || selectedClassId || selectedType || selectedStatus
              ? 'Try modifying your search query or filter options.'
              : 'Create your first assessment to begin configuring questions, learning outcomes, and student paper grading.'
          }
          action={
            <Button variant="primary" icon={Plus} onClick={handleOpenCreate}>
              Create Assessment
            </Button>
          }
        />
      ) : (
        <>
          <div className="assessment-register-list grid gap-3">
            {assessmentsList.map((assessment) => (
              <AssessmentCard
                key={assessment._id || assessment.id}
                assessment={assessment}
                onEdit={handleOpenEdit}
                onDelete={(item) => setDeletingAssessment(item)}
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <p className="text-xs text-slate-500">
                Page <span className="font-semibold text-slate-700">{page}</span> of{' '}
                <span className="font-semibold text-slate-700">{totalPages}</span> ({pagination.totalDocs || 0} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Modal */}
      <AssessmentFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialData={editingAssessment}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingAssessment)}
        onClose={() => setDeletingAssessment(null)}
        title="Delete Assessment"
        description="Are you sure you want to delete this assessment?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will delete <strong>{deletingAssessment?.title}</strong> ({deletingAssessment?.subject}).
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingAssessment(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Delete Assessment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
