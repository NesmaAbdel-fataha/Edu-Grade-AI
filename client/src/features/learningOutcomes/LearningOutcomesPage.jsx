import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, GraduationCap, AlertCircle, Filter } from 'lucide-react';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import Modal from '../../components/ui/Modal';
import LearningOutcomeCard from './components/LearningOutcomeCard';
import LearningOutcomeFormModal from './components/LearningOutcomeFormModal';
import { learningOutcomesApi } from '../../api/learningOutcomes.api';
import { classesApi } from '../../api/classes.api';

export default function LearningOutcomesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(12);

  // Modal States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingOutcome, setEditingOutcome] = useState(null);
  const [deletingOutcome, setDeletingOutcome] = useState(null);
  const [actionError, setActionError] = useState(null);

  const queryClient = useQueryClient();

  // Fetch Teacher's classes to obtain available subjects
  const { data: classesData } = useQuery({
    queryKey: ['classes', 'subjects-filter'],
    queryFn: () => classesApi.getAll({ limit: 100 }),
  });

  const availableClasses = classesData?.data?.docs || [];
  const subjects = Array.from(
    new Set(availableClasses.map((cls) => cls.subject).filter(Boolean))
  );

  // Query params
  const queryParams = {
    page,
    limit,
    ...(selectedSubject ? { subject: selectedSubject } : {}),
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['learning-outcomes', queryParams],
    queryFn: () => learningOutcomesApi.getAll(queryParams),
  });

  const pagination = data?.data || {};
  const allOutcomes = pagination.docs || (Array.isArray(data?.data) ? data.data : []);
  const totalPages = pagination.totalPages || 1;

  // Filter outcomes by search query on code or title
  const filteredOutcomes = allOutcomes.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.code?.toLowerCase().includes(q) ||
      item.title?.toLowerCase().includes(q) ||
      item.subject?.toLowerCase().includes(q) ||
      item.description?.toLowerCase().includes(q)
    );
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      return await learningOutcomesApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['learning-outcomes'] });
      setDeletingOutcome(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to delete learning outcome.';
      setActionError(msg);
    },
  });

  const handleOpenCreate = () => {
    setEditingOutcome(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (outcome) => {
    setEditingOutcome(outcome);
    setIsFormOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!deletingOutcome) return;
    const id = deletingOutcome._id || deletingOutcome.id;
    deleteMutation.mutate(id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Learning Outcomes</h1>
          <p className="text-sm text-slate-500 mt-1">
            Define curricular standards, competencies, and mastery objectives across your subjects.
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          onClick={handleOpenCreate}
          className="shrink-0"
        >
          Create Learning Outcome
        </Button>
      </div>

      {actionError && (
        <ErrorAlert
          message={actionError}
          onClose={() => setActionError(null)}
        />
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search outcomes by code, title, or keywords..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors"
          />
        </div>

        {subjects.length > 0 && (
          <div className="w-full md:w-64">
            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors"
            >
              <option value="">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Content Area */}
      {isLoading ? (
        <LoadingState message="Loading learning outcomes..." />
      ) : isError ? (
        <ErrorAlert
          title="Could not load learning outcomes"
          message={error?.message || 'An error occurred communicating with the server.'}
          onRetry={refetch}
        />
      ) : filteredOutcomes.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={searchQuery || selectedSubject ? 'No matching learning outcomes' : 'No learning outcomes defined yet'}
          description={
            searchQuery || selectedSubject
              ? 'Try modifying your search or subject filter.'
              : 'Create learning outcomes to map curriculum objectives and enable automated mastery tracking.'
          }
          action={
            <Button variant="primary" icon={Plus} onClick={handleOpenCreate}>
              Create Learning Outcome
            </Button>
          }
        />
      ) : (
        <>
          <div className="outcome-register-list grid gap-3">
            {filteredOutcomes.map((outcome) => (
              <LearningOutcomeCard
                key={outcome._id || outcome.id}
                outcome={outcome}
                onEdit={handleOpenEdit}
                onDelete={(item) => setDeletingOutcome(item)}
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
      <LearningOutcomeFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialData={editingOutcome}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingOutcome)}
        onClose={() => setDeletingOutcome(null)}
        title="Delete Learning Outcome"
        description="Are you sure you want to delete this learning outcome?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will remove <strong>{deletingOutcome?.code} - {deletingOutcome?.title}</strong> from active outcomes.
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingOutcome(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Delete Outcome
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
