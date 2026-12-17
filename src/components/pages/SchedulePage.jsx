import React, { useMemo, useState, useRef, useEffect } from 'react';
import { getTodayDateKey } from '../../lib/dateKey';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Trash2,
  LoaderCircle,
  Check,
  X,
} from 'lucide-react';

const WEEKDAYS = [
  { label: 'SUN', color: 'text-red-500' },
  { label: 'MON', color: 'text-gray-500' },
  { label: 'TUE', color: 'text-gray-500' },
  { label: 'WED', color: 'text-gray-500' },
  { label: 'THU', color: 'text-gray-500' },
  { label: 'FRI', color: 'text-gray-500' },
  { label: 'SAT', color: 'text-blue-500' },
];

const pad2 = (num) => String(num).padStart(2, '0');

const toDateKey = (year, monthIndex, day) =>
  `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;

const formatKoreanDate = (dateKey) => {
  if (!dateKey) return '';

  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

  return `${year}년 ${month}월 ${day}일 (${weekdays[date.getDay()]})`;
};

const formatTime = (time) => {
  if (!time) return '오전 7:30';

  const [hour, minute] = time.split(':').map(Number);
  const period = hour >= 12 ? '오후' : '오전';
  const displayHour = hour % 12 || 12;

  return `${period} ${displayHour}:${pad2(minute)}`;
};

/* --------------------------------
   시간 선택 휠
-------------------------------- */

const WHEEL_ROW_HEIGHT = 40;
const WHEEL_VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = WHEEL_ROW_HEIGHT * WHEEL_VISIBLE_ROWS;
const WHEEL_PADDING = (WHEEL_HEIGHT - WHEEL_ROW_HEIGHT) / 2;

function WheelColumn({
  values,
  selectedIndex,
  onChange,
  label,
  isPeriod = false,
}) {
  const columnRef = useRef(null);
  const timerRef = useRef(null);
  const isProgrammaticRef = useRef(false);

  const dragRef = useRef({
    active: false,
    startY: 0,
    startScrollTop: 0,
    moved: false,
  });

  const selectedIndexRef = useRef(selectedIndex);

  useEffect(() => {
    selectedIndexRef.current = selectedIndex;
  }, [selectedIndex]);

  const getSafeIndex = (index) =>
    Math.max(0, Math.min(values.length - 1, index));

  const bend = () => {
    const column = columnRef.current;
    if (!column) return;

    const items = column.querySelectorAll('li');
    const middle = column.scrollTop + WHEEL_HEIGHT / 2;

    items.forEach((item, index) => {
      const itemCenter =
        WHEEL_PADDING +
        index * WHEEL_ROW_HEIGHT +
        WHEEL_ROW_HEIGHT / 2;

      const distance = (itemCenter - middle) / WHEEL_ROW_HEIGHT;
      const clamped = Math.max(-2.2, Math.min(2.2, distance));
      const angle = clamped * 14;

      item.style.transform = `rotateX(${-angle}deg) scale(${1 - Math.abs(clamped) * 0.04})`;
      item.style.opacity = Math.max(0.28, 1 - Math.abs(clamped) * 0.25).toFixed(2);
    });
  };

  const scrollToIndex = (index, behavior = 'smooth') => {
    const column = columnRef.current;
    if (!column) return;

    const safeIndex = getSafeIndex(index);
    const targetTop = safeIndex * WHEEL_ROW_HEIGHT;

    if (behavior === 'auto') {
      isProgrammaticRef.current = true;
      column.style.scrollBehavior = 'auto';
      column.scrollTop = targetTop;
      bend();
      requestAnimationFrame(() => {
        if (columnRef.current) {
          columnRef.current.style.scrollBehavior = '';
        }
        isProgrammaticRef.current = false;
      });
      return;
    }

    column.scrollTo({
      top: targetTop,
      behavior,
    });
  };

  const updateSelectedIndex = (index) => {
    const safeIndex = getSafeIndex(index);

    if (selectedIndexRef.current !== safeIndex) {
      selectedIndexRef.current = safeIndex;
      onChange(safeIndex);
    }
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      scrollToIndex(selectedIndexRef.current, 'auto');
    });

    return () => {
      cancelAnimationFrame(frame);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScroll = () => {
    const column = columnRef.current;
    if (!column) return;

    bend();

    if (isProgrammaticRef.current) return;

    const index = getSafeIndex(
      Math.round(column.scrollTop / WHEEL_ROW_HEIGHT),
    );
    updateSelectedIndex(index);

    if (dragRef.current.active) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      const currentColumn = columnRef.current;
      if (!currentColumn) return;

      const finalIndex = getSafeIndex(
        Math.round(currentColumn.scrollTop / WHEEL_ROW_HEIGHT),
      );

      updateSelectedIndex(finalIndex);
      scrollToIndex(finalIndex, 'smooth');
    }, 110);
  };

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    const column = columnRef.current;
    if (!column) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    dragRef.current = {
      active: true,
      startY: event.clientY,
      startScrollTop: column.scrollTop,
      moved: false,
    };

    column.setPointerCapture(event.pointerId);
    column.classList.add('is-dragging');
  };

  const handlePointerMove = (event) => {
    const column = columnRef.current;
    if (!column || !dragRef.current.active) return;

    const distance = event.clientY - dragRef.current.startY;

    if (Math.abs(distance) > 2) {
      dragRef.current.moved = true;
    }

    if (!dragRef.current.moved) return;

    column.scrollTop = dragRef.current.startScrollTop - distance;
  };

  const handlePointerUp = () => {
    const column = columnRef.current;
    if (!column || !dragRef.current.active) return;

    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    column.classList.remove('is-dragging');

    if (!wasMoved) return;

    const finalIndex = getSafeIndex(
      Math.round(column.scrollTop / WHEEL_ROW_HEIGHT),
    );

    updateSelectedIndex(finalIndex);
    scrollToIndex(finalIndex, 'smooth');
  };

  const handlePointerCancel = () => {
    const column = columnRef.current;
    dragRef.current.active = false;
    dragRef.current.moved = false;

    if (column) {
      column.classList.remove('is-dragging');
    }
  };

  const handleKeyDown = (event) => {
    let direction = 0;

    if (event.key === 'ArrowDown') direction = 1;
    if (event.key === 'ArrowUp') direction = -1;

    if (!direction) return;

    event.preventDefault();

    const column = columnRef.current;
    if (!column) return;

    const currentIndex = getSafeIndex(
      Math.round(column.scrollTop / WHEEL_ROW_HEIGHT),
    );
    const nextIndex = getSafeIndex(currentIndex + direction);

    updateSelectedIndex(nextIndex);
    scrollToIndex(nextIndex, 'smooth');
  };

  return (
    <div
      ref={columnRef}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      onScroll={handleScroll}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      className={`schedule-wheel-column ${
        isPeriod ? 'schedule-wheel-period' : ''
      }`}
    >
      <ul>
        {values.map((value, index) => (
          <li
            key={`${label}-${value}`}
            role="option"
            aria-selected={selectedIndex === index}
            onClick={() => {
              updateSelectedIndex(index);
              scrollToIndex(index, 'smooth');
            }}
            className={
              selectedIndex === index ? 'schedule-wheel-selected' : ''
            }
          >
            {value}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TimeWheel({ value, onClose, onConfirm }) {
  const getInitialValues = () => {
    const [hour24, minute] = (value || '07:30')
      .split(':')
      .map(Number);

    const safeHour = Number.isFinite(hour24) ? hour24 : 7;
    const safeMinute = Number.isFinite(minute) ? minute : 30;

    return {
      period: safeHour >= 12 ? 1 : 0,
      hour: (safeHour % 12 || 12) - 1,
      minute: Math.max(0, Math.min(59, safeMinute)),
    };
  };

  const initial = getInitialValues();

  const [periodIndex, setPeriodIndex] = useState(initial.period);
  const [hourIndex, setHourIndex] = useState(initial.hour);
  const [minuteIndex, setMinuteIndex] = useState(initial.minute);

  const periods = ['오전', '오후'];
  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const minutes = Array.from({ length: 60 }, (_, i) => pad2(i));

  const displayHour = hours[hourIndex];
  const displayMinute = minutes[minuteIndex];

  const handleConfirm = () => {
    const hour24 =
      (displayHour % 12) + (periodIndex === 1 ? 12 : 0);

    onConfirm(`${pad2(hour24)}:${displayMinute}`);
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/25 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="시간 선택"
        className="schedule-time-wheel w-full max-w-[340px] overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-[0_16px_60px_rgba(0,0,0,0.16)]"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-gray-400">
              SELECT TIME
            </p>

            <h3 className="mt-1 text-xl font-extrabold tracking-[-0.04em] text-gray-900 tabular-nums">
              {periods[periodIndex]} {displayHour}:{displayMinute}
            </h3>

            <p className="mt-1 text-xs text-gray-500">
              일정을 진행할 시간을 선택하세요.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="시간 선택 닫기"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-[#F4F5F7] hover:text-gray-900"
          >
            <X size={17} />
          </button>
        </div>

        <div className="mx-4 mt-4 grid grid-cols-3 text-center">
          <span className="text-[11px] font-semibold tracking-wide text-gray-400">
            구분
          </span>
          <span className="text-[11px] font-semibold tracking-wide text-gray-400">
            시
          </span>
          <span className="text-[11px] font-semibold tracking-wide text-gray-400">
            분
          </span>
        </div>

        <div className="schedule-wheel-picker mx-4 mb-5 mt-2">
          <span className="schedule-wheel-band" aria-hidden="true" />
          <span className="schedule-wheel-fade schedule-wheel-fade-top" aria-hidden="true" />
          <span className="schedule-wheel-fade schedule-wheel-fade-bottom" aria-hidden="true" />

          <WheelColumn
            values={periods}
            selectedIndex={periodIndex}
            onChange={setPeriodIndex}
            label="구분"
            isPeriod
          />

          <WheelColumn
            values={hours}
            selectedIndex={hourIndex}
            onChange={setHourIndex}
            label="시"
          />

          <WheelColumn
            values={minutes}
            selectedIndex={minuteIndex}
            onChange={setMinuteIndex}
            label="분"
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-5 py-4">
          <p className="text-[11px] text-gray-400">
            1분 단위로 선택할 수 있어요.
          </p>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-xl border border-gray-200 bg-white px-3 text-xs font-medium text-gray-600 transition-colors hover:bg-[#F9FAFB]"
            >
              취소
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#1E242B] px-4 text-xs font-semibold text-white transition-colors hover:bg-gray-800"
            >
              <Check size={13} />
              적용
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------
   일정 페이지
-------------------------------- */

export default function SchedulePage({
  selectedDate,
  onSelectDate,
  monthDate,
  onChangeMonth,
  events = [],
  isLoading = false,
  isReady = true,
  onCreateSchedule,
  onDeleteSchedule,
}) {
  const today = getTodayDateKey();

  const [time, setTime] = useState('07:30');
  const [isTimePickerOpen, setIsTimePickerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const currentMonth = monthDate || today;
  const [viewYear, viewMonth] = currentMonth.split('-').map(Number);
  const monthIndex = viewMonth - 1;

  const canSubmit = Boolean(
    title.trim() &&
    selectedDate &&
    !isSubmitting &&
    !isLoading
  );

  const dateHasSchedule = useMemo(() => {
    return new Set(
      events
        .filter((event) => event.date)
        .map((event) => event.date),
    );
  }, [events]);

  const daySchedules = useMemo(() => {
    return events
      .filter((event) => event.date === selectedDate)
      .sort((a, b) =>
        (a.time || '').localeCompare(b.time || ''),
      );
  }, [events, selectedDate]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, monthIndex, 1).getDay();

    const daysInMonth = new Date(
      viewYear,
      monthIndex + 1,
      0,
    ).getDate();

    const cells = [];

    for (let i = 0; i < firstDay; i += 1) {
      cells.push({
        key: `empty-${i}`,
        day: null,
      });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = toDateKey(viewYear, monthIndex, day);

      const dayOfWeek = new Date(
        viewYear,
        monthIndex,
        day,
      ).getDay();

      cells.push({
        key: dateKey,
        day,
        dateKey,
        dayOfWeek,
      });
    }

    return cells;
  }, [viewYear, monthIndex]);

  const handleChangeMonth = (amount) => {
    const nextDate = new Date(
      viewYear,
      monthIndex + amount,
      1,
    );

    const nextMonth = toDateKey(
      nextDate.getFullYear(),
      nextDate.getMonth(),
      1,
    );

    onChangeMonth?.(nextMonth);
  };

  const handleSelectDate = (dateKey) => {
    onSelectDate?.(dateKey);
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const trimmedTitle = title.trim();

    if (!trimmedTitle || isSubmitting || !selectedDate) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      await onCreateSchedule?.(
        time,
        trimmedTitle,
        selectedDate,
      );

      setTitle('');
    } catch (error) {
      setSubmitError(
        error?.message || '일정을 저장하지 못했습니다.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await onDeleteSchedule?.(id);
    } catch {
      // 기존 데이터 훅의 오류 처리를 유지합니다.
    }
  };

  return (
    <div className="min-w-0">
      <style>{`
        .schedule-time-wheel {
          animation: schedule-popup-in 0.18s ease-out;
        }

        @keyframes schedule-popup-in {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .schedule-wheel-picker {
          position: relative;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          align-items: center;
          height: ${WHEEL_HEIGHT}px;
          overflow: hidden;
          border-radius: 14px;
          background: #F9FAFB;
        }

        .schedule-wheel-band {
          position: absolute;
          left: 8px;
          right: 8px;
          top: ${WHEEL_PADDING}px;
          height: ${WHEEL_ROW_HEIGHT}px;
          border-radius: 10px;
          background: #E5E7EB;
          pointer-events: none;
        }

        .schedule-wheel-fade {
          position: absolute;
          left: 0;
          right: 0;
          height: 36px;
          z-index: 2;
          pointer-events: none;
        }

        .schedule-wheel-fade-top {
          top: 0;
          background: linear-gradient(to bottom, #F9FAFB, rgba(249, 250, 251, 0));
        }

        .schedule-wheel-fade-bottom {
          bottom: 0;
          background: linear-gradient(to top, #F9FAFB, rgba(249, 250, 251, 0));
        }

        .schedule-wheel-column {
          position: relative;
          z-index: 1;
          box-sizing: border-box;
          width: 100%;
          height: ${WHEEL_HEIGHT}px;
          overflow-x: hidden;
          overflow-y: auto;
          scroll-snap-type: y mandatory;
          scrollbar-width: none;
          perspective: 420px;
          outline: none;
          overscroll-behavior: contain;
          touch-action: none;
          cursor: grab;
          user-select: none;
          -webkit-user-select: none;
        }

        .schedule-wheel-column::-webkit-scrollbar {
          display: none;
        }

        .schedule-wheel-column.is-dragging {
          cursor: grabbing;
          scroll-snap-type: none;
        }

        .schedule-wheel-column:focus-visible {
          box-shadow: inset 0 0 0 1px #9CA3AF;
        }

        .schedule-wheel-column ul {
          box-sizing: border-box;
          width: 100%;
          margin: 0;
          padding: ${WHEEL_PADDING}px 0;
          list-style: none;
        }

        .schedule-wheel-column li {
          box-sizing: border-box;
          width: 100%;
          height: ${WHEEL_ROW_HEIGHT}px;
          display: flex;
          align-items: center;
          justify-content: center;
          scroll-snap-align: center;
          font-size: 20px;
          font-weight: 700;
          line-height: 1;
          color: #6B7280;
          font-variant-numeric: tabular-nums;
          transform-style: preserve-3d;
          backface-visibility: hidden;
          user-select: none;
          -webkit-user-select: none;
          white-space: nowrap;
          cursor: pointer;
          transition: color 0.15s ease;
        }

        .schedule-wheel-column li.schedule-wheel-selected {
          color: #111827;
          font-weight: 800;
        }

        .schedule-wheel-period li {
          font-size: 16px;
          font-weight: 700;
        }

        @media (max-width: 380px) {
          .schedule-wheel-column li {
            font-size: 18px;
          }

          .schedule-wheel-period li {
            font-size: 15px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .schedule-wheel-column {
            scroll-behavior: auto;
          }

          .schedule-time-wheel {
            animation: none;
          }
        }
      `}</style>

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.8fr)]">

        {/* 월간 캘린더 */}
        <section className="min-w-0 rounded-2xl border border-gray-200/80 bg-white p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-gray-100 pb-3.5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wider text-gray-400">
                MONTHLY CALENDAR
              </p>

              <h2 className="mt-1 text-sm font-bold text-gray-900">
                {viewYear}년 {viewMonth}월
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => handleChangeMonth(-1)}
                aria-label="이전 달"
                className="inline-flex size-8 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-[#F4F5F7] hover:text-gray-900"
              >
                <ChevronLeft size={17} />
              </button>

              <button
                type="button"
                onClick={() => handleChangeMonth(1)}
                aria-label="다음 달"
                className="inline-flex size-8 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-[#F4F5F7] hover:text-gray-900"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-gray-100 pb-3 text-center">
            {WEEKDAYS.map((weekday) => (
              <span
                key={weekday.label}
                className={`text-[11px] font-semibold tracking-wide ${weekday.color}`}
              >
                {weekday.label}
              </span>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-7 gap-y-1">
            {calendarCells.map((cell) => {
              if (!cell.day) {
                return (
                  <div
                    key={cell.key}
                    className="flex h-10 items-center justify-center"
                  />
                );
              }

              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === today;
              const hasSchedule = dateHasSchedule.has(cell.dateKey);

              let dayColor = 'text-gray-700';

              if (cell.dayOfWeek === 0) {
                dayColor = 'text-red-500';
              } else if (cell.dayOfWeek === 6) {
                dayColor = 'text-blue-500';
              }

              return (
                <div
                  key={cell.key}
                  className="flex h-10 items-center justify-center"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectDate(cell.dateKey)}
                    aria-pressed={isSelected}
                    aria-label={`${cell.day}일${hasSchedule ? ', 일정 있음' : ''}`}
                    className={`
                      relative flex size-8 flex-col items-center justify-center
                      rounded-xl text-xs font-semibold tabular-nums
                      transition-colors
                      ${
                        isSelected
                          ? 'bg-[#1E242B] text-white'
                          : `${dayColor} hover:bg-[#F4F5F7]`
                      }
                    `}
                  >
                    <span>{cell.day}</span>

                    {hasSchedule && (
                      <span
                        className={`absolute bottom-1 size-1 rounded-full ${
                          isSelected ? 'bg-white/80' : 'bg-gray-400'
                        }`}
                      />
                    )}

                    {isToday && !isSelected && (
                      <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-[#647FA8]" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-gray-100 pt-3.5 text-[11px] text-gray-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#1E242B]" />
              선택한 날짜
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-gray-400" />
              일정 등록일
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-[#647FA8]" />
              오늘
            </span>
          </div>
        </section>

        {/* 일간 일정 */}
        <section className="min-w-0 rounded-2xl border border-gray-200/80 bg-white p-4 sm:p-5">
          <div className="mb-3 flex min-w-0 items-center justify-between gap-3 border-b border-gray-100 pb-3.5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wider text-gray-400">
                DAILY SCHEDULE
              </p>

              <h2 className="mt-1 truncate text-sm font-bold text-gray-900">
                {formatKoreanDate(selectedDate)}
              </h2>
            </div>

            <span className="shrink-0 rounded-lg bg-[#F4F5F7] px-2.5 py-1 text-xs font-semibold tabular-nums text-gray-700">
              {daySchedules.length}개 일정
            </span>
          </div>

          <div className="flex min-h-[260px] flex-col">
            {isLoading && (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-gray-500">
                <LoaderCircle size={20} className="animate-spin" />
                <p className="text-xs">일정을 불러오는 중입니다.</p>
              </div>
            )}

            {!isLoading && !isReady && (
              <div className="flex flex-1 items-center justify-center py-12 text-xs text-gray-500">
                일정을 불러올 수 없습니다.
              </div>
            )}

            {!isLoading && isReady && daySchedules.length === 0 && (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-[#F4F5F7]">
                  <CalendarDays size={19} className="text-gray-400" />
                </div>

                <p className="text-xs font-bold text-gray-800">
                  등록된 일정이 없습니다.
                </p>

                <p className="mt-1 text-xs text-gray-400">
                  아래에서 새로운 일정을 추가해 보세요.
                </p>
              </div>
            )}

            {!isLoading && isReady && daySchedules.length > 0 && (
              <ul className="my-3 flex-1 space-y-2 overflow-y-auto">
                {daySchedules.map((item) => (
                  <li
                    key={item.id}
                    className="group flex min-w-0 items-center gap-3 rounded-xl border border-gray-200/80 bg-[#F9FAFB] px-3.5 py-3 transition-colors hover:border-gray-300 hover:bg-white"
                  >
                    <span className="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold tabular-nums text-gray-700 ring-1 ring-gray-200/80">
                      {item.time || '시간 미정'}
                    </span>

                    <span className="min-w-0 flex-1 break-words text-xs font-semibold leading-relaxed text-gray-900">
                      {item.title}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`${item.title} 일정 삭제`}
                      title="일정 삭제"
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 새 일정 추가 */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-gray-100 pt-3.5"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-gray-900">
                새 일정 추가
              </p>

              <span className="text-[11px] font-medium text-gray-400">
                {selectedDate}
              </span>
            </div>

            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => setIsTimePickerOpen(true)}
                aria-label={`시간 선택, 현재 ${formatTime(time)}`}
                title="눌러서 시간 변경"
                aria-haspopup="dialog"
                className="inline-flex h-10 shrink-0 items-center justify-between gap-2 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3 text-xs font-bold tabular-nums text-gray-900 transition-colors hover:border-gray-300 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E242B]/20 sm:w-auto"
              >
                <span>{formatTime(time)}</span>
                <Clock size={13} className="text-gray-400" />
              </button>

              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="일정 내용을 입력하세요."
                aria-label="일정 내용"
                maxLength={200}
                className="h-10 min-w-0 flex-1 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3.5 text-xs font-medium text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:border-gray-400 focus:bg-white"
              />

              <button
                type="submit"
                disabled={!canSubmit}
                className={`inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors sm:w-10 sm:px-0 ${
                  canSubmit
                    ? 'bg-[#1E242B] text-white hover:bg-gray-800'
                    : 'cursor-not-allowed bg-[#F4F5F7] text-gray-400'
                }`}
                aria-label="일정 추가"
              >
                {isSubmitting ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <>
                    <Plus size={15} />
                    <span className="sm:hidden">일정 추가</span>
                  </>
                )}
              </button>
            </div>

            {submitError && (
              <p className="mt-2 text-xs font-medium text-red-600">
                {submitError}
              </p>
            )}
          </form>
        </section>
      </div>

      {/* 시간 선택 팝업 */}
      {isTimePickerOpen && (
        <TimeWheel
          value={time}
          onClose={() => setIsTimePickerOpen(false)}
          onConfirm={(nextTime) => {
            setTime(nextTime);
            setIsTimePickerOpen(false);
          }}
        />
      )}
    </div>
  );
}