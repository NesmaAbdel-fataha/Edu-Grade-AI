import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, BookOpen, Layers, Edit2, Trash2, ArrowRight } from 'lucide-react';
import Button from '../../../components/ui/Button';
import StatusBadge from '../../../components/ui/StatusBadge';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleDate, formatLocaleNumber } from '../../../i18n/translations';

export default function AssessmentCard({ assessment, onEdit, onDelete }) {
  const navigate = useNavigate();
  const { language } = useLocale();
  const id = assessment._id || assessment.id;
  const title = assessment.title || 'Untitled Assessment';
  const type = assessment.type || 'Custom';
  const subject = assessment.subject || 'General';
  const status = assessment.status || 'Draft';
  const totalMarks = assessment.totalMarks || 100;
  const className = assessment.class?.name || (typeof assessment.class === 'string' ? assessment.class : 'Class Section');
  const dateFormatted = assessment.date ? formatLocaleDate(assessment.date, language) : 'No date set';

  return (
    <div className="assessment-register-row bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
      <div className="space-y-3">
        {/* Header Badges */}
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
            <span data-user-content>{type}</span>
          </span>
          <StatusBadge status={status} />
        </div>

        {/* Title */}
        <div>
          <Link
            to={`/assessments/${id}`}
            className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1"
          >
            <span data-user-content>{title}</span>
          </Link>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium text-slate-700" data-user-content>{className}</span>
            <span>•</span>
            <span data-user-content>{subject}</span>
          </p>
        </div>

        {/* Meta Stats */}
        <div className="assessment-meta grid grid-cols-2 gap-2 pt-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
          <div className="flex items-center gap-1.5 truncate">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{dateFormatted}</span>
          </div>
          <div className="flex items-center gap-1.5 justify-end font-medium text-indigo-700">
            <Layers className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span>{formatLocaleNumber(totalMarks, language)} {language === 'ar' ? 'نقطة كحد أقصى' : 'pts max'}</span>
          </div>
        </div>

        {assessment.notes && (
          <p className="assessment-note text-xs text-slate-500 line-clamp-2 italic">
            <span data-user-content>{assessment.notes}</span>
          </p>
        )}
      </div>

      {/* Footer Actions */}
      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigate(`/assessments/${id}`)}
          className="text-xs"
        >
          <span>Details</span>
          <ArrowRight className="w-3.5 h-3.5 ml-1" />
        </Button>

        <div className="flex items-center gap-1">
          {status !== 'Closed' && onEdit && (
            <Button
              size="sm"
              variant="ghost"
              icon={Edit2}
              onClick={() => onEdit(assessment)}
              title="Edit Assessment"
            />
          )}
          {onDelete && (
            <Button
              size="sm"
              variant="ghost"
              icon={Trash2}
              onClick={() => onDelete(assessment)}
              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
              title="Delete Assessment"
            />
          )}
        </div>
      </div>
    </div>
  );
}
