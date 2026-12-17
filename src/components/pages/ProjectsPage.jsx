import React, { useRef, useState } from 'react';
import {
  ExternalLink,
  FileText,
  FolderKanban,
  GitBranch,
  Globe,
  Link2,
  Pencil,
  Plus,
  Save,
  Settings,
  Star,
  Trash2,
  X,
} from 'lucide-react';

const STATUS_OPTIONS = ['TODO', 'IN_PROGRESS', 'DONE'];

const LINK_FIELDS = [
  { key: 'repository', label: '저장소', placeholder: '저장소 주소', icon: GitBranch },
  { key: 'website', label: '사이트', placeholder: '배포된 사이트 주소', icon: Globe },
  { key: 'admin', label: '관리 페이지', placeholder: 'DB·배포 관리 페이지 주소', icon: Settings },
  { key: 'docs', label: '문서', placeholder: '기획·개발 문서 주소', icon: FileText },
];

function normalizeUrl(value) {
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();

  if (!trimmed || trimmed.startsWith('//')) return null;

  if (
    /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed) &&
    !/^https?:\/\//i.test(trimmed)
  ) {
    return null;
  }

  try {
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );

    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

function ProjectLinks({ project, isReady, onUpdateProject }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);

  const savedLinks = LINK_FIELDS.flatMap((field) => {
    const href = normalizeUrl(project.links?.[field.key]);
    return href ? [{ ...field, href }] : [];
  });

  const startEditing = () => {
    const nextDraft = {};

    LINK_FIELDS.forEach((field) => {
      const value = project.links?.[field.key];
      nextDraft[field.key] = typeof value === 'string' ? value : '';
    });

    setDraft(nextDraft);
    setError('');
    setIsEditing(true);
  };

  const saveLinks = async (event) => {
    event.preventDefault();

    if (!isReady || savingRef.current) return;

    const links = {};

    for (const field of LINK_FIELDS) {
      const raw = (draft[field.key] || '').trim();

      if (!raw) continue;

      const normalized = normalizeUrl(raw);

      if (!normalized) {
        setError(
          `${field.label}: 올바른 HTTP 또는 HTTPS 주소를 입력해 주세요.`,
        );
        return;
      }

      links[field.key] = normalized;
    }

    savingRef.current = true;
    setIsSaving(true);
    setError('');

    try {
      const updated = await onUpdateProject(project.id, { links });

      if (!updated) {
        setError('링크를 저장하지 못했습니다. 다시 시도해 주세요.');
        return;
      }

      setIsEditing(false);
    } catch {
      setError('링크 저장 중 오류가 발생했습니다.');
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="min-w-0 border-t border-gray-100 pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-gray-500">
          <Link2 size={12} />
          QUICK LINKS
        </span>

        {!isEditing && (
          <button
            type="button"
            onClick={startEditing}
            disabled={!isReady}
            className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {savedLinks.length > 0 ? (
              <Pencil size={12} />
            ) : (
              <Plus size={12} />
            )}
            <span>{savedLinks.length > 0 ? '편집' : '추가'}</span>
          </button>
        )}
      </div>

      {isEditing ? (
        <form
          onSubmit={saveLinks}
          className="space-y-2.5 rounded-xl border border-gray-200 bg-[#F9FAFB] p-3"
        >
          <p className="text-[11px] leading-relaxed text-gray-500">
            비밀번호, API 키, 로그인 토큰이 포함된 주소는 저장하지 마세요.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {LINK_FIELDS.map((field) => {
              const Icon = field.icon;

              return (
                <label
                  key={field.key}
                  className="flex min-w-0 flex-col gap-1"
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
                    <Icon size={12} />
                    <span>{field.label}</span>
                  </span>

                  <input
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={draft[field.key] || ''}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                    placeholder={field.placeholder}
                    disabled={isSaving || !isReady}
                    className="h-9 w-full min-w-0 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-900 outline-none focus:border-gray-400"
                  />
                </label>
              );
            })}
          </div>

          <p className="text-[11px] text-gray-400">
            주소를 비우고 저장하면 해당 링크가 삭제됩니다.
          </p>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-1.5 border-t border-gray-200/80 pt-2.5">
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setError('');
              }}
              disabled={isSaving}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-40"
            >
              <X size={12} />
              <span>취소</span>
            </button>

            <button
              type="submit"
              disabled={isSaving || !isReady}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1E242B] px-3 text-xs font-medium text-white transition-colors hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-500"
            >
              <Save size={12} />
              <span>{isSaving ? '저장 중...' : '저장'}</span>
            </button>
          </div>
        </form>
      ) : savedLinks.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {savedLinks.map((link) => {
            const Icon = link.icon;

            return (
              <a
                key={link.key}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                title={link.href}
                aria-label={`${project.title} ${link.label} 새 탭에서 열기`}
                className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 transition-colors hover:border-[#1E242B] hover:bg-[#1E242B] hover:text-white"
              >
                <Icon size={12} className="shrink-0" />
                <span className="truncate">{link.label}</span>
                <ExternalLink size={11} className="shrink-0 opacity-70" />
              </a>
            );
          })}
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-gray-400">
          저장소, 사이트, 관리 페이지 등을 연결할 수 있습니다.
        </p>
      )}
    </div>
  );
}

