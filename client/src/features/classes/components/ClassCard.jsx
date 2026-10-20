import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calendar, GraduationCap, Edit, Trash2, ArrowRight } from 'lucide-react';
import Card from '../../../components/ui/Card';
import StatusBadge from '../../../components/ui/StatusBadge';
import Button from '../../../components/ui/Button';

export default function ClassCard({ classItem, onEdit, onDelete }) {
  const id = classItem._id || classItem.id;
  const teacherName = classItem.teacher
    ? typeof classItem.teacher === 'object'
      ? `${classItem.teacher.firstName || ''} ${classItem.teacher.lastName || ''}`.trim()
      : null
    : null;

  return (
    <Card className="classroom-register-row hover:shadow-md transition-shadow">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <h3 className="text-base font-bold text-slate-900 truncate" title={classItem.name}>
              {classItem.name}
            </h3>
            <p className="text-xs font-medium text-indigo-600 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              {classItem.subject}
            </p>
          </div>
          <StatusBadge
            status={classItem.isActive ? 'active' : 'inactive'}
            label={classItem.isActive ? 'Active' : 'Inactive'}
          />
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 truncate">
            <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{classItem.gradeLevel}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{classItem.semester}</span>
          </div>
          <div className="col-span-2 text-slate-500 text-[11px] truncate">
            Academic Year: <span className="font-medium text-slate-700">{classItem.academicYear}</span>
          </div>
          {teacherName && (
            <div className="col-span-2 text-slate-500 text-[11px] truncate">
              Teacher: <span className="font-medium text-slate-700">{teacherName}</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
        <Link to={`/classes/${id}`}>
          <Button size="sm" variant="primary" icon={ArrowRight}>
            View Class
          </Button>
        </Link>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onEdit(classItem)}
            aria-label={`Edit ${classItem.name}`}
            className="p-1.5"
          >
            <Edit className="w-4 h-4 text-slate-500 hover:text-indigo-600" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onDelete(classItem)}
            aria-label={`Delete ${classItem.name}`}
            className="p-1.5 text-slate-500 hover:text-rose-600"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
