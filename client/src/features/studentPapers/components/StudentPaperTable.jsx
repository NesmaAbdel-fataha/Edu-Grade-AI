import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  BookOpen,
  Calendar,
  Image as ImageIcon,
  ArrowRight,
  Trash2,
  FileText,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import StatusBadge from '../../../components/ui/StatusBadge';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleDate, formatLocaleNumber } from '../../../i18n/translations';

export default function StudentPaperTable({ papers = [], onDelete, resolveEvaluationStatus }) {
  const navigate = useNavigate();
  const { language } = useLocale();

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <th className="py-3 px-4">Student</th>
              <th className="py-3 px-4">Assessment & Class</th>
              <th className="py-3 px-4">Submitted Date</th>
              <th className="py-3 px-4 text-center">Images</th>
              <th className="py-3 px-4 text-center">OCR Status</th>
              <th className="py-3 px-4 text-center">Evaluation Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {papers.map((paper) => {
              const id = paper._id || paper.id;
              const student = paper.student || {};
              const assessment = paper.assessment || {};
              const studentName =
                student.fullName ||
                `${student.firstName || ''} ${student.lastName || ''}`.trim() ||
                'Student';
              const rollNumber = student.rollNumber || '';
              const assessmentTitle = assessment.title || 'Assessment';
              const className = assessment.class?.name || 'Class';
              const imagesCount = paper.uploadedImages?.length || 0;
              const ocrStatus = paper.ocrStatus || 'Pending';
              // Grade document / current evaluations, not the stale correctionStatus.
              const evaluationStatus = resolveEvaluationStatus
                ? resolveEvaluationStatus(paper)
                : (paper.correctionStatus || 'Pending');
              const dateFormatted = paper.createdAt
                ? formatLocaleDate(paper.createdAt, language)
                : 'N/A';

              return (
                <tr
                  key={id}
                  className="hover:bg-slate-50/60 transition-colors group cursor-pointer"
                  onClick={() => navigate(`/papers/${id}`)}
                >
                  {/* Student */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0 border border-indigo-100">
                        {studentName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors truncate">
                          {studentName}
                        </p>
                        {rollNumber && (
                          <p className="text-[11px] font-mono text-slate-500">
                            Roll: {rollNumber}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Assessment & Class */}
                  <td className="py-3.5 px-4">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 truncate">
                        {assessmentTitle}
                      </p>
                      <p className="text-xs text-slate-500">
                        {className} • {assessment.subject || 'Subject'}
                      </p>
                    </div>
                  </td>

                  {/* Submitted Date */}
                  <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                    {dateFormatted}
                  </td>

                  {/* Images Count */}
                  <td className="py-3.5 px-4 text-center">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      <ImageIcon className="w-3 h-3 text-slate-500" />
                      {formatLocaleNumber(imagesCount, language)}
                    </span>
                  </td>

                  {/* OCR Status */}
                  <td className="py-3.5 px-4 text-center">
                    <StatusBadge status={ocrStatus} />
                  </td>

                  {/* Evaluation Status */}
                  <td className="py-3.5 px-4 text-center">
                    <StatusBadge status={evaluationStatus} />
                  </td>

                  {/* Actions */}
                  <td
                    className="py-3.5 px-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/papers/${id}`)}
                        className="text-xs"
                      >
                        View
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
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