export default function ProjectsPage({
  projects,
  isLoading,
  isReady,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
}) {
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('DEV');
  const [isCreating, setIsCreating] = useState(false);
  const creatingRef = useRef(false);

  const canCreate = Boolean(isReady && title.trim() && !isCreating);

  const addProject = async (event) => {
    event.preventDefault();

    if (!canCreate || creatingRef.current) return;

    creatingRef.current = true;
    setIsCreating(true);

    try {
      const created = await onCreateProject({
        title: title.trim(),
        tag: tag.trim().toUpperCase() || 'DEV',
        status: 'IN_PROGRESS',
        progress: 20,
        links: {},
      });

      if (created) setTitle('');
    } catch {
      // 상위 훅에서 오류를 표시합니다.
    } finally {
      creatingRef.current = false;
      setIsCreating(false);
    }
  };

  const updateStatus = (id, status) => {
    void onUpdateProject(id, {
      status,
      progress:
        status === 'DONE'
          ? 100
          : status === 'TODO'
            ? 0
            : 50,
    });
  };

  const updateProgress = (id, progress) => {
    const value = Number(progress);

    void onUpdateProject(id, {
      progress: value,
      status:
        value === 100
          ? 'DONE'
          : value === 0
            ? 'TODO'
            : 'IN_PROGRESS',
    });
  };

  const handleDelete = (project) => {
    if (!window.confirm(`"${project.title}" 프로젝트를 삭제할까요?`)) {
      return;
    }

    void onDeleteProject(project.id);
  };

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* 프로젝트 등록 */}
      <form
        onSubmit={addProject}
        className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-gray-200/80 bg-white p-4 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={tag}
          onChange={(event) => setTag(event.target.value)}
          placeholder="TAG"
          aria-label="프로젝트 태그"
          className="h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold uppercase text-gray-900 outline-none focus:border-gray-400 sm:w-24 sm:shrink-0"
          disabled={!isReady || isCreating}
        />

        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="프로젝트 이름을 입력하세요"
          aria-label="프로젝트 이름"
          className="h-10 w-full min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-3.5 text-xs font-medium text-gray-900 outline-none focus:border-gray-400"
          disabled={!isReady || isCreating}
        />

        <button
          type="submit"
          disabled={!canCreate}
          className={`inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors sm:w-auto ${
            canCreate
              ? 'bg-[#1E242B] text-white hover:bg-gray-800'
              : 'cursor-not-allowed bg-gray-100 text-gray-400'
          }`}
        >
          <Plus size={14} />
          <span>{isCreating ? '등록 중...' : '프로젝트 추가'}</span>
        </button>
      </form>

      {/* 프로젝트 목록 */}
      {isLoading ? (
        <div className="rounded-2xl border border-gray-200/80 bg-white py-12 text-center">
          <p role="status" className="text-xs font-medium text-gray-500">
            프로젝트를 불러오는 중...
          </p>
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-gray-200/80 bg-white py-14 text-center">
          <FolderKanban size={24} className="text-gray-400" />

          <p className="text-xs font-bold text-gray-900">
            아직 등록된 프로젝트가 없습니다.
          </p>

          <p className="text-xs text-gray-500">
            위 입력창에서 첫 번째 프로젝트를 추가해 보세요.
          </p>
        </div>
      ) : (
        <section className="space-y-3 rounded-2xl border border-gray-200/80 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                프로젝트 목록
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                진행 상황과 프로젝트 관련 링크를 관리합니다.
              </p>
            </div>
            <span className="rounded-lg bg-[#F4F5F7] px-2.5 py-1 text-xs font-semibold text-gray-700">
              {projects.length}개
            </span>
          </div>

          <div className="grid grid-cols-1 items-start gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => {
              const progress = Math.min(
                100,
                Math.max(0, Number(project.progress) || 0),
              );

              return (
                <article
                  key={project.id}
                  className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-gray-200/80 bg-white p-4 transition-colors hover:border-gray-300"
                >
                  <div className="min-w-0 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex max-w-[65%] truncate rounded-lg bg-[#F4F5F7] px-2.5 py-1 text-[11px] font-bold text-gray-700">
                        {project.tag || 'DEV'}
                      </span>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateProject(project.id, {
                              is_favorite: !project.isFavorite,
                            })
                          }
                          aria-label={`${project.title} 즐겨찾기 ${
                            project.isFavorite ? '해제' : '추가'
                          }`}
                          aria-pressed={project.isFavorite}
                          title={
                            project.isFavorite
                              ? '즐겨찾기 해제'
                              : '즐겨찾기 추가'
                          }
                          className={`inline-flex size-8 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                            project.isFavorite
                              ? 'text-amber-500 hover:bg-amber-50'
                              : 'text-gray-400 hover:bg-gray-100 hover:text-amber-500'
                          }`}
                          disabled={!isReady}
                        >
                          <Star
                            size={14}
                            fill={
                              project.isFavorite
                                ? 'currentColor'
                                : 'none'
                            }
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(project)}
                          className="inline-flex size-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                          disabled={!isReady}
                          aria-label={`${project.title} 삭제`}
                          title="프로젝트 삭제"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <h3 className="break-words text-[15px] font-bold leading-snug text-gray-900">
                      {project.title}
                    </h3>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[11px] font-semibold tracking-wider text-gray-500">
                          PROGRESS
                        </span>
                        <span className="font-bold tabular-nums text-gray-900">
                          {progress}%
                        </span>
                      </div>

                      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#F4F5F7] focus-within:ring-2 focus-within:ring-[#1E242B]/30">
                        <div
                          className="h-full rounded-full bg-[#1E242B] transition-[width] duration-150"
                          style={{ width: `${progress}%` }}
                        />

                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="10"
                          value={progress}
                          onChange={(event) =>
                            updateProgress(project.id, event.target.value)
                          }
                          disabled={!isReady}
                          aria-label={`${project.title} 진행률 조정`}
                          className="absolute -inset-y-2 h-[calc(100%+16px)] w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  <ProjectLinks
                    project={project}
                    isReady={isReady}
                    onUpdateProject={onUpdateProject}
                  />

                  <div className="border-t border-gray-100 pt-3">
                    <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-gray-500">
                      STATUS
                    </p>

                    <div className="grid grid-cols-3 gap-1.5">
                      {STATUS_OPTIONS.map((status) => {
                        const isActive = project.status === status;

                        return (
                          <button
                            key={status}
                            type="button"
                            onClick={() =>
                              updateStatus(project.id, status)
                            }
                            disabled={!isReady}
                            aria-pressed={isActive}
                            className={`h-8 min-w-0 truncate rounded-lg px-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                              isActive
                                ? 'bg-[#1E242B] text-white'
                                : 'bg-[#F4F5F7] text-gray-600 hover:bg-gray-200/70 hover:text-gray-900'
                            }`}
                          >
                            {status}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}