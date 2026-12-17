
import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import CardHeader from '../common/CardHeader';

export default function TrashPage({
  items,
  isLoading,
  onRestore,
  onDelete,
  onEmpty,
}) {
  return (
    <section className="ui-card w-full max-w-3xl">
      <CardHeader
        title={`ITEMS (${items.length})`}
        icon={Trash2}
        rightSlot={
          items.length > 0 && (
            <button
              type="button"
              onClick={onEmpty}
              className="ui-btn ui-btn-secondary h-8"
            >
              <Trash2 size={13} />
              EMPTY TRASH
            </button>
          )
        }
      />

      {isLoading ? (
        <div className="flex min-h-40 items-center justify-center">
          <p className="ui-empty">휴지통을 불러오는 중...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-secondary text-muted">
            <Trash2 size={20} strokeWidth={1.6} />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-main">
              휴지통이 비어 있습니다.
            </p>
            <p className="mt-1 text-xs text-muted">
              삭제한 항목이 여기에 표시됩니다.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-line-soft">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex min-w-0 items-center justify-between gap-3 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="ui-tag shrink-0">
                  {item.type}
                </span>

                <span className="truncate text-sm font-medium text-main">
                  {item.title}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onRestore(item)}
                  className="ui-icon-btn"
                  title="Restore"
                  aria-label={`Restore ${item.title}`}
                >
                  <RotateCcw size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="ui-icon-btn text-muted hover:bg-red-50 hover:text-red-600"
                  title="Delete permanently"
                  aria-label={`Delete ${item.title} permanently`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
