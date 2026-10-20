import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useLocale } from '../../i18n/LocaleProvider';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const statusConfig = {
  // Assessment Statuses
  Draft: { label: 'Draft', bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' },
  ReadyForCorrection: { label: 'Ready for Correction', bg: 'bg-orange-50', text: 'text-orange-800', border: 'border-orange-200' },
  Correcting: { label: 'Correcting', bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
  Reviewed: { label: 'Reviewed', bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  Published: { label: 'Published', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  Closed: { label: 'Closed', bg: 'bg-slate-100', text: 'text-slate-600', border: 'border-slate-300' },

  // Student Paper / Evaluation / OCR Statuses
  Pending: { label: 'Pending', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  Processing: { label: 'Processing', bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  Completed: { label: 'Completed', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  'In Progress': { label: 'In Progress', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  Proposed: { label: 'Proposed', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  Approved: { label: 'Approved', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  Rejected: { label: 'Rejected', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  Overridden: { label: 'Overridden', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  Superseded: { label: 'Superseded', bg: 'bg-slate-100', text: 'text-slate-500', border: 'border-slate-300' },
  Failed: { label: 'Failed', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  Graded: { label: 'Graded', bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },

  // General / Fallbacks
  active: { label: 'Active', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  inactive: { label: 'Inactive', bg: 'bg-slate-100', text: 'text-slate-600', border: 'border-slate-200' },
  pending: { label: 'Pending', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  success: { label: 'Success', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  warning: { label: 'Warning', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  error: { label: 'Error', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
};

export default function StatusBadge({ status, label, className }) {
  const { t } = useLocale();
  if (!status) return null;

  const normalizedKey = Object.keys(statusConfig).find(
    (k) => k.toLowerCase() === String(status).toLowerCase()
  );

  const config = normalizedKey
    ? statusConfig[normalizedKey]
    : { label: String(status), bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
        config.bg,
        config.text,
        config.border,
        className
      )}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5 opacity-70" />
      {t(label || config.label)}
    </span>
  );
}
