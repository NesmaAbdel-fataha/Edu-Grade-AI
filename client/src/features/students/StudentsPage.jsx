import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Upload, Search, Users, AlertCircle } from 'lucide-react';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import Modal from '../../components/ui/Modal';
import StudentTable from './components/StudentTable';
import StudentFormModal from './components/StudentFormModal';
import StudentImportModal from './components/StudentImportModal';
import { studentsApi } from '../../api/students.api';
import { classesApi } from '../../api/classes.api';

export default function StudentsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(15);

  // Modal states
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(null);
  const [actionError, setActionError] = useState(null);

  const queryClient = useQueryClient();

  // Fetch Classes for dropdown filter
  const { data: classesData } = useQuery({
    queryKey: ['classes', { limit: 100 }],
    queryFn: () => classesApi.getAll({ limit: 100 }),
  });

  const availableClasses = classesData?.data?.docs || [];

  // Query parameters
  const queryParams = {
    page,
    limit,
    ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
    ...(selectedClassId ? { classId: selectedClassId } : {}),
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['students', queryParams],
    queryFn: () => studentsApi.getAll(queryParams),
  });

  const pagination = data?.data || {};
  const studentsList = pagination.docs || [];
  const totalPages = pagination.totalPages || 1;

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (studentId) => {
      return await studentsApi.delete(studentId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      setDeletingStudent(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to delete student.';
      setActionError(msg);
    },
  });

  const handleDeleteConfirm = () => {
    if (!deletingStudent) return;
    const id = deletingStudent._id || deletingStudent.id;
    deleteMutation.mutate(id);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Students</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage students and their classroom assignments.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            icon={Upload}
            onClick={() => setIsImportOpen(true)}
          >
            Import Excel
          </Button>
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => {
              setEditingStudent(null);
              setIsAddOpen(true);
            }}
          >
            Add Student
          </Button>
        </div>
      </div>

      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      {/* Search & Class Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search students by name or roll number..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors"
          />
        </div>

        <div className="w-full sm:w-64">
          <select
            value={selectedClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors"
          >
            <option value="">All Classrooms</option>
            {availableClasses.map((cls) => (
              <option key={cls._id || cls.id} value={cls._id || cls.id}>
                {cls.name} ({cls.subject})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <LoadingState message="Loading student roster..." />
      ) : isError ? (
        <ErrorAlert
          title="Could not load students"
          message={error?.message || 'An error occurred while communicating with the server.'}
          onRetry={refetch}
        />
      ) : studentsList.length === 0 ? (
        <EmptyState
          icon={Users}
          title={searchQuery || selectedClassId ? 'No matching students' : 'No students found'}
          description={
            searchQuery || selectedClassId
              ? 'Try modifying your search query or classroom filter.'
              : 'Add individual students or import an Excel roster to populate your class lists.'
          }
          action={
            <div className="flex gap-2">
              <Button
                variant="primary"
                icon={Plus}
                onClick={() => {
                  setEditingStudent(null);
                  setIsAddOpen(true);
                }}
              >
                Add Student
              </Button>
              <Button
                variant="outline"
                icon={Upload}
                onClick={() => setIsImportOpen(true)}
              >
                Import Excel
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <StudentTable
            students={studentsList}
            onEdit={(student) => setEditingStudent(student)}
            onDelete={(student) => setDeletingStudent(student)}
          />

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

      {/* Add / Edit Student Modal */}
      <StudentFormModal
        isOpen={isAddOpen || Boolean(editingStudent)}
        onClose={() => {
          setIsAddOpen(false);
          setEditingStudent(null);
        }}
        initialData={editingStudent}
      />

      {/* Import Modal */}
      <StudentImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingStudent)}
        onClose={() => setDeletingStudent(null)}
        title="Remove Student"
        description="Are you sure you want to remove this student from the roster?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will remove <strong>{deletingStudent?.firstName} {deletingStudent?.lastName}</strong> (Roll: {deletingStudent?.rollNumber}) from active records.
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingStudent(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Remove Student
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
