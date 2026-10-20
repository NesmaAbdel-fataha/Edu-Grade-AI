import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  User,
  Phone,
  BookOpen,
  FileText,
  Edit,
  Trash2,
  AlertCircle,
  GraduationCap,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';
import LoadingState from '../../components/ui/LoadingState';
import ErrorAlert from '../../components/ui/ErrorAlert';
import Modal from '../../components/ui/Modal';
import StudentFormModal from './components/StudentFormModal';
import StudentAcademicSummary from './components/StudentAcademicSummary';
import { studentsApi } from '../../api/students.api';

export default function StudentDetailsPage() {
  const { id: studentId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // Fetch Student
  const {
    data: studentData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['student', studentId],
    queryFn: () => studentsApi.getById(studentId),
    enabled: Boolean(studentId),
  });

  const student = studentData?.data?.student || studentData?.student || null;

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: () => studentsApi.delete(studentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      navigate('/students', { replace: true });
    },
  });

  if (isLoading) {
    return <LoadingState message="Loading student profile..." />;
  }

  if (isError || !student) {
    return (
      <div className="space-y-4">
        <Link to="/students" className="inline-flex items-center gap-1.5 text-xs text-indigo-600 font-medium">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Students
        </Link>
        <ErrorAlert
          title="Student not found"
          message={error?.message || 'Unable to retrieve this student record. It may have been removed.'}
          onRetry={refetch}
        />
      </div>
    );
  }

  const classObj = typeof student.class === 'object' ? student.class : null;
  const classId = classObj?._id || classObj?.id || student.class;

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb & Actions */}
      <div>
        <Link
          to="/students"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Students
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xl shadow-inner shrink-0">
              {student.firstName?.[0]?.toUpperCase()}
              {student.lastName?.[0]?.toUpperCase()}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-slate-900">
                  {student.firstName} {student.lastName}
                </h1>
                <StatusBadge
                  status={student.isActive !== false ? 'active' : 'inactive'}
                  label={student.isActive !== false ? 'Active' : 'Inactive'}
                />
              </div>
              <p className="text-xs font-mono text-slate-500">
                Roll Number: <span className="font-semibold text-slate-700">{student.rollNumber}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Edit}
              onClick={() => setIsEditOpen(true)}
            >
              Edit Student
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              onClick={() => setIsDeleteOpen(true)}
              className="text-slate-500 hover:text-rose-600 hover:bg-rose-50"
            >
              Delete
            </Button>
          </div>
        </div>
      </div>

      {/* Student Overview Details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card title="Classroom Assignment">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span className="font-semibold text-slate-800 text-sm">
                {classObj?.name || 'Assigned Class'}
              </span>
            </div>
            {classObj && (
              <p className="text-xs text-slate-500">
                {classObj.subject} • {classObj.gradeLevel} ({classObj.semester})
              </p>
            )}
            {classId && (
              <div className="pt-2">
                <Link to={`/classes/${classId}`}>
                  <span className="text-xs font-semibold text-indigo-600 hover:text-indigo-500">
                    View Classroom Roster &rarr;
                  </span>
                </Link>
              </div>
            )}
          </div>
        </Card>

        <Card title="Guardian Information">
          <div className="space-y-2 text-xs text-slate-600">
            <div>
              <span className="text-slate-400 block text-[11px]">Guardian Name</span>
              <span className="font-medium text-slate-800 text-sm">
                {student.guardianName || 'None provided'}
              </span>
            </div>
            {student.guardianPhone && (
              <div>
                <span className="text-slate-400 block text-[11px]">Contact Phone</span>
                <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {student.guardianPhone}
                </span>
              </div>
            )}
          </div>
        </Card>

        <Card title="Notes & Accommodations">
          <p className="text-xs text-slate-600 leading-relaxed italic">
            {student.notes ? `"${student.notes}"` : 'No notes or accommodations recorded for this student.'}
          </p>
        </Card>
      </div>

      {/* Academic Summary Section (Grades, Learning Outcomes, Mastery, Gaps) */}
      <div className="pt-2">
        <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-indigo-600" />
          Academic Record &amp; Mastery
        </h2>
        <StudentAcademicSummary studentId={studentId} />
      </div>

      {/* Edit Student Modal */}
      <StudentFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        initialData={student}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Remove Student"
        description="Are you sure you want to remove this student?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will remove <strong>{student.firstName} {student.lastName}</strong> from active rosters.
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
              Confirm Remove
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
