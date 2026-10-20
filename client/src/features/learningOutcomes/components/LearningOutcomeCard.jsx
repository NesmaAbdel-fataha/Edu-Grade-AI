import React from 'react';
import { GraduationCap, Edit2, Trash2, BookOpen } from 'lucide-react';
import Button from '../../../components/ui/Button';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleDate } from '../../../i18n/translations';

export default function LearningOutcomeCard({ outcome, onEdit, onDelete }) {
  const { language } = useLocale();
  const code = outcome.code || 'LO.CODE';
  const title = outcome.title || 'Untitled Outcome';
  const subject = outcome.subject || 'General';
  const description = outcome.description;

  return (
    <div className="outcome-register-row bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="space-y-3">
        {/* Header: Code & Subject badge */}
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
            <span data-user-content>{code}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
            <BookOpen className="w-3 h-3" />
            <span data-user-content>{subject}</span>
          </span>
        </div>

        {/* Title */}
        <div>
          <h3 className="text-base font-semibold text-slate-900 leading-snug" data-user-content>
            {title}
          </h3>
        </div>

        {/* Description */}
        {description ? (
          <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed" data-user-content>
            {description}
          </p>
        ) : (
          <p className="text-xs text-slate-400 italic">
            No specific description provided.
          </p>
        )}
      </div>

      {/* Footer Actions */}
      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
        <div className="text-[11px] text-slate-400">
          {outcome.createdAt ? formatLocaleDate(outcome.createdAt, language) : ''}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            icon={Edit2}
            onClick={() => onEdit(outcome)}
            title="Edit Outcome"
          />
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            onClick={() => onDelete(outcome)}
            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
            title="Delete Outcome"
          />
        </div>
      </div>
    </div>
  );
}
