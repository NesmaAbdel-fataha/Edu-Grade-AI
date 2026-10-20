import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import { classesApi } from '../../../api/classes.api';

export default function ClassFormModal({ isOpen, onClose, initialData = null, onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    subject: '',
    academicYear: '',
    gradeLevel: '',
    semester: '',
    isActive: true,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  const queryClient = useQueryClient();
  const isEdit = Boolean(initialData?._id || initialData?.id);

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        subject: initialData.subject || '',
        academicYear: initialData.academicYear || '',
        gradeLevel: initialData.gradeLevel || '',
        semester: initialData.semester || '',
        isActive: initialData.isActive !== undefined ? initialData.isActive : true,
      });
    } else {
      setFormData({
        name: '',
        subject: '',
        academicYear: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
        gradeLevel: '',
        semester: 'Semester 1',
        isActive: true,
      });
    }
    setFieldErrors({});
    setServerError(null);
  }, [initialData, isOpen]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Class name is required';
    if (!formData.subject.trim()) errors.subject = 'Subject is required';
    if (!formData.academicYear.trim()) errors.academicYear = 'Academic year is required';
    if (!formData.gradeLevel.trim()) errors.gradeLevel = 'Grade level is required';
    if (!formData.semester.trim()) errors.semester = 'Semester is required';

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const mutation = useMutation({
    mutationFn: async (payload) => {
      if (isEdit) {
        const id = initialData._id || initialData.id;
        return await classesApi.update(id, payload);
      } else {
        return await classesApi.create(payload);
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      if (isEdit) {
        const id = initialData._id || initialData.id;
        queryClient.invalidateQueries({ queryKey: ['class', id] });
      }
      onSuccess?.(data);
      onClose();
    },
    onError: (err) => {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to save class. Please check the inputs.';
      if (err.response?.data?.errors && Array.isArray(err.response.data.errors)) {
        const errors = {};
        err.response.data.errors.forEach((item) => {
          if (item.field) errors[item.field] = item.message;
        });
        setFieldErrors(errors);
      }
      setServerError(message);
    },
  });

  const handleSubmit = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setServerError(null);

    if (!validate()) return;

    mutation.mutate({
      name: formData.name.trim(),
      subject: formData.subject.trim(),
      academicYear: formData.academicYear.trim(),
      gradeLevel: formData.gradeLevel.trim(),
      semester: formData.semester.trim(),
      ...(isEdit ? { isActive: formData.isActive } : {}),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Class' : 'Create New Class'}
      description={isEdit ? 'Update classroom information' : 'Set up a new classroom section for your students'}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <ErrorAlert message={serverError} onClose={() => setServerError(null)} />
        )}

        <div>
          <label htmlFor="name" className="block text-xs font-medium text-slate-700 mb-1">
            Class / Section Name *
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            value={formData.name}
            onChange={handleChange}
            placeholder="e.g. Grade 10 - Section A"
            className={`block w-full px-3 py-2 text-sm rounded-lg border ${
              fieldErrors.name
                ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
            } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors`}
          />
          {fieldErrors.name && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="subject" className="block text-xs font-medium text-slate-700 mb-1">
              Subject *
            </label>
            <input
              id="subject"
              name="subject"
              type="text"
              required
              value={formData.subject}
              onChange={handleChange}
              placeholder="e.g. Mathematics, Science"
              className={`block w-full px-3 py-2 text-sm rounded-lg border ${
                fieldErrors.subject
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
              } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors`}
            />
            {fieldErrors.subject && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.subject}</p>
            )}
          </div>

          <div>
            <label htmlFor="gradeLevel" className="block text-xs font-medium text-slate-700 mb-1">
              Grade / Year Level *
            </label>
            <input
              id="gradeLevel"
              name="gradeLevel"
              type="text"
              required
              value={formData.gradeLevel}
              onChange={handleChange}
              placeholder="e.g. Grade 10, Year 11"
              className={`block w-full px-3 py-2 text-sm rounded-lg border ${
                fieldErrors.gradeLevel
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
              } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors`}
            />
            {fieldErrors.gradeLevel && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.gradeLevel}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="academicYear" className="block text-xs font-medium text-slate-700 mb-1">
              Academic Year *
            </label>
            <input
              id="academicYear"
              name="academicYear"
              type="text"
              required
              value={formData.academicYear}
              onChange={handleChange}
              placeholder="e.g. 2025-2026"
              className={`block w-full px-3 py-2 text-sm rounded-lg border ${
                fieldErrors.academicYear
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
              } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors`}
            />
            {fieldErrors.academicYear && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.academicYear}</p>
            )}
          </div>

          <div>
            <label htmlFor="semester" className="block text-xs font-medium text-slate-700 mb-1">
              Semester / Term *
            </label>
            <input
              id="semester"
              name="semester"
              type="text"
              required
              value={formData.semester}
              onChange={handleChange}
              placeholder="e.g. Semester 1, Fall Term"
              className={`block w-full px-3 py-2 text-sm rounded-lg border ${
                fieldErrors.semester
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
              } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors`}
            />
            {fieldErrors.semester && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.semester}</p>
            )}
          </div>
        </div>

        {isEdit && (
          <div className="flex items-center gap-2 pt-2">
            <input
              id="isActive"
              name="isActive"
              type="checkbox"
              checked={formData.isActive}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-slate-700">
              Class is Active
            </label>
          </div>
        )}

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
          <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={mutation.isPending}>
            {isEdit ? 'Save Changes' : 'Create Class'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
