
import React, { useRef } from 'react';
import AiToolIcon from '../common/AiToolIcon';
import { AI_TOOLS } from '../../lib/aiTools';

const MAX_VISIBLE_TOOLS = 15;

function ToolItem({ tool, onClick }) {
  return (
    <a
      href={tool.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      draggable="false"
      title={`${tool.name} 새 창에서 열기`}
      className="group flex w-[100px] shrink-0 select-none flex-col items-center gap-2 rounded-xl px-2 py-2.5 transition hover:bg-subtle"
    >
      <AiToolIcon tool={tool} />

      <span className="w-full truncate text-center text-xs font-medium text-ink transition group-hover:text-primary">
        {tool.name}
      </span>
    </a>
  );
}

export default function AiToolsWidget() {
  const scrollRef = useRef(null);

  const dragRef = useRef({
    isDragging: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  // 마우스 드래그 시작
  const handleMouseDown = (event) => {
    if (event.button !== 0) return;

    const container = scrollRef.current;
    if (!container) return;

    dragRef.current = {
      isDragging: true,
      startX: event.clientX,
      scrollLeft: container.scrollLeft,
      moved: false,
    };
  };

  // 마우스 드래그 이동
  const handleMouseMove = (event) => {
    const container = scrollRef.current;
    const drag = dragRef.current;

    if (!container || !drag.isDragging) return;

    const distance = event.clientX - drag.startX;

    if (Math.abs(distance) > 5) {
      drag.moved = true;
    }

    if (drag.moved) {
      container.scrollLeft = drag.scrollLeft - distance;
    }
  };

  // 마우스 드래그 종료
  const handleMouseUp = () => {
    dragRef.current.isDragging = false;
  };

  // 영역을 벗어나면 드래그 종료
  const handleMouseLeave = () => {
    dragRef.current.isDragging = false;
  };

  // 클릭과 드래그 구분
  const handleToolClick = (event) => {
    if (dragRef.current.moved) {
      event.preventDefault();
      event.stopPropagation();
    }

    dragRef.current.moved = false;
  };

  return (
    <div className="w-full min-w-0 rounded-xl border border-line-soft bg-surface px-2 py-2">
      <div
        ref={scrollRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        className={`flex min-w-0 items-center overflow-x-auto select-none ${
          dragRef.current.isDragging
            ? 'cursor-grabbing'
            : 'cursor-grab'
        }`}
        style={{
          scrollbarWidth: 'none',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {AI_TOOLS.slice(0, MAX_VISIBLE_TOOLS).map((tool) => (
          <ToolItem
            key={tool.name}
            tool={tool}
            onClick={handleToolClick}
          />
        ))}
      </div>
    </div>
  );
}
