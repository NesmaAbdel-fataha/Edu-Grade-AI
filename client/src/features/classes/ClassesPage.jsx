import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Filter, BookOpen, AlertCircle } from 'lucide-react';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import Modal from '../../components/ui/Modal';
import ClassCard from './components/ClassCard';
import ClassFormModal from './components/ClassFormModal';
import { classesApi } from '../../api/classes.api';

export default function ClassesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(9);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [deletingClass, setDeletingClass] = useState(null);
  const [actionError, setActionError] = useState(null);

  const queryClient = useQueryClient();

  // Query parameters
  const queryParams = {
    page,
    limit,
    ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
    ...(selectedSubject ? { subject: selectedSubject } : {}),
    ...(selectedSemester ? { semester: selectedSemester } : {}),
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['classes', queryParams],
    queryFn: () => classesApi.getAll(queryParams),
  });

  const pagination = data?.data || {};
  const classesList = pagination.docs || [];
  const totalPages = pagination.totalPages || 1;

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (classId) => {
      return await classesApi.delete(classId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      setDeletingClass(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to delete class.';
      setActionError(msg);
    },
  });

  const handleOpenCreate = () => {
    setEditingClass(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (classItem) => {
    setEditingClass(classItem);
    setIsFormOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!deletingClass) return;
    const id = deletingClass._id || deletingClass.id;
    deleteMutation.mutate(id);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Classrooms</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your teaching sections, curricula, and student rosters.
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          onClick={handleOpenCreate}
          className="shrink-0"
        >
          Create Class
        </Button>
      </div>

      {actionError && (
        <ErrorAlert
          message={actionError}
          onClose={() => setActionError(null)}
        />
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search classes by name or subject..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <input
            type="text"
            value={selectedSubject}
            onChange={(e) => {
              setSelectedSubject(e.target.value);
              setPage(1);
            }}
            placeholder="Filter subject..."
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors w-full md:w-40"
          />

          <input
            type="text"
            value={selectedSemester}
            onChange={(e) => {
              setSelectedSemester(e.target.value);
              setPage(1);
            }}
            placeholder="Filter semester..."
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors w-full md:w-40"
          />
        </div>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <LoadingState message="Loading classrooms..." />
      ) : isError ? (
        <ErrorAlert
          title="Could not load classes"
          message={error?.message || 'An error occurred while communicating with the server.'}
          onRetry={refetch}
        />
      ) : classesList.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={searchQuery || selectedSubject || selectedSemester ? 'No matching classes' : 'No classrooms created yet'}
          description={
            searchQuery || selectedSubject || selectedSemester
              ? 'Try modifying your search or filter criteria.'
              : 'Create your first classroom section to start organizing students and assessments.'
          }
          action={
            <Button variant="primary" icon={Plus} onClick={handleOpenCreate}>
              Create Class
            </Button>
          }
        />
      ) : (
        <>
          {/* Classes Cards Grid */}
          <div className="classroom-register-list grid gap-3">
            {classesList.map((classItem) => (
              <ClassCard
                key={classItem._id || classItem.id}
                classItem={classItem}
                onEdit={handleOpenEdit}
                onDelete={(cls) => setDeletingClass(cls)}
              />
            ))}
          </div>

          {/* Pagination Controls */}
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
      <ClassFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialData={editingClass}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingClass)}
        onClose={() => setDeletingClass(null)}
        title="Delete Classroom"
        description="Are you sure you want to delete this class?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will remove <strong>{deletingClass?.name}</strong> from your active classes list.
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingClass(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Delete Class
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
