
import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileUp,
  LoaderCircle,
  Trash2,
  File,
  FolderOpen,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getLocalizedErrorMessage } from '../../lib/userFacingError';
import CardHeader from '../common/CardHeader';
import ErrorAlert from '../common/ErrorAlert';

const BUCKET = 'my-desk-files';
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const PAGE_SIZE = 100;

function getErrorMessage(error) {
  return getLocalizedErrorMessage(error, '다시 시도해 주세요.');
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return 'Size unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isOwnedFile(userId, path) {
  const prefix = `${userId}/`;
  const name = path.startsWith(prefix) ? path.slice(prefix.length) : '';
  return Boolean(name && !name.includes('/') && !name.includes('\\'));
}

async function hasStoredObject(userId, name) {
  const { data, error } = await supabase.storage.from(BUCKET).list(userId, {
    limit: PAGE_SIZE,
    search: name,
  });

  if (error) throw error;

  return Boolean(data?.some((item) => item.id && item.name === name));
}

export default function FilesPage({ userId }) {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingPath, setDeletingPath] = useState(null);
  const [downloadingPath, setDownloadingPath] = useState(null);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const fileInputRef = useRef(null);

  useEffect(() => {
    let isCurrent = true;

    const loadFiles = async () => {
      setIsLoading(true);
      setFiles([]);
      setError('');
      setRetryAction(null);

      try {
        const items = [];

        for (let offset = 0; ; offset += PAGE_SIZE) {
          const { data, error: loadError } = await supabase.storage
            .from(BUCKET)
            .list(userId, {
              limit: PAGE_SIZE,
              offset,
              sortBy: { column: 'created_at', order: 'desc' },
            });

          if (loadError) throw loadError;

          const page = (data || []).filter(
            (item) =>
              item.id &&
              item.name &&
              !item.name.includes('/') &&
              !item.name.includes('\\'),
          );

          items.push(...page);

          if (!data || data.length < PAGE_SIZE) break;
        }

        if (!isCurrent) return;

        setFiles(
          items.map((item) => ({
            path: `${userId}/${item.name}`,
            name:
              typeof item.metadata?.originalName === 'string'
                ? item.metadata.originalName
                : item.name.slice(37) || item.name,
            size: Number(item.metadata?.size),
            createdAt: item.created_at,
          })),
        );
      } catch (loadError) {
        if (!isCurrent) return;

        setError(
          `파일 목록을 불러오지 못했습니다. ${getErrorMessage(loadError)}`,
        );

        setRetryAction(
          () => () => setLoadAttempt((attempt) => attempt + 1),
        );
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    };

    void loadFiles();

    return () => {
      isCurrent = false;
    };
  }, [userId, loadAttempt]);

  const clearError = () => {
    setError('');
    setRetryAction(null);
  };

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!selectedFile) return;

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError('파일 크기는 10MB 이하여야 합니다.');
      setRetryAction(null);
      return;
    }

    const path = `${userId}/${crypto.randomUUID()}`;

    const upload = async () => {
      setIsUploading(true);
      clearError();

      try {
        const { error: uploadError } = await supabase.storage
          .from(BUCKET)
          .upload(path, selectedFile, {
            upsert: false,
            contentType: selectedFile.type || 'application/octet-stream',
            metadata: { originalName: selectedFile.name },
          });

        if (uploadError) {
          const exists = await hasStoredObject(
            userId,
            path.split('/').pop(),
          );

          if (!exists) throw uploadError;
        }

        setSelectedFile(null);

        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }

        setLoadAttempt((attempt) => attempt + 1);
      } catch (uploadError) {
        setError(
          `파일 업로드에 실패했습니다. ${getErrorMessage(uploadError)}`,
        );

        setRetryAction(() => upload);
      } finally {
        setIsUploading(false);
      }
    };

    await upload();
  };

  const handleDownload = async (file) => {
    if (!isOwnedFile(userId, file.path)) {
      setError('이 파일은 현재 로그인한 계정에 속하지 않습니다.');
      setRetryAction(null);
      return;
    }

    const download = async () => {
      setDownloadingPath(file.path);
      clearError();

      try {
        const { data, error: downloadError } = await supabase.storage
          .from(BUCKET)
          .download(file.path);

        if (downloadError) throw downloadError;

        const objectUrl = URL.createObjectURL(data);
        const link = document.createElement('a');

        link.href = objectUrl;
        link.download = file.name;
        link.style.display = 'none';

        document.body.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      } catch (downloadError) {
        setError(
          `파일 다운로드에 실패했습니다. ${getErrorMessage(downloadError)}`,
        );

        setRetryAction(() => download);
      } finally {
        setDownloadingPath(null);
      }
    };

    await download();
  };

  const handleDelete = async (file) => {
    if (!isOwnedFile(userId, file.path)) {
      setError('이 파일은 현재 로그인한 계정에 속하지 않습니다.');
      setRetryAction(null);
      return;
    }

    if (!window.confirm(`"${file.name}" 파일을 영구적으로 삭제할까요?`)) {
      return;
    }

    const removeFile = async () => {
      setDeletingPath(file.path);
      clearError();

      try {
        const { error: deleteError } = await supabase.storage
          .from(BUCKET)
          .remove([file.path]);

        if (deleteError) throw deleteError;

        setFiles((current) =>
          current.filter((item) => item.path !== file.path),
        );
      } catch (deleteError) {
        setError(
          `파일 삭제에 실패했습니다. ${getErrorMessage(deleteError)}`,
        );

        setRetryAction(() => removeFile);
      } finally {
        setDeletingPath(null);
      }
    };

    await removeFile();
  };

  const handleRetry = () => {
    if (!retryAction) return;

    const retry = retryAction;
    setRetryAction(null);
    retry();
  };

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col gap-5">
      <div className="shrink-0">
        <ErrorAlert
          message={error}
          onRetry={retryAction ? handleRetry : undefined}
        />
      </div>

      {/* Upload */}
      <section className="shrink-0 rounded-xl border border-black/[0.06] bg-white p-5">
        <CardHeader title="UPLOAD FILE" icon={FileUp} />

        <form onSubmit={handleUpload} className="mt-5">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <label
                className={`relative flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-lg border border-black/[0.09] bg-white px-3.5 py-2.5 transition-colors hover:border-black/[0.2] hover:bg-[#FAFAFA] ${
                  isUploading ? 'cursor-not-allowed opacity-50' : ''
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  disabled={isUploading}
                  onChange={(event) => {
                    setSelectedFile(event.target.files?.[0] || null);
                    clearError();
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                  aria-label="파일 선택"
                />

                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-[#F3F3F3]">
                  <FolderOpen
                    size={16}
                    strokeWidth={1.7}
                    className="text-[#555555]"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#444444]">
                    파일 선택
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#999999]">
                    클릭하여 업로드할 파일을 선택하세요.
                  </p>
                </div>
              </label>
            </div>

            <button
              type="submit"
              disabled={!selectedFile || isUploading || isLoading}
              className="flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-[#333333] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#555555] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
            >
              {isUploading ? (
                <>
                  <LoaderCircle size={14} className="animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <FileUp size={14} />
                  Upload
                </>
              )}
            </button>
          </div>

          {selectedFile && (
            <div className="mt-3 flex min-w-0 items-center justify-between gap-3 rounded-lg border border-black/[0.06] bg-[#FAFAFA] px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <File size={15} className="shrink-0 text-[#777777]" />
                <p
                  className="truncate text-xs font-medium text-[#555555]"
                  title={selectedFile.name}
                >
                  {selectedFile.name}
                </p>
              </div>

              <span className="shrink-0 text-xs tabular-nums text-[#999999]">
                {formatFileSize(selectedFile.size)}
              </span>
            </div>
          )}

          <p className="mt-3 text-xs leading-relaxed text-[#999999]">
            Maximum file size: 10MB
          </p>
        </form>
      </section>

      {/* Files list */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border border-black/[0.06] bg-white p-5">
        <div className="mb-4 flex shrink-0 items-center justify-between gap-3 border-b border-black/[0.06] pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F5F5]">
              <File
                size={17}
                strokeWidth={1.7}
                className="text-[#555555]"
              />
            </div>

            <div className="min-w-0">
              <h2 className="text-sm font-bold tracking-[-0.02em] text-[#292929]">
                FILES
              </h2>
              <p className="mt-0.5 text-xs text-[#999999]">
                업로드한 파일을 관리할 수 있습니다.
              </p>
            </div>
          </div>

          <span className="shrink-0 rounded-md bg-[#F5F5F5] px-2.5 py-1 text-xs font-medium tabular-nums text-[#777777]">
            {files.length}
          </span>
        </div>

        {isLoading ? (
          <div className="flex min-h-[150px] flex-1 items-center justify-center gap-2 text-xs text-[#888888]">
            <LoaderCircle size={15} className="animate-spin" />
            Loading files...
          </div>
        ) : files.length === 0 ? (
          <div className="flex min-h-[180px] flex-1 flex-col items-center justify-center gap-3 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl bg-[#F7F7F7]">
              <File
                size={22}
                strokeWidth={1.5}
                className="text-[#AAAAAA]"
              />
            </div>

            <div>
              <p className="text-sm font-semibold text-[#555555]">
                No files yet.
              </p>
              <p className="mt-1 text-xs text-[#999999]">
                위의 업로드 영역에서 파일을 추가해 주세요.
              </p>
            </div>
          </div>
        ) : (
          <ul className="grid min-h-0 min-w-0 flex-1 content-start grid-cols-1 gap-2 overflow-y-auto overscroll-contain sm:grid-cols-2">
            {files.map((file) => (
              <li
                key={file.path}
                className="group flex min-w-0 items-center gap-3 rounded-lg border border-black/[0.06] p-3 transition-colors hover:border-black/[0.14] hover:bg-[#FAFAFA]"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-black/[0.05] bg-[#F7F7F7]">
                  <File
                    size={18}
                    strokeWidth={1.7}
                    className="text-[#777777]"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-semibold text-[#333333]"
                    title={file.name}
                  >
                    {file.name}
                  </p>

                  <p className="mt-1 truncate text-xs text-[#999999]">
                    {formatFileSize(file.size)}
                    {file.createdAt &&
                      ` · ${new Date(file.createdAt).toLocaleString()}`}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleDownload(file)}
                    disabled={
                      downloadingPath !== null || deletingPath !== null
                    }
                    aria-label={`Download ${file.name}`}
                    title="Download file"
                    className="flex size-8 items-center justify-center rounded-md text-[#777777] transition-colors hover:bg-[#F0F0F0] hover:text-[#333333] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {downloadingPath === file.path ? (
                      <LoaderCircle size={15} className="animate-spin" />
                    ) : (
                      <Download size={15} />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(file)}
                    disabled={
                      deletingPath !== null || downloadingPath !== null
                    }
                    aria-label={`Delete ${file.name}`}
                    title="Delete file"
                    className="flex size-8 items-center justify-center rounded-md text-[#999999] transition-colors hover:bg-[#FAF0F0] hover:text-[#B85C5C] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {deletingPath === file.path ? (
                      <LoaderCircle size={15} className="animate-spin" />
                    ) : (
                      <Trash2 size={15} />
                    )}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
