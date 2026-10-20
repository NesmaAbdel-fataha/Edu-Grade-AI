import React from 'react';
import { AlertCircle, XCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useLocale } from '../../i18n/LocaleProvider';
import { localizeApiError } from '../../i18n/translations';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function ErrorAlert({
  title = 'An error occurred',
  message,
  onRetry,
  onClose,
  className,
}) {
  const { t, language } = useLocale();
  const displayMessage = message
    ? (language === 'ar' && t(message) === message && /[A-Za-z]/.test(message)
      ? localizeApiError({ message }, language).message
      : t(message))
    : '';
  if (!message && !title) return null;

  return (
    <div
      className={cn(
        'rounded-lg bg-rose-50 border border-rose-200 p-4 text-rose-900',
        className
      )}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          {title && <h5 className="text-sm font-semibold text-rose-900">{t(title)}</h5>}
          {message && <p className="text-sm text-rose-700 mt-0.5">{displayMessage}</p>}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 text-xs font-semibold text-rose-700 hover:text-rose-900 underline underline-offset-2"
            >
              {t('Try again')}
            </button>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-rose-500 hover:text-rose-700 p-1 rounded transition-colors"
          >
            <XCircle className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
