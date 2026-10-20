import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileCheck, Calendar, ArrowRight } from 'lucide-react';
import Card from '../../../components/ui/Card';
import StatusBadge from '../../../components/ui/StatusBadge';
import LoadingState from '../../../components/ui/LoadingState';
import EmptyState from '../../../components/ui/EmptyState';
import { classesApi } from '../../../api/classes.api';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleDate, formatLocaleNumber } from '../../../i18n/translations';

export default function ClassAssessmentsList({ classId }) {
  const { language } = useLocale();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['classAssessments', classId],
    queryFn: async () => {
      const res = await classesApi.getAssessments(classId);
      return res.data?.docs || res.data || [];
    },
    enabled: Boolean(classId),
  });

  if (isLoading) {
    return (
      <Card title="Class Assessments">
        <LoadingState message="Loading assessments..." size="sm" />
      </Card>
    );
  }

  const assessments = Array.isArray(data) ? data : [];

  if (isError || assessments.length === 0) {
    return (
      <Card
        title="Class Assessments"
        description="Assessments and tests assigned to this classroom"
      >
        <EmptyState
          icon={FileCheck}
          title="No assessments created yet"
          description="Assessments for this class will appear here once created in the Assessments studio."
        />
      </Card>
    );
  }

  return (
    <Card
      title="Class Assessments"
      description={`${assessments.length} assessment${assessments.length === 1 ? '' : 's'} assigned to this classroom`}
    >
      <div className="divide-y divide-slate-100">
        {assessments.map((assessment) => {
          const id = assessment._id || assessment.id;
          return (
            <Link
              key={id}
              to={`/assessments/${id}`}
              className="py-3 px-2 -mx-2 rounded-lg flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors group"
            >
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors truncate" data-user-content>
                  {assessment.title}
                </h4>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span data-user-content>{assessment.subject || 'Subject'}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {assessment.date ? formatLocaleDate(assessment.date, language) : 'N/A'}
                  </span>
                  <span>•</span>
                  <span>
                    {language === 'ar'
                      ? `الحد الأقصى: ${formatLocaleNumber(assessment.totalMarks || 100, language)} درجة`
                      : `Max: ${formatLocaleNumber(assessment.totalMarks || 100, language)} pts`}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <StatusBadge status={assessment.status || 'Draft'} />
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
