import React, { useState } from 'react';
import { Plus, Trash2, HelpCircle, CheckSquare } from 'lucide-react';
import Button from '../../../components/ui/Button';

export default function RubricBuilder({
  rubric = '',
  markingCriteria = [],
  onChangeRubric,
  onChangeMarkingCriteria,
}) {
  const [newCriterionText, setNewCriterionText] = useState('');

  const handleAddCriterion = () => {
    if (!newCriterionText.trim()) return;
    const updated = [...markingCriteria, newCriterionText.trim()];
    onChangeMarkingCriteria(updated);
    setNewCriterionText('');
  };

  const handleRemoveCriterion = (index) => {
    const updated = markingCriteria.filter((_, i) => i !== index);
    onChangeMarkingCriteria(updated);
  };

  const handleUpdateCriterion = (index, value) => {
    const updated = [...markingCriteria];
    updated[index] = value;
    onChangeMarkingCriteria(updated);
  };

  return (
    <div className="space-y-4 pt-3 border-t border-slate-200">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4 text-indigo-600" />
            Rubric & Marking Breakdown (Optional)
          </h4>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Define grading rules and step-by-step point criteria to guide evaluation.
          </p>
        </div>
      </div>

      {/* General Rubric Notes */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
          Grading Rubric Notes
        </label>
        <textarea
          rows={2}
          placeholder="e.g. Full marks for correct method even if minor arithmetic error. Deduct 1 mark for missing units."
          value={rubric}
          onChange={(e) => onChangeRubric(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
        />
      </div>

      {/* Step-by-Step Marking Criteria List */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
          Specific Marking Criteria Items
        </label>

        {markingCriteria.length > 0 && (
          <div className="space-y-2 mb-2">
            {markingCriteria.map((criterion, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-400 w-5 shrink-0 text-center">
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  value={criterion}
                  onChange={(e) => handleUpdateCriterion(idx, e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveCriterion(idx)}
                  className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors"
                  title="Remove Criterion"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add new criterion input */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="e.g. 1 pt: Correct formula written down"
            value={newCriterionText}
            onChange={(e) => setNewCriterionText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCriterion();
              }
            }}
            className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            icon={Plus}
            onClick={handleAddCriterion}
            disabled={!newCriterionText.trim()}
          >
            Add Point
          </Button>
        </div>
      </div>
    </div>
  );
}
