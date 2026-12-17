
import { useRef, useState } from 'react';
import {
  Archive,
  Download,
  FileUp,
  LoaderCircle,
  CloudUpload,
  X,
  CheckCircle2,
  ShieldCheck,
  FileArchive,
  Check,
} from 'lucide-react';
import PageHeader from '../common/PageHeader';
import { createBackupZip, restoreBackupZip } from '../../lib/backup';
import { getLocalizedErrorMessage } from '../../lib/userFacingError';

const STATUS_LABELS = {
  working: '진행 중',
  done: '완료',
  error: '오류',
};

const CATEGORY_LABELS = {
  archive: '백업 파일 확인',
  note_folders: '노트 폴더',
  notes: '노트',
  tasks: '할 일',
  events: '일정',
  projects: '프로젝트',
  bookmarks: '북마크',
  trash_items: '휴지통',
  static_memo: '메모',
  static_quick_memos: '퀵메모',
  files: '업로드한 파일',
};

const BACKUP_ITEMS = [
  '노트 및 폴더',
  '할 일 및 일정',
  '프로젝트 및 북마크',
  '메모 및 업로드한 파일',
];

function getErrorMessage(error) {
  return getLocalizedErrorMessage(error, '다시 시도해 주세요.');
}

function formatFileSize(size) {
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BackupPage({
  userId,
  memoText,
  quickMemos,
  mergeBackupMemos,
  onRestoreComplete,
}) {
  const [backupFile, setBackupFile] = useState(null);
  const [busyAction, setBusyAction] = useState('');
  const [progress, setProgress] = useState({});
  const [operationError, setOperationError] = useState('');
  const [completedAction, setCompletedAction] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const isBusy = Boolean(busyAction);

  const updateProgress = (category, next) => {
    setProgress((current) => ({
      ...current,
      [category]: next,
    }));
  };

  const resetStatus = () => {
    setProgress({});
    setOperationError('');
    setCompletedAction('');
  };

  const handleCreateBackup = async () => {
    setBusyAction('export');
    resetStatus();

    try {
      const blob = await createBackupZip({
        userId,
        memoText,
        quickMemos,
        onProgress: updateProgress,
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `static-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      link.style.display = 'none';

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setCompletedAction('백업 파일을 다운로드했습니다.');
    } catch (error) {
      setOperationError(
        `백업을 완료하지 못했습니다. ${getErrorMessage(error)}`,
      );
    } finally {
      setBusyAction('');
    }
  };

  const handleRestore = async () => {
    if (!backupFile || isBusy) return;

    const confirmed = window.confirm(
      '선택한 백업 파일을 현재 계정에 병합하시겠습니까?\n\n기존 데이터와 파일은 유지되며, 중복 항목은 건너뜁니다.',
    );

    if (!confirmed) return;

    setBusyAction('restore');
    resetStatus();

    try {
      const results = await restoreBackupZip({
        file: backupFile,
        userId,
        mergeBackupMemos,
        onProgress: updateProgress,
      });

      const errorCount = Object.values(results).reduce(
        (total, result) => total + (result.errors?.length || 0),
        0,
      );

      setCompletedAction(
        errorCount
          ? '복원이 완료되었습니다. 일부 항목에 오류가 있습니다.'
          : '복원이 완료되었습니다. 기존 데이터는 유지했습니다.',
      );

      onRestoreComplete();
    } catch (error) {
      setOperationError(
        `복원을 완료하지 못했습니다. ${getErrorMessage(error)}`,
      );
    } finally {
      setBusyAction('');
    }
  };

  const handleFileSelect = (file) => {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.zip')) {
      window.alert('ZIP 파일만 업로드할 수 있습니다.');

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      return;
    }

    setBackupFile(file);
    resetStatus();
  };

  const handleFileDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);

    if (!isBusy) {
      handleFileSelect(event.dataTransfer.files?.[0]);
    }
  };

  const removeBackupFile = (event) => {
    event.stopPropagation();
    setBackupFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const openFilePicker = () => {
    if (!isBusy && !backupFile) {
      fileInputRef.current?.click();
    }
  };

  const handleDropzoneKeyDown = (event) => {
    if (
      !backupFile &&
      !isBusy &&
      (event.key === 'Enter' || event.key === ' ')
    ) {
      event.preventDefault();
      openFilePicker();
    }
  };

  return (
    <div className="min-w-0 space-y-5">
    

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
        {/* 데이터 백업 */}
        <section className="flex min-w-0 flex-col rounded-xl border border-black/[0.06] bg-white p-5">
          <div className="mb-5 flex items-center gap-2.5 border-b border-black/[0.06] pb-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F5F5]">
              <Archive size={17} className="text-[#555555]" />
            </div>

            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#292929]">
                데이터 백업
              </h2>
              <p className="mt-0.5 text-xs text-[#888888]">
                저장된 데이터를 안전하게 보관합니다.
              </p>
            </div>
          </div>

          <div className="flex flex-1 flex-col">
            <p className="text-sm leading-relaxed text-[#666666]">
              STATIC에 저장된 데이터를 하나의 ZIP 파일로 다운로드합니다.
            </p>

            <div className="mt-5">
              <p className="mb-3 text-xs font-semibold text-[#555555]">
                백업 포함 항목
              </p>

              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {BACKUP_ITEMS.map((item) => (
                  <li
                    key={item}
                    className="flex min-w-0 items-center gap-2 text-sm text-[#555555]"
                  >
                    <Check
                      size={14}
                      className="shrink-0 text-[#777777]"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-auto border-t border-black/[0.06] pt-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs text-[#888888]">
                  전체 데이터 · ZIP 파일
                </span>
                <span className="text-xs text-[#888888]">
                  날짜별 파일명 자동 생성
                </span>
              </div>

              <button
                type="button"
                onClick={handleCreateBackup}
                disabled={isBusy}
                className="ui-btn ui-btn-primary w-full justify-center"
              >
                {busyAction === 'export' ? (
                  <LoaderCircle size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                {busyAction === 'export'
                  ? '백업 생성 중...'
                  : 'ZIP 백업 다운로드'}
              </button>
            </div>
          </div>
        </section>

        {/* 데이터 복원 */}
        <section className="flex min-w-0 flex-col rounded-xl border border-black/[0.06] bg-white p-5">
          <div className="mb-5 flex items-center gap-2.5 border-b border-black/[0.06] pb-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F5F5]">
              <FileUp size={17} className="text-[#555555]" />
            </div>

            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#292929]">
                데이터 복원
              </h2>
              <p className="mt-0.5 text-xs text-[#888888]">
                기존 백업 파일에서 데이터를 가져옵니다.
              </p>
            </div>
          </div>

          <div className="flex flex-1 flex-col">
            <p className="text-sm leading-relaxed text-[#666666]">
              이전에 다운로드한 백업 ZIP 파일을 선택해 현재 계정에 복원합니다.
            </p>

            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold text-[#555555]">
                백업 파일 선택
              </p>

              <div
                role="button"
                tabIndex={backupFile || isBusy ? -1 : 0}
                aria-label="백업 ZIP 파일 선택"
                aria-disabled={isBusy || Boolean(backupFile)}
                onClick={openFilePicker}
                onKeyDown={handleDropzoneKeyDown}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!isBusy) setIsDragOver(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setIsDragOver(false);
                }}
                onDrop={handleFileDrop}
                className={`flex min-h-[150px] flex-col items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center transition-colors ${
                  isDragOver
                    ? 'border-[#555555] bg-[#F3F3F3]'
                    : 'border-black/[0.14] bg-[#FAFAFA] hover:border-black/[0.3] hover:bg-[#F5F5F5]'
                } ${
                  isBusy
                    ? 'pointer-events-none opacity-50'
                    : !backupFile
                      ? 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#777777] focus:ring-offset-2'
                      : ''
                }`}
              >
                {backupFile ? (
                  <div className="flex w-full items-center gap-3 text-left">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#F0F0F0]">
                      <FileArchive size={20} className="text-[#555555]" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="break-all text-sm font-semibold text-[#333333]">
                        {backupFile.name}
                      </p>
                      <p className="mt-1 text-xs text-[#888888]">
                        {formatFileSize(backupFile.size)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={removeBackupFile}
                      disabled={isBusy}
                      aria-label="선택한 파일 취소"
                      className="flex size-8 shrink-0 items-center justify-center rounded-md text-[#888888] transition-colors hover:bg-[#EAEAEA] hover:text-[#333333]"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-[#EEEEEE]">
                      <CloudUpload size={21} className="text-[#666666]" />
                    </div>

                    <p className="text-sm font-semibold text-[#444444]">
                      ZIP 파일을 선택하거나 끌어놓으세요.
                    </p>

                    <p className="mt-1.5 text-xs text-[#999999]">
                      이 영역을 클릭해 파일을 선택할 수 있습니다.
                    </p>
                    <p className="mt-2 text-[11px] text-[#AAAAAA]">
                      지원 형식: ZIP
                    </p>
                  </>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".zip,application/zip"
                  disabled={isBusy}
                  className="hidden"
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => {
                    handleFileSelect(event.target.files?.[0]);
                  }}
                />
              </div>
            </div>

            <div className="mt-4 rounded-lg bg-[#F8F8F8] p-3.5">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  size={16}
                  className="mt-0.5 shrink-0 text-[#777777]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#555555]">
                    기존 데이터를 유지하며 병합합니다.
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#888888]">
                    기존 데이터와 파일은 삭제되지 않으며, ID 또는 경로가
                    중복되는 항목은 건너뜁니다.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-auto border-t border-black/[0.06] pt-5">
              <button
                type="button"
                onClick={handleRestore}
                disabled={!backupFile || isBusy}
                className="ui-btn ui-btn-primary w-full justify-center"
              >
                {busyAction === 'restore' ? (
                  <LoaderCircle size={14} className="animate-spin" />
                ) : (
                  <FileUp size={14} />
                )}
                {busyAction === 'restore'
                  ? '복원 중...'
                  : '백업 데이터 복원'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* 작업 결과 */}
      {(completedAction ||
        operationError ||
        Object.keys(progress).length > 0) && (
        <section
          className="rounded-xl border border-black/[0.06] bg-white p-5"
          aria-live="polite"
        >
          <div className="mb-4 flex items-center gap-2.5 border-b border-black/[0.06] pb-4">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F5F5]">
              <CheckCircle2 size={16} className="text-[#555555]" />
            </div>
            <h2 className="text-base font-bold text-[#292929]">
              작업 결과
            </h2>
          </div>

          {completedAction && (
            <div className="mb-4 flex items-start gap-2 text-sm text-[#39734B]">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              <p>{completedAction}</p>
            </div>
          )}

          {operationError && (
            <p role="alert" className="mb-4 text-sm text-[#B54747]">
              {operationError}
            </p>
          )}

          <ul className="divide-y divide-black/[0.06]">
            {Object.entries(progress).map(([category, item]) => (
              <li key={category} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#444444]">
                    {CATEGORY_LABELS[category] || category}
                  </span>

                  <span
                    className={`shrink-0 text-xs font-medium ${
                      item.status === 'error'
                        ? 'text-[#B54747]'
                        : item.status === 'done'
                          ? 'text-[#39734B]'
                          : 'text-[#888888]'
                    }`}
                  >
                    {STATUS_LABELS[item.status] || item.status}
                  </span>
                </div>

                {item.total > 0 && (
                  <progress
                    className="mt-2 h-1 w-full accent-[#444444]"
                    value={item.done || 0}
                    max={item.total}
                  />
                )}

                {item.message && (
                  <p className="mt-1 break-words text-xs leading-relaxed text-[#888888]">
                    {item.message}
                  </p>
                )}

                {item.errors?.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#B54747]">
                    {item.errors.map((error, index) => (
                      <li key={`${index}-${error}`} className="break-words">
                        {error}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
