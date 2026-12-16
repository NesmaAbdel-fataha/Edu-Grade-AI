import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GraduationCap,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Layers,
  BookOpen,
} from 'lucide-react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import Modal from '../../../components/ui/Modal';
import LoadingState from '../../../components/ui/LoadingState';
import EmptyState from '../../../components/ui/EmptyState';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import ProgressBar from '../../../components/ui/ProgressBar';
import { assessmentLearningOutcomesApi } from '../../../api/assessmentLearningOutcomes.api';
import { learningOutcomesApi } from '../../../api/learningOutcomes.api';

export default function AssessmentLearningOutcomes({
  assessmentId,
  assessmentTotalMarks = 100,
  subject = '',
  isClosed = false,
}) {
  const queryClient = useQueryClient();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedOutcomeId, setSelectedOutcomeId] = useState('');
  const [maximumMarksInput, setMaximumMarksInput] = useState('');
  const [editingMapping, setEditingMapping] = useState(null);
  const [editMarksInput, setEditMarksInput] = useState('');
  const [deletingMapping, setDeletingMapping] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Fetch Assessment Mapped Outcomes & Allocation
  const {
    data: mappedData,
    isLoading: isLoadingMapped,
    isError: isErrorMapped,
    error: errorMapped,
    refetch,
  } = useQuery({
    queryKey: ['assessment-learning-outcomes', assessmentId],
    queryFn: () => assessmentLearningOutcomesApi.getByAssessment(assessmentId),
    enabled: Boolean(assessmentId),
  });

  const responseData = mappedData?.data || {};
  const mappings = responseData.mappings || [];
  const allocation = responseData.allocation || {
    allocatedMarks: mappings.reduce((sum, m) => sum + (m.maximumMarks || 0), 0),
    assessmentTotalMarks,
    remainingMarks: Math.max(0, assessmentTotalMarks - mappings.reduce((sum, m) => sum + (m.maximumMarks || 0), 0)),
    isComplete: false,
  };

  // Fetch all Available Subject Outcomes for assignment
  const { data: allOutcomesData, isLoading: isLoadingAllOutcomes } = useQuery({
    queryKey: ['learning-outcomes', { subject, limit: 100 }],
    queryFn: () => learningOutcomesApi.getAll({ subject, limit: 100 }),
    enabled: isAddModalOpen && Boolean(subject),
  });

  const allOutcomes = allOutcomesData?.data?.docs || (Array.isArray(allOutcomesData?.data) ? allOutcomesData.data : []);

  // Filter out already mapped outcomes
  const assignedOutcomeIds = new Set(
    mappings.map((m) => (m.learningOutcome?._id || m.learningOutcome?.id || m.learningOutcome))
  );
  const unassignedOutcomes = allOutcomes.filter(
    (lo) => !assignedOutcomeIds.has(lo._id || lo.id)
  );

  // The available outcomes only load after the dialog opens, so the first one is
  // selected once the list arrives. Without this the select shows the first
  // option while form state stays empty, and submitting reports
  // "Please select a learning outcome."
  const unassignedOutcomeIds = unassignedOutcomes.map((lo) => lo._id || lo.id);
  const unassignedOutcomeKey = unassignedOutcomeIds.join(',');

  useEffect(() => {
    if (!isAddModalOpen || !unassignedOutcomeKey) return;
    if (!selectedOutcomeId || !unassignedOutcomeIds.includes(selectedOutcomeId)) {
      setSelectedOutcomeId(unassignedOutcomeIds[0]);
    }
  }, [isAddModalOpen, unassignedOutcomeKey, selectedOutcomeId]);

  // Mutation: Assign Outcome
  const assignMutation = useMutation({
    mutationFn: async (payload) => {
      return await assessmentLearningOutcomesApi.assign(assessmentId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessment-learning-outcomes', assessmentId] });
      setIsAddModalOpen(false);
      setSelectedOutcomeId('');
      setMaximumMarksInput('');
      setActionError(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to assign learning outcome.';
      setActionError(msg);
    },
  });

  // Mutation: Update Mapping Marks
  const updateMutation = useMutation({
    mutationFn: async ({ mappingId, maximumMarks }) => {
      return await assessmentLearningOutcomesApi.update(mappingId, { maximumMarks });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessment-learning-outcomes', assessmentId] });
      setEditingMapping(null);
      setEditMarksInput('');
      setActionError(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to update outcome marks.';
      setActionError(msg);
    },
  });

  // Mutation: Delete Mapping
  const deleteMutation = useMutation({
    mutationFn: async (mappingId) => {
      return await assessmentLearningOutcomesApi.delete(mappingId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessment-learning-outcomes', assessmentId] });
      setDeletingMapping(null);
      setActionError(null);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to remove learning outcome.';
      setActionError(msg);
    },
  });

  const handleOpenAdd = () => {
    setSelectedOutcomeId(unassignedOutcomes[0]?._id || unassignedOutcomes[0]?.id || '');
    setMaximumMarksInput(allocation.remainingMarks > 0 ? allocation.remainingMarks.toString() : '10');
    setActionError(null);
    setIsAddModalOpen(true);
  };

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    if (!selectedOutcomeId) {
      setActionError('Please select a learning outcome.');
      return;
    }
    const marks = Number(maximumMarksInput);
    if (!marks || marks <= 0) {
      setActionError('Maximum marks must be greater than zero.');
      return;
    }
    setActionError(null);
    assignMutation.mutate({
      learningOutcome: selectedOutcomeId,
      maximumMarks: marks,
    });
  };

  const handleOpenEdit = (mapping) => {
    setEditingMapping(mapping);
    setEditMarksInput(mapping.maximumMarks.toString());
    setActionError(null);
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    const marks = Number(editMarksInput);
    if (!marks || marks <= 0) {
      setActionError('Maximum marks must be greater than zero.');
      return;
    }
    setActionError(null);
    const mappingId = editingMapping._id || editingMapping.id;
    updateMutation.mutate({ mappingId, maximumMarks: marks });
  };

  const handleDeleteConfirm = () => {
    if (!deletingMapping) return;
    const mappingId = deletingMapping._id || deletingMapping.id;
    deleteMutation.mutate(mappingId);
  };

  const totalAllocated = allocation.allocatedMarks || 0;
  const maxAssessmentMarks = allocation.assessmentTotalMarks || assessmentTotalMarks;
  const percentAllocated = Math.min(100, Math.round((totalAllocated / maxAssessmentMarks) * 100));

  return (
    <div className="space-y-4">
      {/* Action Error Alert */}
      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      {/* Allocation Summary Card */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-indigo-600" />
              Target Learning Outcomes
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Align examination items with curriculum competencies and mark weights.
            </p>
          </div>

          {!isClosed && (
            <Button
              size="sm"
              variant="primary"
              icon={Plus}
              onClick={handleOpenAdd}
              disabled={isLoadingMapped}
            >
              Assign Outcome
            </Button>
          )}
        </div>

        {/* Mark Allocation Gauge */}
        <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-100 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              Mark Allocation Progress:
            </span>
            <span className="font-mono font-bold text-slate-900">
              {totalAllocated} / {maxAssessmentMarks} pts ({percentAllocated}%)
            </span>
          </div>

          <ProgressBar
            value={totalAllocated}
            max={maxAssessmentMarks}
            variant={
              percentAllocated === 100
                ? 'success'
                : percentAllocated > 100
                ? 'danger'
                : 'default'
            }
          />

          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
            {allocation.isComplete || percentAllocated === 100 ? (
              <span className="text-emerald-600 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                100% of assessment points allocated
              </span>
            ) : allocation.remainingMarks > 0 ? (
              <span className="text-amber-600 font-medium flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {allocation.remainingMarks} pts remaining to allocate
              </span>
            ) : (
              <span>All marks allocated</span>
            )}
            <span>{mappings.length} outcome{mappings.length === 1 ? '' : 's'} assigned</span>
          </div>
        </div>
      </div>

      {/* Mappings List */}
      {isLoadingMapped ? (
        <LoadingState message="Loading assigned learning outcomes..." size="sm" />
      ) : isErrorMapped ? (
        <ErrorAlert
          title="Could not load assessment outcomes"
          message={errorMapped?.message || 'Error communicating with server.'}
          onRetry={refetch}
        />
      ) : mappings.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No outcomes assigned"
          description="Map curricular learning outcomes to this assessment to evaluate specific student competencies and generate mastery analytics."
          action={
            !isClosed ? (
              <Button size="sm" variant="primary" icon={Plus} onClick={handleOpenAdd}>
                Assign First Outcome
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {mappings.map((mapping) => {
            const lo = mapping.learningOutcome || {};
            const code = lo.code || 'CODE';
            const title = lo.title || 'Untitled Learning Outcome';
            const desc = lo.description;
            const maxMarks = mapping.maximumMarks || 0;

            return (
              <div
                key={mapping._id || mapping.id}
                className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                      {code}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                      {maxMarks} pts ({Math.round((maxMarks / maxAssessmentMarks) * 100)}%)
                    </span>
                  </div>

                  <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                    {title}
                  </h4>

                  {desc && (
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {desc}
                    </p>
                  )}
                </div>

                {!isClosed && (
                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-end gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Edit2}
                      onClick={() => handleOpenEdit(mapping)}
                      title="Edit Allocated Points"
                      className="text-xs text-slate-600 hover:text-slate-900"
                    >
                      Edit Marks
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Trash2}
                      onClick={() => setDeletingMapping(mapping)}
                      className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                      title="Remove from Assessment"
                    >
                      Remove
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Assign Learning Outcome */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Assign Learning Outcome"
        description={`Select a competency for ${subject || 'this subject'} and specify its mark allocation.`}
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {actionError && (
            <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
          )}

          {isLoadingAllOutcomes ? (
            <LoadingState message="Loading available outcomes..." size="sm" />
          ) : unassignedOutcomes.length === 0 ? (
            <div className="p-4 rounded-lg bg-amber-50 text-amber-900 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-semibold">No unassigned outcomes available</p>
                <p className="mt-0.5">
                  All learning outcomes for <strong>{subject}</strong> are already mapped to this assessment, or none exist yet.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Learning Outcome <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedOutcomeId}
                  onChange={(e) => setSelectedOutcomeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                >
                  <option value="">Select a learning outcome</option>
                  {unassignedOutcomes.map((lo) => (
                    <option key={lo._id || lo.id} value={lo._id || lo.id}>
                      [{lo.code}] {lo.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Allocated Marks (Max Points) <span className="text-rose-500">*</span>
                  </label>
                  {allocation.remainingMarks > 0 && (
                    <span className="text-[11px] text-slate-500">
                      Remaining unallocated: <strong>{allocation.remainingMarks} pts</strong>
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  min="1"
                  max={maxAssessmentMarks}
                  value={maximumMarksInput}
                  onChange={(e) => setMaximumMarksInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddModalOpen(false)}
                  disabled={assignMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={assignMutation.isPending}
                >
                  Assign to Assessment
                </Button>
              </div>
            </>
          )}
        </form>
      </Modal>

      {/* Modal: Edit Mapping Marks */}
      <Modal
        isOpen={Boolean(editingMapping)}
        onClose={() => setEditingMapping(null)}
        title="Edit Allocated Marks"
        description={`Update maximum points for ${editingMapping?.learningOutcome?.code || 'learning outcome'}.`}
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {actionError && (
            <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Max Points <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min="1"
              max={maxAssessmentMarks}
              value={editMarksInput}
              onChange={(e) => setEditMarksInput(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingMapping(null)}
              disabled={updateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={updateMutation.isPending}
            >
              Update Marks
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Remove Mapping Confirmation */}
      <Modal
        isOpen={Boolean(deletingMapping)}
        onClose={() => setDeletingMapping(null)}
        title="Remove Learning Outcome"
        description="Are you sure you want to remove this learning outcome from the assessment?"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will unmap <strong>{deletingMapping?.learningOutcome?.code}</strong> ({deletingMapping?.maximumMarks} pts) from this assessment. The learning outcome itself will remain available.
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingMapping(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Remove Mapping
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
