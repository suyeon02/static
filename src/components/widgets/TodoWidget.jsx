
import React, { useEffect, useState } from 'react';
import { X, Check, CalendarDays, Plus } from 'lucide-react';
import WidgetCard from '../common/WidgetCard';
import { getDueDateInfo } from '../../lib/dueDate';

function useToday() {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const nextMidnight = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + 1
    );

    const timer = setTimeout(
      () => setToday(new Date()),
      nextMidnight - Date.now() + 1000
    );

    return () => clearTimeout(timer);
  }, [today]);

  return today;
}

export default function TodoWidget({
  todos,
  isLoading,
  isReady,
  onCreateTodo,
  onToggleTodo,
  onDeleteTodo,
}) {
  const today = useToday();
  const [input, setInput] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const completedCount = todos.filter((todo) => todo.done).length;

  const progress =
    todos.length === 0 ? 0 : (completedCount / todos.length) * 100;

  const addTodo = async (e) => {
    e.preventDefault();

    const text = input.trim();

    if (!text || !isReady || isAdding) return;

    setIsAdding(true);

    try {
      const created = await onCreateTodo(text, '');

      if (created) {
        setInput('');
      }
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <WidgetCard
      title="체크리스트"
      rightSlot={
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="text-[11px] tabular-nums text-[#777777]">
            <strong className="font-semibold text-[#292929]">
              {completedCount}
            </strong>
            {' / '}
            {todos.length} 완료
          </span>

          <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[#EEEEEE]">
            <div
              className="h-full rounded-full bg-[#292929] transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="min-h-[120px] flex-1 space-y-1 overflow-y-auto pr-1">
          {isLoading ? (
            <div className="flex min-h-[120px] items-center justify-center text-xs text-[#999999]">
              체크리스트를 불러오는 중...
            </div>
          ) : todos.length === 0 ? (
            <div className="flex min-h-[120px] items-center justify-center text-xs text-[#999999]">
              등록된 항목이 없습니다.
            </div>
          ) : (
            todos.map((todo) => {
              const due = getDueDateInfo(todo.dueDate, today);

              return (
                <div
                  key={todo.id}
                  className={`group flex min-h-10 items-center gap-2 rounded-md px-2 py-2 transition-colors ${
                    todo.done
                      ? 'bg-[#F7F7F7]'
                      : 'hover:bg-[#FAFAFA]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void onToggleTodo(todo)}
                    disabled={!isReady}
                    role="checkbox"
                    aria-checked={todo.done}
                    aria-label={todo.text}
                    className={`flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                      todo.done
                        ? 'border-[#292929] bg-[#292929] text-white'
                        : 'border-[#CCCCCC] bg-white hover:border-[#555555]'
                    }`}
                  >
                    {todo.done && <Check size={11} strokeWidth={3} />}
                  </button>

                  <button
                    type="button"
                    onClick={() => void onToggleTodo(todo)}
                    disabled={!isReady}
                    tabIndex={-1}
                    className={`min-w-0 flex-1 truncate text-left text-xs leading-5 ${
                      todo.done
                        ? 'text-[#AAAAAA] line-through'
                        : 'font-medium text-[#333333]'
                    }`}
                  >
                    {todo.text}
                  </button>

                  {due && (
                    <span
                      className={`flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] tabular-nums ${
                        due.urgent && !todo.done
                          ? 'font-semibold text-red-600'
                          : 'text-[#999999]'
                      }`}
                    >
                      <CalendarDays size={11} />
                      {due.label}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void onDeleteTodo(todo.id)}
                    disabled={!isReady}
                    aria-label={`${todo.text} 삭제`}
                    className="flex size-6 shrink-0 items-center justify-center rounded-md text-[#AAAAAA] transition-colors hover:bg-[#EEEEEE] hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <X size={13} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <form
          onSubmit={addTodo}
          className="flex shrink-0 items-center gap-2 border-t border-black/[0.06] pt-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!isReady || isAdding}
            placeholder="새로운 항목 입력"
            className="h-9 min-w-0 flex-1 rounded-md border border-black/[0.08] bg-white px-3 text-xs text-[#333333] outline-none transition-colors placeholder:text-[#AAAAAA] focus:border-[#777777] disabled:cursor-not-allowed disabled:bg-[#F8F8F8]"
          />

          <button
            type="submit"
            disabled={!input.trim() || !isReady || isAdding}
            aria-label="항목 추가"
            className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#292929] text-white transition-colors hover:bg-[#444444] disabled:cursor-not-allowed disabled:bg-[#CCCCCC]"
          >
            <Plus size={17} strokeWidth={2} />
          </button>
        </form>
      </div>
    </WidgetCard>
  );
}
