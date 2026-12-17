
import React from 'react';

export default function WidgetCard({
  title,
  rightSlot,
  children,
  className = '',
}) {
  const hasHeader = Boolean(title || rightSlot);

  return (
    <section
      className={`
        ui-card
        flex min-w-0 min-h-[220px] flex-col
        ${className}
      `}
    >
      {hasHeader && (
        <div className="ui-card-header">
          <h2 className="ui-card-title">
            {title && (
              <>
                <span
                  className="size-1.5 shrink-0 rounded-full bg-[#68758A]"
                  aria-hidden="true"
                />
                <span className="truncate">{title}</span>
              </>
            )}
          </h2>

          {rightSlot && (
            <div className="flex min-w-0 shrink-0 items-center">
              {rightSlot}
            </div>
          )}
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
      </div>
    </section>
  );
}
