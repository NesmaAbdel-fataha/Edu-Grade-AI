import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  User,
  BookOpen,
  Calendar,
  Image as ImageIcon,
  ArrowRight,
  Trash2,
  BrainCircuit,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import StatusBadge from '../../../components/ui/StatusBadge';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleDate, formatLocaleNumber } from '../../../i18n/translations';

export default function StudentPaperCard({ paper, onDelete, evaluationStatus }) {
  const navigate = useNavigate();
  const { language, t } = useLocale();
  const id = paper._id || paper.id;
  const student = paper.student || {};
  const assessment = paper.assessment || {};
  const studentName = student.fullName || `${student.firstName || ''} ${student.lastName || ''}`.trim() || 'Student';
  const rollNumber = student.rollNumber || '';
  const assessmentTitle = assessment.title || 'Assessment';
  const className = assessment.class?.name || 'Class';
  const imagesCount = paper.uploadedImages?.length || 0;
  const ocrStatus = paper.ocrStatus || 'Pending';
  // Grade document / current evaluations, not the stale correctionStatus.
  const resolvedEvaluationStatus = evaluationStatus || paper.correctionStatus || 'Pending';
  const dateFormatted = paper.createdAt ? formatLocaleDate(paper.createdAt, language) : 'N/A';

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all p-5 flex flex-col justify-between group">
      <div className="space-y-3">
        {/* Top Badges */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">OCR:</span>
            <StatusBadge status={ocrStatus} />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">Grading:</span>
            <StatusBadge status={resolvedEvaluationStatus} />
          </div>
        </div>

        {/* Student & Assessment Title */}
        <div>
          <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors flex items-center gap-1.5">
            <User className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate" data-user-content>{studentName}</span>
            {rollNumber && (
              <span className="text-xs font-mono font-normal text-slate-500">
                ({rollNumber})
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate font-medium" data-user-content>{assessmentTitle}</span>
            <span>•</span>
            <span className="text-slate-500" data-user-content>{className}</span>
          </p>
        </div>

        {/* File metadata */}
        <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>{dateFormatted}</span>
          </div>
          <div className="flex items-center gap-1.5 justify-end text-slate-700 font-medium">
            <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
            <span>{formatLocaleNumber(imagesCount, language)} {t(imagesCount === 1 ? 'image' : 'Images')}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigate(`/papers/${id}`)}
          className="text-xs"
        >
          <span>View Paper</span>
          <ArrowRight className="w-3.5 h-3.5 ml-1" />
        </Button>

        {onDelete && (
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            onClick={() => onDelete(paper)}
            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
            title="Delete Paper"
          />
        )}
      </div>
    </div>
  );
}
