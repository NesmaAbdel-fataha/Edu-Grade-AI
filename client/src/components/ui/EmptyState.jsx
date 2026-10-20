import React from 'react';
import { Inbox } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useLocale } from '../../i18n/LocaleProvider';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'No data found',
  description = 'There are currently no items to display.',
  action,
  className,
}) {
  const { t } = useLocale();
  return (
    <div className={cn('flex flex-col items-center justify-center py-12 px-4 text-center rounded-xl border-2 border-dashed border-slate-200 bg-white/50', className)}>
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h4 className="text-base font-semibold text-slate-800">{t(title)}</h4>
      {description && <p className="text-sm text-slate-500 mt-1 max-w-sm">{t(description)}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
