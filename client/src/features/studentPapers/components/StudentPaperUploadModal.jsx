import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Upload,
  Image as ImageIcon,
  X,
  AlertCircle,
  FileCheck,
  CheckCircle2,
} from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import { assessmentsApi } from '../../../api/assessments.api';
import { studentsApi } from '../../../api/students.api';
import { studentPapersApi } from '../../../api/studentPapers.api';

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_IMAGE_COUNT = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export default function StudentPaperUploadModal({
  isOpen,
  onClose,
  presetAssessmentId = null,
  presetStudentId = null,
}) {
  const queryClient = useQueryClient();

  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePreviews, setFilePreviews] = useState([]);
  const [validationError, setValidationError] = useState(null);
  const [serverError, setServerError] = useState(null);

  // 1. Fetch Teacher's Assessments
  const { data: assessmentsData, isLoading: isLoadingAssessments } = useQuery({
    queryKey: ['assessments', 'for-paper-upload'],
    queryFn: () => assessmentsApi.getAll({ limit: 100 }),
    enabled: isOpen,
  });

  const assessmentsList =
    assessmentsData?.data?.docs ||
    (Array.isArray(assessmentsData?.data) ? assessmentsData.data : []);

  // Find active assessment object to get associated class
  const selectedAssessment = assessmentsList.find(
    (a) => (a._id || a.id) === selectedAssessmentId
  );
  const assessmentClassId =
    selectedAssessment?.class?._id ||
    selectedAssessment?.class?.id ||
    (typeof selectedAssessment?.class === 'string'
      ? selectedAssessment?.class
      : '');

  // 2. Fetch Students enrolled in the selected assessment's classroom
  const { data: studentsData, isLoading: isLoadingStudents } = useQuery({
    queryKey: ['students', { classId: assessmentClassId, limit: 100 }],
    queryFn: () => studentsApi.getAll({ classId: assessmentClassId, limit: 100 }),
    enabled: isOpen && Boolean(assessmentClassId),
  });

  const studentsList =
    studentsData?.data?.docs ||
    (Array.isArray(studentsData?.data) ? studentsData.data : []);

  // Initialize or reset form on open
  useEffect(() => {
    if (isOpen) {
      const initialAssessmentId =
        presetAssessmentId ||
        (assessmentsList.length > 0
          ? assessmentsList[0]._id || assessmentsList[0].id
          : '');
      setSelectedAssessmentId(initialAssessmentId);
      setSelectedStudentId(presetStudentId || '');
      setSelectedFiles([]);
      setFilePreviews([]);
      setValidationError(null);
      setServerError(null);
    }
  }, [isOpen, presetAssessmentId, presetStudentId, assessmentsList.length]);

  // Auto-select first student when student list loads if none selected
  useEffect(() => {
    if (isOpen && studentsList.length > 0 && !selectedStudentId) {
      setSelectedStudentId(studentsList[0]._id || studentsList[0].id);
    }
  }, [isOpen, studentsList, selectedStudentId]);

  // Handle file selection
  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    if (selectedFiles.length + files.length > MAX_IMAGE_COUNT) {
      setValidationError(`You can upload at most ${MAX_IMAGE_COUNT} images per student paper.`);
      return;
    }

    const validNewFiles = [];
    const newPreviews = [];

    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setValidationError(`Invalid file type: "${file.name}". Only JPEG, JPG, PNG, and WEBP are supported.`);
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setValidationError(`File "${file.name}" exceeds the 5MB size limit.`);
        return;
      }
      validNewFiles.push(file);
      newPreviews.push(URL.createObjectURL(file));
    }

    setSelectedFiles((prev) => [...prev, ...validNewFiles]);
    setFilePreviews((prev) => [...prev, ...newPreviews]);
    setValidationError(null);
  };

  const handleRemoveFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setFilePreviews((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  // Upload Mutation
  const uploadMutation = useMutation({
    mutationFn: async (formData) => {
      return await studentPapersApi.upload(formData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-papers'] });
      queryClient.invalidateQueries({ queryKey: ['student-papers-by-assessment'] });
      queryClient.invalidateQueries({ queryKey: ['student-papers-by-student'] });
      onClose();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to upload student paper.';
      setServerError(msg);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError(null);
    setServerError(null);

    if (!selectedAssessmentId) {
      setValidationError('Please select an assessment.');
      return;
    }
    if (!selectedStudentId) {
      setValidationError('Please select a student.');
      return;
    }
    if (selectedFiles.length === 0) {
      setValidationError('Please select at least one scanned or photographed exam paper image.');
      return;
    }

    const formData = new FormData();
    formData.append('assessment', selectedAssessmentId);
    formData.append('student', selectedStudentId);
    selectedFiles.forEach((file) => {
      formData.append('files', file);
    });

    uploadMutation.mutate(formData);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload Student Paper"
      description="Upload scanned answer sheets or handwriting photos for OCR processing and grading."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && (
          <ErrorAlert message={serverError} onClose={() => setServerError(null)} />
        )}
        {validationError && (
          <ErrorAlert message={validationError} onClose={() => setValidationError(null)} />
        )}

        {/* Assessment Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Assessment <span className="text-rose-500">*</span>
          </label>
          <select
            value={selectedAssessmentId}
            onChange={(e) => {
              setSelectedAssessmentId(e.target.value);
              setSelectedStudentId('');
            }}
            disabled={isLoadingAssessments || assessmentsList.length === 0}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
          >
            {assessmentsList.length === 0 ? (
              <option value="" disabled>
                {isLoadingAssessments ? 'Loading assessments...' : 'No assessments available'}
              </option>
            ) : (
              assessmentsList.map((a) => {
                const id = a._id || a.id;
                const className = a.class?.name || 'Class';
                return (
                  <option key={id} value={id}>
                    {a.title} ({className} - {a.subject})
                  </option>
                );
              })
            )}
          </select>
        </div>

        {/* Student Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Student (from Assessment Class) <span className="text-rose-500">*</span>
          </label>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            disabled={isLoadingStudents || studentsList.length === 0}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
          >
            {studentsList.length === 0 ? (
              <option value="" disabled>
                {isLoadingStudents
                  ? 'Loading class roster...'
                  : selectedAssessmentId
                  ? 'No students found in this assessment classroom'
                  : 'Select an assessment first'}
              </option>
            ) : (
              studentsList.map((s) => {
                const id = s._id || s.id;
                return (
                  <option key={id} value={id}>
                    {s.fullName || `${s.firstName} ${s.lastName}`} {s.rollNumber ? `(${s.rollNumber})` : ''}
                  </option>
                );
              })
            )}
          </select>
        </div>

        {/* File Dropzone & Image Selection */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Paper Images / Scans ({selectedFiles.length}/{MAX_IMAGE_COUNT}) <span className="text-rose-500">*</span>
          </label>

          <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center hover:border-indigo-400 bg-slate-50 transition-colors relative">
            <input
              type="file"
              multiple
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={selectedFiles.length >= MAX_IMAGE_COUNT}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            />
            <div className="flex flex-col items-center justify-center space-y-1 text-slate-600">
              <Upload className="w-8 h-8 text-indigo-500 mb-1" />
              <p className="text-xs font-semibold text-slate-800">
                Click or drag & drop exam paper photos
              </p>
              <p className="text-[11px] text-slate-400">
                Supports JPEG, PNG, WEBP (up to {MAX_IMAGE_COUNT} files, max 5MB each)
              </p>
            </div>
          </div>

          {/* Thumbnails Gallery */}
          {filePreviews.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-2">
              {filePreviews.map((previewUrl, idx) => (
                <div
                  key={idx}
                  className="relative group rounded-lg overflow-hidden border border-slate-200 aspect-square bg-slate-100"
                >
                  <img
                    src={previewUrl}
                    alt={`Paper page ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(idx)}
                      className="p-1.5 bg-rose-600 text-white rounded-full hover:bg-rose-700 transition-colors shadow"
                      title="Remove image"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/70 text-[10px] text-white font-mono">
                    Page {idx + 1}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={uploadMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={uploadMutation.isPending}
            disabled={
              selectedFiles.length === 0 ||
              !selectedAssessmentId ||
              !selectedStudentId
            }
          >
            Upload & Submit Paper
          </Button>
        </div>
      </form>
    </Modal>
  );
}
