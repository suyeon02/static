
import React, { useMemo, useState } from 'react';
import { Search, ExternalLink, X } from 'lucide-react';
import AiToolIcon from '../common/AiToolIcon';
import { AI_TOOL_CATEGORIES, AI_TOOLS } from '../../lib/aiTools';

function ToolCard({ tool }) {
  return (
    <a
      href={tool.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex min-h-[150px] flex-col rounded-2xl border border-line-soft bg-surface p-4 transition duration-200 hover:-translate-y-1 hover:border-primary/30 hover:bg-subtle"
    >
      <div className="flex items-start justify-between gap-3">
        <AiToolIcon tool={tool} />
        <ExternalLink
          size={15}
          className="mt-1 shrink-0 text-muted transition group-hover:text-primary"
        />
      </div>

      <div className="mt-4 min-w-0">
        <h3 className="truncate text-sm font-bold text-ink">
          {tool.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
          {tool.description}
        </p>
      </div>
    </a>
  );
}

export default function AiToolsPage() {
  const [selectedCategory, setSelectedCategory] = useState('전체');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTools = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return AI_TOOLS.filter((tool) => {
      const matchesCategory =
        selectedCategory === '전체' ||
        tool.category === selectedCategory;

      const matchesSearch =
        !query ||
        tool.name.toLowerCase().includes(query) ||
        tool.description.toLowerCase().includes(query) ||
        tool.category.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const groupedTools = useMemo(() => {
    if (selectedCategory !== '전체') {
      return [{ category: selectedCategory, tools: filteredTools }];
    }

    return AI_TOOL_CATEGORIES.slice(1)
      .map((category) => ({
        category,
        tools: filteredTools.filter((tool) => tool.category === category),
      }))
      .filter((group) => group.tools.length > 0);
  }, [filteredTools, selectedCategory]);

  return (
    <div className="min-w-0 space-y-7 pb-8">
      {/* 페이지 소개 */}
      <section className="rounded-2xl border border-line-soft bg-surface p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold tracking-[0.14em] text-muted">
            MY AI LIBRARY
          </span>
          <span className="rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-muted">
            {AI_TOOLS.length} TOOLS
          </span>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-muted">
          작업 목적에 맞는 AI 서비스를 찾고 바로 실행할 수 있습니다.
        </p>
      </section>

      {/* 검색 */}
      <section className="space-y-4">
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="도구 이름이나 기능을 검색하세요."
            className="h-12 w-full rounded-xl border border-line-soft bg-surface pl-11 pr-11 text-sm text-ink outline-none transition placeholder:text-muted focus:border-primary"
          />

          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="검색어 지우기"
              className="absolute right-3 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-subtle"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* 카테고리 */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {AI_TOOL_CATEGORIES.map((category) => {
            const isActive = selectedCategory === category;

            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-ink text-white'
                    : 'border border-line-soft bg-surface text-muted hover:bg-subtle hover:text-ink'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </section>

      {/* 도구 목록 */}
      <section className="space-y-8">
        {groupedTools.length > 0 ? (
          groupedTools.map((group) => (
            <div key={group.category}>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">
                  {group.category}
                </h3>
                <span className="text-xs tabular-nums text-muted">
                  {group.tools.length}개
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {group.tools.map((tool) => (
                  <ToolCard key={tool.name} tool={tool} />
                ))}
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-line-soft bg-surface px-4 py-16 text-center">
            <Search size={28} className="mx-auto text-muted" />
            <p className="mt-3 text-sm font-semibold text-ink">
              검색 결과가 없습니다.
            </p>
            <p className="mt-1 text-xs text-muted">
              다른 검색어나 카테고리를 선택해 보세요.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('전체');
              }}
              className="mt-4 text-xs font-semibold text-primary hover:underline"
            >
              검색 초기화
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
