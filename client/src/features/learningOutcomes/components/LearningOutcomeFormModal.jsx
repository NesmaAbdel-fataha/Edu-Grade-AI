import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import { learningOutcomesApi } from '../../../api/learningOutcomes.api';
import { classesApi } from '../../../api/classes.api';

export default function LearningOutcomeFormModal({ isOpen, onClose, initialData = null }) {
  const isEditing = Boolean(initialData);
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    subject: '',
    title: '',
    code: '',
    description: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  // Fetch teacher classes to provide subject suggestions
  const { data: classesData } = useQuery({
    queryKey: ['classes', 'for-subject-list'],
    queryFn: () => classesApi.getAll({ limit: 100 }),
    enabled: isOpen,
  });

  const availableClasses = classesData?.data?.docs || [];
  const subjects = Array.from(
    new Set(availableClasses.map((cls) => cls.subject).filter(Boolean))
  );

  useEffect(() => {
    if (initialData) {
      setFormData({
        subject: initialData.subject || '',
        title: initialData.title || '',
        code: initialData.code || '',
        description: initialData.description || '',
      });
    } else {
      setFormData({
        subject: subjects.length > 0 ? subjects[0] : '',
        title: '',
        code: '',
        description: '',
      });
    }
    setFormErrors({});
    setServerError(null);
  }, [initialData, isOpen, subjects.length]);

  const mutation = useMutation({
    mutationFn: async (payload) => {
      if (isEditing) {
        const id = initialData._id || initialData.id;
        return await learningOutcomesApi.update(id, payload);
      }
      return await learningOutcomesApi.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['learning-outcomes'] });
      onClose();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        `Failed to ${isEditing ? 'update' : 'create'} learning outcome.`;
      setServerError(msg);
    },
  });

  const validate = () => {
    const errors = {};
    if (!formData.subject.trim()) {
      errors.subject = 'Subject is required';
    }
    if (!formData.title.trim()) {
      errors.title = 'Outcome title is required';
    }
    if (!formData.code.trim()) {
      errors.code = 'Outcome code is required (e.g., MATH.ALG.01)';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setServerError(null);

    const payload = {
      subject: formData.subject.trim(),
      title: formData.title.trim(),
      code: formData.code.trim().toUpperCase(),
      description: formData.description.trim() || undefined,
    };

    mutation.mutate(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Learning Outcome' : 'Create Learning Outcome'}
      description={
        isEditing
          ? 'Update the competency details and subject alignment.'
          : 'Define a specific curricular competency or mastery objective.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && (
          <ErrorAlert message={serverError} onClose={() => setServerError(null)} />
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Subject <span className="text-rose-500">*</span>
          </label>
          <div className="space-y-1.5">
            {subjects.length > 0 ? (
              <select
                value={formData.subject}
                onChange={(e) => {
                  setFormData({ ...formData, subject: e.target.value });
                  if (formErrors.subject) setFormErrors({ ...formErrors, subject: null });
                }}
                className={`w-full px-3 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                  formErrors.subject ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
                }`}
              >
                <option value="" disabled>
                  Select a subject from your classes
                </option>
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="e.g. Mathematics, Science"
                value={formData.subject}
                onChange={(e) => {
                  setFormData({ ...formData, subject: e.target.value });
                  if (formErrors.subject) setFormErrors({ ...formErrors, subject: null });
                }}
                className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                  formErrors.subject ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
                }`}
              />
            )}
          </div>
          {formErrors.subject && (
            <p className="text-xs text-rose-500 mt-1">{formErrors.subject}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-1">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Code <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="MATH.01"
              value={formData.code}
              onChange={(e) => {
                setFormData({ ...formData, code: e.target.value.toUpperCase() });
                if (formErrors.code) setFormErrors({ ...formErrors, code: null });
              }}
              className={`w-full px-3 py-2 text-sm font-mono rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                formErrors.code ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
              }`}
            />
            {formErrors.code && (
              <p className="text-xs text-rose-500 mt-1">{formErrors.code}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Solve linear algebraic equations"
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
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Description
          </label>
          <textarea
            rows={3}
            placeholder="Detailed learning criteria, expectations, or rubric notes..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
          />
        </div>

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
            {isEditing ? 'Save Changes' : 'Create Outcome'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
