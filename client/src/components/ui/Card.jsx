import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function Card({
  title,
  description,
  action,
  children,
  className,
  headerClassName,
  bodyClassName,
  footer,
  footerClassName,
  ...props
}) {
  const hasHeader = title || description || action;

  return (
    <div
      className={cn('workspace-card bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden', className)}
      {...props}
    >
      {hasHeader && (
        <div className={cn('p-5 border-b border-slate-100 flex items-start justify-between gap-4', headerClassName)}>
          <div className="space-y-1">
            {title && <h3 className="text-base font-semibold text-slate-900">{title}</h3>}
            {description && <p className="text-sm text-slate-500">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn('p-5', bodyClassName)}>{children}</div>
      {footer && (
        <div className={cn('px-5 py-3 bg-slate-50 border-t border-slate-100', footerClassName)}>
          {footer}
        </div>
      )}
    </div>
  );
}
