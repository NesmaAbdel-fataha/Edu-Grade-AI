import React from 'react';
import { Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useLocale } from '../../i18n/LocaleProvider';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function LoadingState({
  message = 'Loading...',
  description,
  className,
  size = 'md',
}) {
  const { t } = useLocale();
  const sizeMap = {
    sm: 'w-5 h-5',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  return (
    <div className={cn('flex flex-col items-center justify-center py-12 px-4 text-center', className)}>
      <Loader2 className={cn('animate-spin text-indigo-600 mb-3', sizeMap[size])} />
      <p className="text-sm font-medium text-slate-700">{t(message)}</p>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-sm">{t(description)}</p>}
    </div>
  );
}
