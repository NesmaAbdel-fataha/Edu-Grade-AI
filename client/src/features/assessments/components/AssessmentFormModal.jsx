import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import { assessmentsApi } from '../../../api/assessments.api';
import { classesApi } from '../../../api/classes.api';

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

export default function AssessmentFormModal({
  isOpen,
  onClose,
  initialData = null,
  presetClassId = null,
}) {
  const isEditing = Boolean(initialData);
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    title: '',
    type: 'Quiz',
    class: '',
    subject: '',
    totalMarks: 100,
    date: '',
    notes: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  // Fetch classes for dropdown
  const { data: classesData, isLoading: isLoadingClasses } = useQuery({
    queryKey: ['classes', 'for-assessment-form'],
    queryFn: () => classesApi.getAll({ limit: 100 }),
    enabled: isOpen,
  });

  const classesList = classesData?.data?.docs || [];

  useEffect(() => {
    if (initialData) {
      const classId =
        initialData.class?._id ||
        (typeof initialData.class === 'string' ? initialData.class : '');
      const rawDate = initialData.date ? initialData.date.substring(0, 10) : '';

      setFormData({
        title: initialData.title || '',
        type: initialData.type || 'Quiz',
        class: classId,
        subject: initialData.subject || '',
        totalMarks: initialData.totalMarks ?? 100,
        date: rawDate,
        notes: initialData.notes || '',
      });
    } else {
      const defaultClass = presetClassId
        ? classesList.find((c) => (c._id || c.id) === presetClassId)
        : classesList[0];

      setFormData({
        title: '',
        type: 'Quiz',
        class: defaultClass ? (defaultClass._id || defaultClass.id) : '',
        subject: defaultClass ? defaultClass.subject : '',
        totalMarks: 100,
        date: new Date().toISOString().substring(0, 10),
        notes: '',
      });
    }
    setFormErrors({});
    setServerError(null);
  }, [initialData, presetClassId, isOpen, classesList.length]);

  const handleClassChange = (selectedId) => {
    const matchedClass = classesList.find(
      (c) => (c._id || c.id) === selectedId
    );
    setFormData((prev) => ({
      ...prev,
      class: selectedId,
      subject: matchedClass ? matchedClass.subject : prev.subject,
    }));
    if (formErrors.class) {
      setFormErrors((prev) => ({ ...prev, class: null, subject: null }));
    }
  };

  const mutation = useMutation({
    mutationFn: async (payload) => {
      if (isEditing) {
        const id = initialData._id || initialData.id;
        return await assessmentsApi.update(id, payload);
      }
      return await assessmentsApi.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessments'] });
      queryClient.invalidateQueries({ queryKey: ['classAssessments'] });
      if (initialData) {
        queryClient.invalidateQueries({ queryKey: ['assessment', initialData._id || initialData.id] });
      }
      onClose();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        `Failed to ${isEditing ? 'update' : 'create'} assessment.`;
      setServerError(msg);
    },
  });

  const validate = () => {
    const errors = {};
    if (!formData.title.trim()) {
      errors.title = 'Title is required';
    }
    if (!formData.class) {
      errors.class = 'Classroom is required';
    }
    if (!formData.subject.trim()) {
      errors.subject = 'Subject is required';
    }
    if (formData.totalMarks === '' || Number(formData.totalMarks) <= 0) {
      errors.totalMarks = 'Total marks must be a positive number';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setServerError(null);

    const payload = {
      title: formData.title.trim(),
      type: formData.type,
      class: formData.class,
      subject: formData.subject.trim(),
      totalMarks: Number(formData.totalMarks),
      date: formData.date ? new Date(formData.date).toISOString() : undefined,
      notes: formData.notes.trim() || undefined,
    };

    mutation.mutate(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Assessment' : 'Create Assessment'}
      description={
        isEditing
          ? 'Modify assessment metadata and grading configurations.'
          : 'Setup a new examination, quiz, or homework task for your classroom.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && (
          <ErrorAlert message={serverError} onClose={() => setServerError(null)} />
        )}

        {/* Title */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Assessment Title <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            placeholder="e.g. Unit 3 - Algebra & Polynomials Exam"
            value={formData.title}
            onChange={(e) => {
              setFormData({ ...formData, title: e.target.value });
              if (formErrors.title) setFormErrors({ ...formErrors, title: null });
            }}
            className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
              formErrors.title ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
            }`}
          />
          {formErrors.title && (
            <p className="text-xs text-rose-500 mt-1">{formErrors.title}</p>
          )}
        </div>

        {/* Class Selection & Subject */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Classroom <span className="text-rose-500">*</span>
            </label>
            <select
              value={formData.class}
              onChange={(e) => handleClassChange(e.target.value)}
              disabled={isLoadingClasses || classesList.length === 0}
              className={`w-full px-3 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                formErrors.class ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
              }`}
            >
              <option value="" disabled>
                {isLoadingClasses ? 'Loading classrooms...' : 'Select classroom'}
              </option>
              {classesList.map((cls) => (
                <option key={cls._id || cls.id} value={cls._id || cls.id}>
                  {cls.name} ({cls.gradeLevel} - {cls.subject})
                </option>
              ))}
            </select>
            {formErrors.class && (
              <p className="text-xs text-rose-500 mt-1">{formErrors.class}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Subject <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Mathematics"
              value={formData.subject}
              onChange={(e) => {
                setFormData({ ...formData, subject: e.target.value });
                if (formErrors.subject) setFormErrors({ ...formErrors, subject: null });
              }}
              className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                formErrors.subject ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
              }`}
            />
            {formErrors.subject && (
              <p className="text-xs text-rose-500 mt-1">{formErrors.subject}</p>
            )}
          </div>
        </div>

        {/* Type & Total Marks */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Assessment Type <span className="text-rose-500">*</span>
            </label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
            >
              {ASSESSMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Total Marks <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min="1"
              max="1000"
              value={formData.totalMarks}
              onChange={(e) => {
                setFormData({ ...formData, totalMarks: e.target.value });
                if (formErrors.totalMarks) setFormErrors({ ...formErrors, totalMarks: null });
              }}
              className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                formErrors.totalMarks ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
              }`}
            />
            {formErrors.totalMarks && (
              <p className="text-xs text-rose-500 mt-1">{formErrors.totalMarks}</p>
            )}
          </div>
        </div>

        {/* Scheduled Date */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Date / Scheduled Date
          </label>
          <input
            type="date"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
          />
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Teacher Notes / Instructions
          </label>
          <textarea
            rows={2}
            placeholder="Special instructions, exam format, or grading criteria notes..."
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={mutation.isPending}
          >
            {isEditing ? 'Save Changes' : 'Create Assessment'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
