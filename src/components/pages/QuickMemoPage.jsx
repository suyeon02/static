
import React, { useState } from 'react';
import { Check, Plus, Pencil, Trash2, X, StickyNote } from 'lucide-react';

export default function QuickMemoPage({
  quickMemos,
  onCreateMemo,
  onUpdateMemo,
  onMoveToTrash,
  isLoading,
}) {
  const [input, setInput] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const handleAdd = async (e) => {
    e.preventDefault();

    if (!input.trim() || isLoading || isAdding) return;

    setIsAdding(true);

    try {
      await onCreateMemo(input.trim());
      setInput('');
    } catch {
      // The persistence hook displays the sync error.
    } finally {
      setIsAdding(false);
    }
  };

  const handleUpdate = async (id) => {
    if (!editContent.trim() || isLoading) return;

    try {
      await onUpdateMemo(id, editContent.trim());
      setEditingId(null);
      setEditContent('');
    } catch {
      // The persistence hook displays the sync error.
    }
  };

  const beginEdit = (memo) => {
    setEditingId(memo.id);
    setEditContent(memo.content);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditContent('');
  };

  const handleDelete = async (memo) => {
    try {
      await onMoveToTrash(memo);
    } catch {
      // The persistence hook displays the error.
    }
  };

  return (
    <div className="min-w-0 space-y-4">
      {/* 메모 추가 */}
      <section className="rounded-xl border border-black/[0.06] bg-white p-4">
        <div className="mb-4 flex items-center gap-2.5 border-b border-black/[0.06] pb-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F5F5]">
            <StickyNote size={16} className="text-[#555555]" />
          </div>

          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#292929]">
              새 메모 작성
            </h2>
            <p className="mt-0.5 text-[11px] text-[#888888]">
              떠오르는 생각과 아이디어를 빠르게 기록하세요.
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="flex min-w-0 flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="메모할 내용을 입력하세요."
            disabled={isLoading || isAdding}
            aria-label="새 메모 입력"
            className="ui-input h-10 min-w-0 flex-1 text-sm font-normal"
          />

          <button
            type="submit"
            disabled={isLoading || isAdding || !input.trim()}
            className="ui-btn ui-btn-primary h-10 shrink-0 justify-center gap-1.5 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus size={14} strokeWidth={2.5} />
            {isAdding ? '저장 중...' : '메모 추가'}
          </button>
        </form>
      </section>

      {/* 메모 목록 */}
      <section className="min-w-0 rounded-xl border border-black/[0.06] bg-white p-4">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-black/[0.06] pb-3">
          <div>
            <h2 className="text-sm font-bold text-[#292929]">
              메모 목록
            </h2>
            <p className="mt-0.5 text-[11px] text-[#888888]">
              저장한 메모를 확인하고 관리합니다.
            </p>
          </div>

          <span className="shrink-0 rounded-lg bg-[#F5F5F5] px-2.5 py-1.5 text-[11px] font-semibold tabular-nums text-[#666666]">
            {quickMemos.length}개
          </span>
        </div>

        {isLoading ? (
          <div className="flex min-h-[220px] items-center justify-center text-xs text-[#888888]">
            메모를 불러오는 중입니다.
          </div>
        ) : quickMemos.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
            <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-[#F5F5F5]">
              <StickyNote size={19} className="text-[#888888]" />
            </div>

            <p className="text-xs font-semibold text-[#444444]">
              저장된 메모가 없습니다.
            </p>

            <p className="mt-1 text-[11px] text-[#999999]">
              위에서 첫 번째 메모를 작성해 보세요.
            </p>
          </div>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {quickMemos.map((memo) => (
              <article
                key={memo.id}
                className="group flex min-w-0 min-h-[170px] flex-col rounded-xl border border-[#E5E5E5] bg-white p-4 transition-colors hover:border-black/[0.14]"
              >
                {editingId === memo.id ? (
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <textarea
                      autoFocus
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      disabled={isLoading}
                      aria-label="메모 수정"
                      placeholder="메모 내용을 입력하세요."
                      className="ui-input min-h-[110px] w-full flex-1 resize-y py-2.5 text-sm leading-relaxed"
                    />

                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        disabled={isLoading}
                        className="ui-btn ui-btn-secondary h-8 gap-1 px-2.5 text-[11px]"
                      >
                        <X size={12} />
                        취소
                      </button>

                      <button
                        type="button"
                        onClick={() => handleUpdate(memo.id)}
                        disabled={isLoading || !editContent.trim()}
                        className="ui-btn ui-btn-primary h-8 gap-1 px-2.5 text-[11px] disabled:opacity-40"
                      >
                        <Check size={12} />
                        저장
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* 메모 내용 */}
                    <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm leading-[1.8] text-[#333333]">
                      {memo.content}
                    </p>

                    {/* 작성일 및 관리 버튼 */}
                    <div className="mt-4 flex min-h-8 items-center justify-between gap-2 border-t border-black/[0.06] pt-2">
                      <span className="min-w-0 truncate text-[10px] tabular-nums text-[#999999]">
                        {memo.createdAt}
                      </span>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => beginEdit(memo)}
                          disabled={isLoading}
                          className="flex size-8 items-center justify-center rounded-md text-[#999999] transition-colors hover:bg-[#F0F0F0] hover:text-[#555555] disabled:opacity-40"
                          title="메모 수정"
                          aria-label="메모 수정"
                        >
                          <Pencil size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(memo)}
                          disabled={isLoading}
                          className="flex size-8 items-center justify-center rounded-md text-[#999999] transition-colors hover:bg-[#FAEEEE] hover:text-[#B54747] disabled:opacity-40"
                          title="휴지통으로 이동"
                          aria-label="메모를 휴지통으로 이동"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
