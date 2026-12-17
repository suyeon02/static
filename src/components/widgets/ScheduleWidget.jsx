
import React, { useState } from 'react';
import {
  CalendarDays,
  Clock3,
  X,
} from 'lucide-react';
import WidgetCard from '../common/WidgetCard';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];

function formatSelectedDate(dateString) {
  if (!dateString) return '';

  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return `${year}년 ${month}월 ${day}일 (${DAYS[date.getDay()]})`;
}

export default function ScheduleWidget({
  schedules = [],
  selectedDate,
  isLoading,
  isReady,
  onDeleteSchedule,
  className = '',
}) {
  const [deletingId, setDeletingId] = useState(null);

  const handleDeleteSchedule = async (id) => {
    if (!isReady || deletingId !== null) return;

    setDeletingId(id);

    try {
      await onDeleteSchedule(id);
    } finally {
      setDeletingId(null);
    }
  };

  const sortedSchedules = [...schedules].sort((a, b) =>
    a.time.localeCompare(b.time),
  );

  return (
    <WidgetCard
      title=""
      className={className}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {/* 날짜 헤더 */}
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-black/[0.06] pb-3">
          <div className="flex min-w-0 items-center gap-2">
            <CalendarDays size={14} className="shrink-0 text-[#777777]" />

            <h2 className="truncate text-sm font-bold text-[#292929]">
              {formatSelectedDate(selectedDate)}
            </h2>
          </div>

          <span className="shrink-0 text-[11px] font-medium text-[#888888]">
            {schedules.length}개 일정
          </span>
        </div>

        {/* 일정 목록 */}
        <div className="min-h-[180px] flex-1">
          {isLoading ? (
            <div className="flex min-h-[180px] items-center justify-center text-xs text-[#999999]">
              일정을 불러오는 중...
            </div>
          ) : sortedSchedules.length === 0 ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 text-center">
              <CalendarDays size={22} className="text-[#BBBBBB]" />

              <p className="text-xs font-medium text-[#777777]">
                등록된 일정이 없습니다.
              </p>

              <p className="text-[11px] text-[#AAAAAA]">
                일정 관리에서 새로운 일정을 추가해 주세요.
              </p>
            </div>
          ) : (
            <div>
              {sortedSchedules.map((event) => (
                <div
                  key={event.id}
                  className="group flex min-h-12 items-center justify-between gap-3 border-b border-black/[0.06] py-3 last:border-b-0"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex w-[72px] shrink-0 items-center gap-2 text-[#777777]">
                      <Clock3 size={13} />

                      <span className="text-xs font-semibold tabular-nums text-[#444444]">
                        {event.time}
                      </span>
                    </div>

                    <span className="min-w-0 break-words text-sm font-medium text-[#333333]">
                      {event.title}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteSchedule(event.id)}
                    disabled={!isReady || deletingId !== null}
                    aria-label={`${event.title} 일정 삭제`}
                    className="flex size-7 shrink-0 items-center justify-center rounded-md text-[#AAAAAA] hover:bg-[#F0F0F0] hover:text-[#333333] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </WidgetCard>
  );
}
