import React from 'react';
import { Link } from 'react-router-dom';
import { User, Phone, Edit, Trash2, ArrowRight } from 'lucide-react';
import StatusBadge from '../../../components/ui/StatusBadge';
import Button from '../../../components/ui/Button';

export default function StudentTable({ students = [], onEdit, onDelete, showClassColumn = true }) {
  if (students.length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 font-semibold text-xs uppercase tracking-wider">
            <tr>
              <th scope="col" className="px-5 py-3.5">Roll No</th>
              <th scope="col" className="px-5 py-3.5">Student Name</th>
              {showClassColumn && <th scope="col" className="px-5 py-3.5">Classroom</th>}
              <th scope="col" className="px-5 py-3.5">Guardian Contact</th>
              <th scope="col" className="px-5 py-3.5">Status</th>
              <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {students.map((student) => {
              const id = student._id || student.id;
              const className = student.class
                ? typeof student.class === 'object'
                  ? `${student.class.name || ''} (${student.class.subject || ''})`
                  : 'Class'
                : 'Unassigned';

              return (
                <tr key={id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-4 font-mono font-medium text-slate-800">
                    {student.rollNumber}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 font-semibold text-xs flex items-center justify-center border border-indigo-100 shrink-0">
                        {student.firstName?.[0]?.toUpperCase()}
                        {student.lastName?.[0]?.toUpperCase()}
                      </div>
                      <div className="font-semibold text-slate-900">
                        <span data-user-content>{student.firstName} {student.lastName}</span>
                      </div>
                    </div>
                  </td>
                  {showClassColumn && (
                    <td className="px-5 py-4 text-slate-600 text-xs truncate max-w-[200px]">
                      {className}
                    </td>
                  )}
                  <td className="px-5 py-4 text-xs text-slate-600">
                    {student.guardianName ? (
                      <div>
                        <p className="font-medium text-slate-800">{student.guardianName}</p>
                        {student.guardianPhone && (
                          <p className="text-slate-500 flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3" />
                            {student.guardianPhone}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400 italic">None provided</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge
                      status={student.isActive !== false ? 'active' : 'inactive'}
                      label={student.isActive !== false ? 'Active' : 'Inactive'}
                    />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Link to={`/students/${id}`}>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50"
                          title="View student profile"
                        >
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onEdit(student)}
                        className="p-1.5 text-slate-500 hover:text-indigo-600"
                        title="Edit student"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDelete(student)}
                        className="p-1.5 text-slate-500 hover:text-rose-600"
                        title="Delete student"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden divide-y divide-slate-100">
        {students.map((student) => {
          const id = student._id || student.id;
          const className = student.class
            ? typeof student.class === 'object'
              ? `${student.class.name || ''}`
              : 'Class'
            : 'Unassigned';

          return (
            <div key={id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 font-semibold text-xs flex items-center justify-center border border-indigo-100 shrink-0">
                    {student.firstName?.[0]?.toUpperCase()}
                    {student.lastName?.[0]?.toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 text-sm">
                      <span data-user-content>{student.firstName} {student.lastName}</span>
                    </h4>
                    <p className="text-xs font-mono text-slate-500">
                      Roll: {student.rollNumber} • {className}
                    </p>
                  </div>
                </div>
                <StatusBadge
                  status={student.isActive !== false ? 'active' : 'inactive'}
                  label={student.isActive !== false ? 'Active' : 'Inactive'}
                />
              </div>

              {student.guardianName && (
                <div className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg">
                  <span className="font-medium text-slate-700">{student.guardianName}</span>
                  {student.guardianPhone && ` (${student.guardianPhone})`}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <Link to={`/students/${id}`}>
                  <Button size="sm" variant="outline" icon={ArrowRight}>
                    View Profile
                  </Button>
                </Link>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onEdit(student)}
                    className="p-1.5"
                  >
                    <Edit className="w-4 h-4 text-slate-500" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onDelete(student)}
                    className="p-1.5 text-slate-500 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
