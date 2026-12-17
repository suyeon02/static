
import React, { useState } from 'react';
import { Check, Save } from 'lucide-react';
import WidgetCard from '../common/WidgetCard';

export default function MemoWidget({
  memoText,
  setMemoText,
  onSaveMemo,
  isLoading,
}) {
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    const submitted = memoText;

    if (!submitted.trim() || isLoading || isSaving) return;

    setIsSaving(true);

    try {
      await onSaveMemo(submitted);

      setMemoText((current) =>
        current === submitted ? '' : current
      );

      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } catch {
      // 저장 오류는 기존 동기화 처리에서 표시합니다.
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <WidgetCard
      title="메모"
      rightSlot={
        savedNotice && (
          <span
            role="status"
            className="flex items-center gap-1 text-[10px] font-semibold text-green-700"
          >
            <Check size={12} />
            저장 완료
          </span>
        )
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <textarea
          value={memoText}
          onChange={(e) => setMemoText(e.target.value)}
          placeholder="메모를 입력하세요..."
          disabled={isLoading}
          aria-label="메모 입력"
          className="ui-input min-h-[120px] flex-1 resize-none rounded-lg border-0 bg-[#F4F4F4] px-3 py-3 text-xs leading-relaxed text-[#333333] placeholder:text-[#AAAAAA] focus:border-0 focus:bg-[#F8F8F8] focus:ring-1 focus:ring-[#999999]/40"
        />

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-black/[0.06] pt-2">
          <span className="text-[10px] tabular-nums text-[#999999]">
            {memoText.length}자
          </span>

          <button
            type="button"
            onClick={handleSave}
            disabled={isLoading || isSaving || !memoText.trim()}
            className="flex h-8 items-center gap-1.5 rounded-md bg-[#292929] px-3 text-xs font-medium text-white transition-colors hover:bg-[#444444] disabled:cursor-not-allowed disabled:bg-[#D5D5D5]"
          >
            {isSaving ? (
              '저장 중...'
            ) : (
              <>
                <Save size={13} />
                저장
              </>
            )}
          </button>
        </div>
      </div>
    </WidgetCard>
  );
}
