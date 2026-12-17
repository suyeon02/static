
import React from 'react';
import { FileText } from 'lucide-react';
import WidgetCard from '../common/WidgetCard';

export default function RecentWidget({ recentDocs, onSelectDoc }) {
  return (
    <WidgetCard title="RECENT">
      <div className="min-h-0 flex-1 space-y-0 overflow-y-auto">
        {recentDocs.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#999999]">
            최근 문서가 없습니다.
          </p>
        ) : (
          recentDocs.map((doc) => (
            <button
              key={doc.id}
              onClick={() => onSelectDoc && onSelectDoc(doc)}
              type="button"
              className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 border-b border-black/[0.06] px-1 py-2 text-left transition-colors last:border-b-0 hover:bg-[#F7F7F7]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText
                  size={14}
                  className="shrink-0 text-[#888888]"
                />
                <span className="truncate text-xs font-medium text-[#333333]">
                  {doc.title}
                </span>
              </div>

              <span className="shrink-0 text-[10px] tabular-nums text-[#999999]">
                {doc.updatedAt}
              </span>
            </button>
          ))
        )}
      </div>
    </WidgetCard>
  );
}
