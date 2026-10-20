import React, { useState } from 'react';
import {
  HelpCircle,
  GraduationCap,
  Edit2,
  Trash2,
  ChevronUp,
  ChevronDown,
  CheckCircle2,
  FileText,
  ListOrdered,
} from 'lucide-react';
import Button from '../../../components/ui/Button';

export default function QuestionCard({
  question,
  index,
  totalCount,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
  isClosed = false,
}) {
  const [showAnswer, setShowAnswer] = useState(false);

  const qNumber = question.questionNumber || `Q${index + 1}`;
  const maxMarks = question.maximumMarks || 0;
  const outcome = question.learningOutcome || {};
  const loCode = outcome.code || 'LO';
  const loTitle = outcome.title || 'Learning Outcome';
  const rubric = question.rubric;
  const criteria = question.markingCriteria || [];

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm hover:border-slate-300 transition-all p-5 space-y-4">
      {/* Top Bar: Question Number, Outcome & Marks */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-sm font-bold bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
            {qNumber}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100" data-user-content>
            <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
            [{loCode}] {loTitle}
          </span>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold font-mono bg-emerald-50 text-emerald-700 border border-emerald-100">
            {maxMarks} pts max
          </span>

          {/* Reordering Buttons */}
          {!isClosed && (
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => onMoveUp(index)}
                disabled={index === 0}
                className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Move Question Up"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onMoveDown(index)}
                disabled={index === totalCount - 1}
                className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Move Question Down"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Question Prompt / Text */}
      <div className="space-y-1">
        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          Question Prompt
        </h4>
        <p className="text-sm text-slate-900 whitespace-pre-wrap leading-relaxed font-medium" data-user-content>
          {question.questionText}
        </p>
      </div>

      {/* Expected Answer Key Section */}
      <div className="bg-slate-50 rounded-lg border border-slate-100 p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5 uppercase tracking-wider">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Expected Answer Key
          </span>
          <button
            type="button"
            onClick={() => setShowAnswer(!showAnswer)}
            className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
          >
            {showAnswer ? 'Hide Answer' : 'Show Answer'}
          </button>
        </div>

        {showAnswer ? (
          <p className="text-xs text-slate-800 whitespace-pre-wrap font-mono bg-white p-2.5 rounded border border-slate-200 mt-1" data-user-content>
            {question.expectedAnswer}
          </p>
        ) : (
          <p className="text-xs text-slate-400 italic">
            Answer key hidden. Click &quot;Show Answer&quot; to inspect standard solution.
          </p>
        )}
      </div>

      {/* Rubric / Criteria if configured */}
      {(rubric || criteria.length > 0) && (
        <div className="pt-2 text-xs space-y-2 border-t border-slate-100">
          {rubric && (
            <div>
              <span className="font-semibold text-slate-700">Rubric Note: </span>
              <span className="text-slate-600 italic">{rubric}</span>
            </div>
          )}

          {criteria.length > 0 && (
            <div>
              <span className="font-semibold text-slate-700 block mb-1">
                Marking Criteria:
              </span>
              <ul className="list-disc list-inside space-y-0.5 text-slate-600 pl-1">
                {criteria.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Footer Actions */}
      {!isClosed && (
        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            icon={Edit2}
            onClick={() => onEdit(question)}
            className="text-xs"
          >
            Edit Question
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            onClick={() => onDelete(question)}
            className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
          >
            Delete
          </Button>
        </div>
      )}
    </div>
  );
}
