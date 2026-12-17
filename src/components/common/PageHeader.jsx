
import React from 'react';

export default function PageHeader({
  title,
  description,
  children,
}) {
  return (
    <div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-3 border-b border-line-soft pb-3">
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="shrink-0 text-sm font-bold tracking-wide text-ink">
          {title}
        </h1>

        {description && (
          <p className="min-w-0 text-xs text-muted">
            {description}
          </p>
        )}
      </div>

      {children && (
        <div className="flex min-w-0 shrink-0 items-center gap-1.5">
          {children}
        </div>
      )}
    </div>
  );
}
