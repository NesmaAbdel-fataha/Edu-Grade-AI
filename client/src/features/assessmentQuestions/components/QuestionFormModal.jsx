import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HelpCircle, GraduationCap, AlertCircle } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import RubricBuilder from './RubricBuilder';
import { assessmentQuestionsApi } from '../../../api/assessmentQuestions.api';

export default function QuestionFormModal({
  isOpen,
  onClose,
  initialData = null,
  assessmentId,
  mappedOutcomes = [],
  existingQuestionsCount = 0,
}) {
  const isEditing = Boolean(initialData);
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    questionNumber: '',
    questionOrder: 0,
    learningOutcome: '',
    maximumMarks: 10,
    questionText: '',
    expectedAnswer: '',
    rubric: '',
    markingCriteria: [],
  });

  const [formErrors, setFormErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    if (initialData) {
      const outcomeId =
        initialData.learningOutcome?._id ||
        initialData.learningOutcome?.id ||
        (typeof initialData.learningOutcome === 'string'
          ? initialData.learningOutcome
          : '');

      setFormData({
        questionNumber: initialData.questionNumber || '',
        questionOrder: initialData.questionOrder ?? 0,
        learningOutcome: outcomeId,
        maximumMarks: initialData.maximumMarks ?? 10,
        questionText: initialData.questionText || '',
        expectedAnswer: initialData.expectedAnswer || '',
        rubric: initialData.rubric || '',
        markingCriteria: initialData.markingCriteria || [],
      });
    } else {
      const defaultOutcome = mappedOutcomes[0]?.learningOutcome;
      const defaultOutcomeId =
        defaultOutcome?._id ||
        defaultOutcome?.id ||
        (typeof defaultOutcome === 'string' ? defaultOutcome : '');

      setFormData({
        questionNumber: `Q${existingQuestionsCount + 1}`,
        questionOrder: existingQuestionsCount,
        learningOutcome: defaultOutcomeId,
        maximumMarks: 10,
        questionText: '',
        expectedAnswer: '',
        rubric: '',
        markingCriteria: [],
      });
    }
    setFormErrors({});
    setServerError(null);
  }, [initialData, isOpen, mappedOutcomes.length, existingQuestionsCount]);

  const mutation = useMutation({
    mutationFn: async (payload) => {
      if (isEditing) {
        const id = initialData._id || initialData.id;
        return await assessmentQuestionsApi.update(id, payload);
      }
      return await assessmentQuestionsApi.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessment-questions', assessmentId] });
      onClose();
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        `Failed to ${isEditing ? 'update' : 'create'} question.`;
      setServerError(msg);
    },
  });

  const validate = () => {
    const errors = {};
    if (!formData.questionNumber.trim()) {
      errors.questionNumber = 'Question number is required (e.g., Q1)';
    }
    if (!formData.learningOutcome) {
      errors.learningOutcome = 'Please link a learning outcome';
    }
    if (formData.maximumMarks === '' || Number(formData.maximumMarks) <= 0) {
      errors.maximumMarks = 'Marks must be greater than zero';
    }
    if (!formData.questionText.trim()) {
      errors.questionText = 'Question prompt text is required';
    }
    if (!formData.expectedAnswer.trim()) {
      errors.expectedAnswer = 'Expected answer key is required';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    setServerError(null);

    const payload = {
      assessment: assessmentId,
      questionNumber: formData.questionNumber.trim(),
      questionOrder: Number(formData.questionOrder),
      learningOutcome: formData.learningOutcome,
      maximumMarks: Number(formData.maximumMarks),
      questionText: formData.questionText.trim(),
      expectedAnswer: formData.expectedAnswer.trim(),
      rubric: formData.rubric.trim() || undefined,
      markingCriteria:
        formData.markingCriteria.length > 0
          ? formData.markingCriteria
          : undefined,
    };

    mutation.mutate(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Assessment Question' : 'Add Assessment Question'}
      description={
        isEditing
          ? 'Modify prompt, answer key, or point weighting for this item.'
          : 'Authored test question with answer key and competency alignment.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && (
          <ErrorAlert message={serverError} onClose={() => setServerError(null)} />
        )}

        {mappedOutcomes.length === 0 && (
          <div className="p-3.5 rounded-lg bg-amber-50 text-amber-900 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">No Learning Outcomes mapped to this assessment</p>
              <p className="mt-0.5">
                Each question must be aligned to an assigned outcome. You can assign outcomes in Assessment Details.
              </p>
            </div>
          </div>
        )}

        {/* Question Number & Max Marks */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Question Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Q1, 1(a)"
              value={formData.questionNumber}
              onChange={(e) => {
                setFormData({ ...formData, questionNumber: e.target.value });
                if (formErrors.questionNumber) setFormErrors({ ...formErrors, questionNumber: null });
              }}
              className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                formErrors.questionNumber ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
              }`}
            />
            {formErrors.questionNumber && (
              <p className="text-xs text-rose-500 mt-1">{formErrors.questionNumber}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Question Maximum Marks <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={formData.maximumMarks}
              onChange={(e) => {
                setFormData({ ...formData, maximumMarks: e.target.value });
                if (formErrors.maximumMarks) setFormErrors({ ...formErrors, maximumMarks: null });
              }}
              className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                formErrors.maximumMarks ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
              }`}
            />
            {formErrors.maximumMarks && (
              <p className="text-xs text-rose-500 mt-1">{formErrors.maximumMarks}</p>
            )}
          </div>
        </div>

        {/* Linked Learning Outcome */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Linked Learning Outcome <span className="text-rose-500">*</span>
          </label>
          <select
            value={formData.learningOutcome}
            onChange={(e) => {
              setFormData({ ...formData, learningOutcome: e.target.value });
              if (formErrors.learningOutcome) setFormErrors({ ...formErrors, learningOutcome: null });
            }}
            disabled={mappedOutcomes.length === 0}
            className={`w-full px-3 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
              formErrors.learningOutcome ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
            }`}
          >
            <option value="" disabled>
              Select linked learning outcome
            </option>
            {mappedOutcomes.map((m) => {
              const lo = m.learningOutcome || {};
              const id = lo._id || lo.id || m._id;
              return (
                <option key={id} value={id}>
                  [{lo.code || 'CODE'}] {lo.title || 'Untitled'} (Allocated: {m.maximumMarks} pts)
                </option>
              );
            })}
          </select>
          {formErrors.learningOutcome && (
            <p className="text-xs text-rose-500 mt-1">{formErrors.learningOutcome}</p>
          )}
        </div>

        {/* Question Prompt */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Question Prompt / Text <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            placeholder="Enter the full question or problem statement here..."
            value={formData.questionText}
            onChange={(e) => {
              setFormData({ ...formData, questionText: e.target.value });
              if (formErrors.questionText) setFormErrors({ ...formErrors, questionText: null });
            }}
            className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
              formErrors.questionText ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
            }`}
          />
          {formErrors.questionText && (
            <p className="text-xs text-rose-500 mt-1">{formErrors.questionText}</p>
          )}
        </div>

        {/* Expected Answer Key */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
            Expected Answer Key / Model Solution <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            placeholder="Provide the ideal solution or acceptable answers for automated evaluation..."
            value={formData.expectedAnswer}
            onChange={(e) => {
              setFormData({ ...formData, expectedAnswer: e.target.value });
              if (formErrors.expectedAnswer) setFormErrors({ ...formErrors, expectedAnswer: null });
            }}
            className={`w-full px-3 py-2 text-sm rounded-lg border font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
              formErrors.expectedAnswer ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
            }`}
          />
          {formErrors.expectedAnswer && (
            <p className="text-xs text-rose-500 mt-1">{formErrors.expectedAnswer}</p>
          )}
        </div>

        {/* Rubric Builder */}
        <RubricBuilder
          rubric={formData.rubric}
          markingCriteria={formData.markingCriteria}
          onChangeRubric={(val) => setFormData({ ...formData, rubric: val })}
          onChangeMarkingCriteria={(val) => setFormData({ ...formData, markingCriteria: val })}
        />

        {/* Modal Actions */}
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
            disabled={mappedOutcomes.length === 0}
          >
            {isEditing ? 'Save Changes' : 'Add Question'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
