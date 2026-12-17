
import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import WidgetCard from '../common/WidgetCard';

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export default function CalendarWidget({ selectedDate, onSelectDate }) {
  const [viewDate, setViewDate] = useState(new Date());

  const today = new Date();
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const formatDateStr = (day) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const isToday = (day) =>
    today.getFullYear() === year &&
    today.getMonth() === month &&
    today.getDate() === day;

  return (
    <WidgetCard
      title=""
      className="min-h-0"
    >
      <div className="flex w-full min-w-0 flex-col">
        {/* 월 이동 및 표시 */}
        <div className="mb-2 grid grid-cols-[1fr_auto_1fr] items-center">
          <button
            type="button"
            onClick={prevMonth}
            className="ui-icon-btn !size-7 justify-self-start !rounded-md !border-0 !bg-transparent hover:!bg-[#F1F1F1]"
            aria-label="이전 달"
          >
            <ChevronLeft size={16} />
          </button>

          <span className="text-sm font-bold tabular-nums text-[#333333]">
            {year}.{String(month + 1).padStart(2, '0')}
          </span>

          <button
            type="button"
            onClick={nextMonth}
            className="ui-icon-btn !size-7 justify-self-end !rounded-md !border-0 !bg-transparent hover:!bg-[#F1F1F1]"
            aria-label="다음 달"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* 요일 및 날짜 */}
        <div className="grid w-full grid-cols-7">
          {DAYS.map((day, index) => (
            <div
              key={day}
              className={`flex h-8 items-center justify-center text-[10px] font-semibold tracking-wide ${
                index === 0
                  ? 'text-[#C77D7D]'
                  : index === 6
                    ? 'text-[#7890B5]'
                    : 'text-[#999999]'
              }`}
            >
              {day}
            </div>
          ))}

          {Array.from({ length: firstDay }, (_, index) => (
            <div key={`empty-${index}`} className="aspect-square" />
          ))}

          {Array.from({ length: daysInMonth }, (_, index) => {
            const day = index + 1;
            const dateStr = formatDateStr(day);
            const selected = selectedDate === dateStr;
            const currentToday = isToday(day);
            const dayOfWeek = new Date(year, month, day).getDay();

            return (
              <div
                key={day}
                className="flex aspect-square items-center justify-center"
              >
                <button
                  type="button"
                  onClick={() => onSelectDate(dateStr)}
                  aria-pressed={selected}
                  aria-current={currentToday ? 'date' : undefined}
                  aria-label={`${year}년 ${month + 1}월 ${day}일`}
                  className={`flex size-7 items-center justify-center rounded-md text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#555555]/30 ${
                    selected
                      ? 'bg-[#292929] font-bold text-white'
                      : currentToday
                        ? 'border border-[#777777] bg-white font-bold text-[#292929] hover:bg-[#F4F4F4]'
                        : dayOfWeek === 0
                          ? 'font-medium text-[#C77D7D] hover:bg-[#F7F3F3]'
                          : dayOfWeek === 6
                            ? 'font-medium text-[#7890B5] hover:bg-[#F2F5F9]'
                            : 'font-medium text-[#444444] hover:bg-[#F3F3F3]'
                  }`}
                >
                  {day}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </WidgetCard>
  );
}
