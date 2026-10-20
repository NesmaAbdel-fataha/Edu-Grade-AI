import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, TrendingUp } from 'lucide-react';
import Card from '../../../components/ui/Card';
import ProgressBar from '../../../components/ui/ProgressBar';
import LoadingState from '../../../components/ui/LoadingState';
import EmptyState from '../../../components/ui/EmptyState';
import { classesApi } from '../../../api/classes.api';

export default function ClassMasterySummary({ classId }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['classMastery', classId],
    queryFn: async () => {
      try {
        const res = await classesApi.getMastery(classId);
        return res.data || null;
      } catch (err) {
        return null;
      }
    },
    enabled: Boolean(classId),
  });

  if (isLoading) {
    return (
      <Card title="Classroom Learning Mastery">
        <LoadingState message="Loading mastery analytics..." size="sm" />
      </Card>
    );
  }

  const masteryItems = data?.outcomes || data?.masteryList || (Array.isArray(data) ? data : []);

  if (isError || !data || masteryItems.length === 0) {
    return (
      <Card
        title="Classroom Learning Mastery"
        description="Learning outcome achievement rate across all students in this class"
      >
        <EmptyState
          icon={BarChart3}
          title="No mastery data available"
          description="Mastery statistics will be calculated once student assessments are graded and evaluations are approved."
        />
      </Card>
    );
  }

  return (
    <Card
      title="Classroom Learning Mastery"
      description="Outcome achievement percentages across completed class evaluations"
    >
      <div className="space-y-4">
        {masteryItems.map((item, idx) => {
          const outcomeName = item.code || item.title || item.name || `Outcome ${idx + 1}`;
          const percentage = item.masteryPercentage !== undefined ? item.masteryPercentage : (item.percentage || 0);

          return (
            <div key={item._id || item.code || idx} className="space-y-1.5">
              <div className="flex justify-between items-center text-xs font-medium text-slate-700">
                <span className="truncate max-w-xs">{outcomeName}</span>
                <span className="text-slate-900 font-semibold">{percentage}%</span>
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
  );
}
