import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, BookOpen, BarChart3, AlertTriangle, FileText, CheckCircle2 } from 'lucide-react';
import Card from '../../../components/ui/Card';
import ProgressBar from '../../../components/ui/ProgressBar';
import StatusBadge from '../../../components/ui/StatusBadge';
import LoadingState from '../../../components/ui/LoadingState';
import EmptyState from '../../../components/ui/EmptyState';
import { studentsApi } from '../../../api/students.api';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleNumber } from '../../../i18n/translations';

export default function StudentAcademicSummary({ studentId }) {
  const { language } = useLocale();
  const [activeTab, setActiveTab] = useState('grades');

  // Grades Query
  const { data: gradesData, isLoading: gradesLoading } = useQuery({
    queryKey: ['studentGrades', studentId],
    queryFn: async () => {
      const res = await studentsApi.getGrades(studentId);
      return res.data?.docs || res.data || [];
    },
    enabled: Boolean(studentId),
  });

  // Learning Outcomes Query
  const { data: outcomesData, isLoading: outcomesLoading } = useQuery({
    queryKey: ['studentOutcomes', studentId],
    queryFn: async () => {
      try {
        const res = await studentsApi.getLearningOutcomes(studentId);
        return res.data || [];
      } catch {
        return [];
      }
    },
    enabled: Boolean(studentId),
  });

  // Mastery Query
  const { data: masteryData, isLoading: masteryLoading } = useQuery({
    queryKey: ['studentMastery', studentId],
    queryFn: async () => {
      try {
        const res = await studentsApi.getMastery(studentId);
        return res.data || null;
      } catch {
        return null;
      }
    },
    enabled: Boolean(studentId),
  });

  // Learning Gaps Query
  const { data: gapsData, isLoading: gapsLoading } = useQuery({
    queryKey: ['studentGaps', studentId],
    queryFn: async () => {
      try {
        const res = await studentsApi.getLearningGaps(studentId);
        return res.data || [];
      } catch {
        return [];
      }
    },
    enabled: Boolean(studentId),
  });

  const grades = Array.isArray(gradesData) ? gradesData : [];
  const outcomes = Array.isArray(outcomesData) ? outcomesData : [];
  const gaps = Array.isArray(gapsData) ? gapsData : (gapsData?.gaps || []);
  const masteryItems = masteryData?.outcomes || (Array.isArray(masteryData) ? masteryData : []);

  const tabs = [
    { id: 'grades', name: 'Grades & Assessments', icon: Award, count: grades.length },
    { id: 'mastery', name: 'Mastery & Outcomes', icon: BarChart3, count: masteryItems.length },
    { id: 'gaps', name: 'Learning Gaps', icon: AlertTriangle, count: gaps.length },
  ];

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.name}</span>
              {tab.count > 0 && (
                <span className="ml-1.5 px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-700 font-semibold">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      {activeTab === 'grades' && (
        <div>
          {gradesLoading ? (
            <LoadingState message="Loading grades..." size="sm" />
          ) : grades.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No grades recorded yet"
              description="Evaluated student scores will be compiled here after assessment papers are approved."
            />
          ) : (
            <div className="space-y-3">
              {grades.map((grade) => {
                const assessmentTitle =
                  typeof grade.assessment === 'object'
                    ? grade.assessment?.title || 'Assessment'
                    : 'Assessment';

                return (
                  <Card key={grade._id || grade.id} className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{assessmentTitle}</h4>
                          <StatusBadge status={grade.status || 'Draft'} />
                        </div>
                        {grade.feedback && (
                          <p className="text-xs text-slate-600 italic">"{grade.feedback}"</p>
                        )}
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <p className="text-base font-bold text-slate-900">
                            {formatLocaleNumber(grade.marksObtained ?? grade.score ?? 0, language)} / {formatLocaleNumber(grade.totalMarks ?? grade.maxScore ?? 100, language)}
                          </p>
                          <p className="text-xs text-slate-500">{formatLocaleNumber(grade.percentage ?? 0, language)}%</p>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'mastery' && (
        <div>
          {masteryLoading || outcomesLoading ? (
            <LoadingState message="Loading outcome analytics..." size="sm" />
          ) : masteryItems.length === 0 && outcomes.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No mastery calculations found"
              description="Curricular outcome mastery metrics will appear here once assignments are graded."
            />
          ) : (
            <Card title="Outcome Mastery Breakdown">
              <div className="space-y-4">
                {(masteryItems.length > 0 ? masteryItems : outcomes).map((item, idx) => {
                  const outcomeTitle =
                    item.outcome?.title || item.title || item.code || `Learning Outcome ${idx + 1}`;
                  const percentage = item.masteryPercentage ?? item.percentage ?? 0;

                  return (
                    <div key={item._id || idx} className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs font-medium text-slate-700">
                        <span className="truncate max-w-sm">{outcomeTitle}</span>
                        <span className="font-semibold text-slate-900">{formatLocaleNumber(percentage, language)}%</span>
                      </div>
                      <ProgressBar
                        value={percentage}
                        max={100}
                        variant={percentage >= 75 ? 'success' : percentage >= 50 ? 'primary' : 'warning'}
                        size="sm"
                      />
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'gaps' && (
        <div>
          {gapsLoading ? (
            <LoadingState message="Checking for learning gaps..." size="sm" />
          ) : gaps.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No learning gaps detected"
              description="Student is currently on track or has no identified struggling concepts."
            />
          ) : (
            <div className="space-y-3">
              {gaps.map((gap, idx) => (
                <Card key={gap._id || idx} className="border-amber-200 bg-amber-50/20 p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-amber-900">
                        {gap.topic || gap.outcomeTitle || gap.name || 'Concept Gap'}
                      </h4>
                      <p className="text-xs text-amber-800 leading-relaxed">
                        {gap.description || gap.recommendation || 'Scored below standard mastery threshold on this topic.'}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
