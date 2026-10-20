import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import { studentsApi } from '../../../api/students.api';
import { classesApi } from '../../../api/classes.api';

export default function StudentFormModal({
  isOpen,
  onClose,
  initialData = null,
  preselectedClassId = null,
  onSuccess,
}) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    rollNumber: '',
    class: '',
    guardianName: '',
    guardianPhone: '',
    notes: '',
    isActive: true,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  const queryClient = useQueryClient();
  const isEdit = Boolean(initialData?._id || initialData?.id);

  // Fetch classes for dropdown if not locked to a specific class
  const { data: classesData, isLoading: classesLoading } = useQuery({
    queryKey: ['classes', { limit: 100 }],
    queryFn: () => classesApi.getAll({ limit: 100 }),
    enabled: isOpen,
  });

  const availableClasses = classesData?.data?.docs || [];

  useEffect(() => {
    if (initialData) {
      const classValue =
        typeof initialData.class === 'object' && initialData.class !== null
          ? initialData.class._id || initialData.class.id
          : initialData.class || '';

      setFormData({
        firstName: initialData.firstName || '',
        lastName: initialData.lastName || '',
        rollNumber: initialData.rollNumber !== undefined ? String(initialData.rollNumber) : '',
        class: classValue || preselectedClassId || '',
        guardianName: initialData.guardianName || '',
        guardianPhone: initialData.guardianPhone || '',
        notes: initialData.notes || '',
        isActive: initialData.isActive !== undefined ? initialData.isActive : true,
      });
    } else {
      setFormData({
        firstName: '',
        lastName: '',
        rollNumber: '',
        class: preselectedClassId || (availableClasses[0]?._id || ''),
        guardianName: '',
        guardianPhone: '',
        notes: '',
        isActive: true,
      });
    }
    setFieldErrors({});
    setServerError(null);
  }, [initialData, preselectedClassId, isOpen, availableClasses.length]);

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
    if (!formData.firstName.trim()) errors.firstName = 'First name is required';
    if (!formData.lastName.trim()) errors.lastName = 'Last name is required';
    if (!formData.rollNumber.trim()) errors.rollNumber = 'Roll number is required';
    if (!formData.class) errors.class = 'Please select a classroom';

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const mutation = useMutation({
    mutationFn: async (payload) => {
      if (isEdit) {
        const id = initialData._id || initialData.id;
        return await studentsApi.update(id, payload);
      } else {
        return await studentsApi.create(payload);
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['classStudents'] });
      if (isEdit) {
        const id = initialData._id || initialData.id;
        queryClient.invalidateQueries({ queryKey: ['student', id] });
      }
      onSuccess?.(data);
      onClose();
    },
    onError: (err) => {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to save student. Please check the inputs.';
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
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      rollNumber: formData.rollNumber.trim(),
      class: formData.class,
      guardianName: formData.guardianName.trim(),
      guardianPhone: formData.guardianPhone.trim(),
      notes: formData.notes.trim(),
      ...(isEdit ? { isActive: formData.isActive } : {}),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Student' : 'Add New Student'}
      description={isEdit ? 'Update student details and classroom assignment' : 'Enroll a student into a classroom section'}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <ErrorAlert message={serverError} onClose={() => setServerError(null)} />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="firstName" className="block text-xs font-medium text-slate-700 mb-1">
              First Name *
            </label>
            <input
              id="firstName"
              name="firstName"
              type="text"
              required
              value={formData.firstName}
              onChange={handleChange}
              placeholder="Jane"
              className={`block w-full px-3 py-2 text-sm rounded-lg border ${
                fieldErrors.firstName
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
              } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors`}
            />
            {fieldErrors.firstName && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.firstName}</p>
            )}
          </div>

          <div>
            <label htmlFor="lastName" className="block text-xs font-medium text-slate-700 mb-1">
              Last Name *
            </label>
            <input
              id="lastName"
              name="lastName"
              type="text"
              required
              value={formData.lastName}
              onChange={handleChange}
              placeholder="Doe"
              className={`block w-full px-3 py-2 text-sm rounded-lg border ${
                fieldErrors.lastName
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
              } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors`}
            />
            {fieldErrors.lastName && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.lastName}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="rollNumber" className="block text-xs font-medium text-slate-700 mb-1">
              Roll / Student ID Number *
            </label>
            <input
              id="rollNumber"
              name="rollNumber"
              type="text"
              required
              value={formData.rollNumber}
              onChange={handleChange}
              placeholder="e.g. 101, STU-2025"
              className={`block w-full px-3 py-2 text-sm rounded-lg border ${
                fieldErrors.rollNumber
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
              } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors`}
            />
            {fieldErrors.rollNumber && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.rollNumber}</p>
            )}
          </div>

          <div>
            <label htmlFor="class" className="block text-xs font-medium text-slate-700 mb-1">
              Classroom *
            </label>
            <select
              id="class"
              name="class"
              required
              value={formData.class}
              onChange={handleChange}
              disabled={Boolean(preselectedClassId)}
              className={`block w-full px-3 py-2 text-sm rounded-lg border ${
                fieldErrors.class
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500 bg-rose-50/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white'
              } text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors disabled:bg-slate-100`}
            >
              <option value="">-- Select Class --</option>
              {availableClasses.map((cls) => (
                <option key={cls._id || cls.id} value={cls._id || cls.id}>
                  {cls.name} ({cls.subject} - {cls.gradeLevel})
                </option>
              ))}
            </select>
            {fieldErrors.class && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.class}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="guardianName" className="block text-xs font-medium text-slate-700 mb-1">
              Guardian Name (Optional)
            </label>
            <input
              id="guardianName"
              name="guardianName"
              type="text"
              value={formData.guardianName}
              onChange={handleChange}
              placeholder="e.g. John Doe"
              className="block w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors"
            />
          </div>

          <div>
            <label htmlFor="guardianPhone" className="block text-xs font-medium text-slate-700 mb-1">
              Guardian Phone (Optional)
            </label>
            <input
              id="guardianPhone"
              name="guardianPhone"
              type="tel"
              value={formData.guardianPhone}
              onChange={handleChange}
              placeholder="e.g. +1 555-0199"
              className="block w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors"
            />
          </div>
        </div>

        <div>
          <label htmlFor="notes" className="block text-xs font-medium text-slate-700 mb-1">
            Student Notes (Optional)
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={2}
            value={formData.notes}
            onChange={handleChange}
            placeholder="Additional details, special requirements, or accommodations"
            className="block w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors resize-none"
          />
        </div>

        {isEdit && (
          <div className="flex items-center gap-2 pt-1">
            <input
              id="isActive"
              name="isActive"
              type="checkbox"
              checked={formData.isActive}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-slate-700">
              Student is Active
            </label>
          </div>
        )}

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
          <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={mutation.isPending}>
            {isEdit ? 'Save Changes' : 'Enroll Student'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
