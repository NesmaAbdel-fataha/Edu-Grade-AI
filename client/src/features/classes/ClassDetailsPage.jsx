import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Users,
  Plus,
  Upload,
  BookOpen,
  Calendar,
  GraduationCap,
  Edit,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import Modal from '../../components/ui/Modal';
import ClassFormModal from './components/ClassFormModal';
import ClassAssessmentsList from './components/ClassAssessmentsList';
import ClassMasterySummary from './components/ClassMasterySummary';
import StudentTable from '../students/components/StudentTable';
import StudentFormModal from '../students/components/StudentFormModal';
import StudentImportModal from '../students/components/StudentImportModal';
import { classesApi } from '../../api/classes.api';
import { studentsApi } from '../../api/students.api';

export default function ClassDetailsPage() {
  const { id: classId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Modal States
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [isDeleteClassOpen, setIsDeleteClassOpen] = useState(false);
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(null);
  const [studentPage, setStudentPage] = useState(1);

  // Fetch Class Details
  const {
    data: classData,
    isLoading: classLoading,
    isError: classIsError,
    error: classError,
    refetch: refetchClass,
  } = useQuery({
    queryKey: ['class', classId],
    queryFn: () => classesApi.getById(classId),
    enabled: Boolean(classId),
  });

  // Fetch Students for this specific Class
  const {
    data: studentsData,
    isLoading: studentsLoading,
    isError: studentsIsError,
  } = useQuery({
    queryKey: ['classStudents', classId, { page: studentPage, limit: 10 }],
    queryFn: () => studentsApi.getAll({ classId, page: studentPage, limit: 10 }),
    enabled: Boolean(classId),
  });

  const classObj = classData?.data?.class || classData?.class || null;
  const studentsPagination = studentsData?.data || {};
  const studentsList = studentsPagination.docs || [];
  const totalStudentPages = studentsPagination.totalPages || 1;

  // Delete Class Mutation
  const deleteClassMutation = useMutation({
    mutationFn: () => classesApi.delete(classId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      navigate('/classes', { replace: true });
    },
  });

  // Delete Student Mutation
  const deleteStudentMutation = useMutation({
    mutationFn: (studentId) => studentsApi.delete(studentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classStudents', classId] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      setDeletingStudent(null);
    },
  });

  if (classLoading) {
    return <LoadingState message="Loading classroom details..." />;
  }

  if (classIsError || !classObj) {
    return (
      <div className="space-y-4">
        <Link to="/classes" className="inline-flex items-center gap-1.5 text-xs text-indigo-600 font-medium">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Classrooms
        </Link>
        <ErrorAlert
          title="Classroom not found"
          message={classError?.message || 'Unable to retrieve this classroom. It may have been deleted.'}
          onRetry={refetchClass}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Navigation */}
      <div>
        <Link
          to="/classes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Classrooms
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{classObj.name}</h1>
              <StatusBadge
                status={classObj.isActive ? 'active' : 'inactive'}
                label={classObj.isActive ? 'Active Class' : 'Inactive'}
              />
            </div>
            <p className="text-sm text-slate-500 flex items-center gap-2">
              <span className="font-medium text-indigo-600">{classObj.subject}</span>
              <span>•</span>
              <span>{classObj.gradeLevel}</span>
              <span>•</span>
              <span>{classObj.academicYear} ({classObj.semester})</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Edit}
              onClick={() => setIsEditClassOpen(true)}
            >
              Edit Class
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              onClick={() => setIsDeleteClassOpen(true)}
              className="text-slate-500 hover:text-rose-600 hover:bg-rose-50"
            >
              Delete
            </Button>
          </div>
        </div>
      </div>

      {/* Classroom Overview Metadata */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Subject</p>
          <p className="text-base font-bold text-slate-900 mt-1 truncate">{classObj.subject}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Grade Level</p>
          <p className="text-base font-bold text-slate-900 mt-1 truncate">{classObj.gradeLevel}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Academic Term</p>
          <p className="text-base font-bold text-slate-900 mt-1 truncate">{classObj.semester}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Enrolled Students</p>
          <p className="text-base font-bold text-indigo-600 mt-1">
            {studentsPagination.totalDocs || studentsList.length || 0}
          </p>
        </div>
      </div>

      {/* Enrolled Students Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              Classroom Roster
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Students enrolled in this section
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Upload}
              onClick={() => setIsImportOpen(true)}
            >
              Import Excel
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => setIsAddStudentOpen(true)}
            >
              Add Student
            </Button>
          </div>
        </div>

        {studentsLoading ? (
          <LoadingState message="Loading enrolled students..." size="sm" />
        ) : studentsList.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students enrolled yet"
            description="Add individual students or import an entire roster spreadsheet (.xlsx) into this class."
            action={
              <div className="flex gap-2">
                <Button variant="primary" size="sm" icon={Plus} onClick={() => setIsAddStudentOpen(true)}>
                  Add Student
                </Button>
                <Button variant="outline" size="sm" icon={Upload} onClick={() => setIsImportOpen(true)}>
                  Import Excel
                </Button>
              </div>
            }
          />
        ) : (
          <>
            <StudentTable
              students={studentsList}
              showClassColumn={false}
              onEdit={(student) => setEditingStudent(student)}
              onDelete={(student) => setDeletingStudent(student)}
            />

            {totalStudentPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-slate-500">
                  Page {studentPage} of {totalStudentPages}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!studentsPagination.hasPrevPage}
                    onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!studentsPagination.hasNextPage}
                    onClick={() => setStudentPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Classroom Academic Progress (Assessments & Mastery) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
        <ClassAssessmentsList classId={classId} />
        <ClassMasterySummary classId={classId} />
      </div>

      {/* Edit Class Modal */}
      <ClassFormModal
        isOpen={isEditClassOpen}
        onClose={() => setIsEditClassOpen(false)}
        initialData={classObj}
      />

      {/* Delete Class Confirmation Modal */}
      <Modal
        isOpen={isDeleteClassOpen}
        onClose={() => setIsDeleteClassOpen(false)}
        title="Delete Classroom"
        description="Are you sure you want to delete this class?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will remove <strong>{classObj.name}</strong> from your active classes list.
            </span>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setIsDeleteClassOpen(false)}
              disabled={deleteClassMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteClassMutation.isPending}
              onClick={() => deleteClassMutation.mutate()}
            >
              Confirm Delete
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add / Edit Student Modals */}
      <StudentFormModal
        isOpen={isAddStudentOpen || Boolean(editingStudent)}
        onClose={() => {
          setIsAddStudentOpen(false);
          setEditingStudent(null);
        }}
        preselectedClassId={classId}
        initialData={editingStudent}
      />

      {/* Import Students Modal */}
      <StudentImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        preselectedClassId={classId}
      />

      {/* Delete Student Modal */}
      <Modal
        isOpen={Boolean(deletingStudent)}
        onClose={() => setDeletingStudent(null)}
        title="Remove Student"
        description="Are you sure you want to remove this student?"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Removing <strong>{deletingStudent?.firstName} {deletingStudent?.lastName}</strong> (Roll: {deletingStudent?.rollNumber}) from the roster.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingStudent(null)}
              disabled={deleteStudentMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteStudentMutation.isPending}
              onClick={() => {
                const sId = deletingStudent._id || deletingStudent.id;
                deleteStudentMutation.mutate(sId);
              }}
            >
              Remove Student
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
