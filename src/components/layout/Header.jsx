
import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  CalendarDays,
  CheckSquare,
  FileArchive,
  FileText,
  FolderKanban,
  LoaderCircle,
  LogOut,
  Menu,
  Search,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import usePushNotifications from '../../hooks/usePushNotifications';
import PushNotificationsPanel from './PushNotificationsPanel';
import { getLocalizedErrorMessage } from '../../lib/userFacingError';

const RESULT_GROUPS = [
  { key: 'notes', label: '노트', icon: FileText },
  { key: 'tasks', label: '할 일', icon: CheckSquare },
  { key: 'events', label: '일정', icon: CalendarDays },
  { key: 'projects', label: '프로젝트', icon: FolderKanban },
  { key: 'bookmarks', label: '북마크', icon: Bookmark },
  { key: 'files', label: '파일 보관함', icon: FileArchive },
];

export default function Header({
  onOpenSidebar,
  searchQuery,
  setSearchQuery,
  searchResults,
  isSearchLoading,
  searchError,
  onSelectSearchResult,
}) {
  const { signOut, user } = useAuth();
  const push = usePushNotifications(user?.id);

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isPushPanelOpen, setIsPushPanelOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeResultIndex, setActiveResultIndex] = useState(-1);

  const settingsRef = useRef(null);
  const searchContainerRef = useRef(null);

  const flattenedResults = RESULT_GROUPS.flatMap((group) =>
    (searchResults?.[group.key] || []).map((result) => ({
      ...result,
      group: group.key,
    })),
  );

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!searchContainerRef.current?.contains(event.target)) {
        setIsSearchOpen(false);
        setActiveResultIndex(-1);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  useEffect(() => {
    if (!isSettingsOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!settingsRef.current?.contains(event.target)) {
        setIsSettingsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsSettingsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSettingsOpen]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setSignOutError('');

    try {
      const { error } = await signOut();

      if (error) {
        setSignOutError(getLocalizedErrorMessage(error));
      }
    } catch (error) {
      setSignOutError(getLocalizedErrorMessage(error));
    } finally {
      setIsSigningOut(false);
    }
  };

  const selectResult = (result) => {
    onSelectSearchResult(result);
    setIsSearchOpen(false);
    setActiveResultIndex(-1);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Escape') {
      setIsSearchOpen(false);
      setActiveResultIndex(-1);
      return;
    }

    if (event.key === 'ArrowDown' && flattenedResults.length > 0) {
      event.preventDefault();
      setIsSearchOpen(true);

      setActiveResultIndex((index) =>
        index >= flattenedResults.length - 1 ? 0 : index + 1,
      );
    } else if (
      event.key === 'ArrowUp' &&
      flattenedResults.length > 0
    ) {
      event.preventDefault();
      setIsSearchOpen(true);

      setActiveResultIndex((index) =>
        index <= 0 ? flattenedResults.length - 1 : index - 1,
      );
    } else if (
      event.key === 'Enter' &&
      flattenedResults.length > 0
    ) {
      event.preventDefault();

      selectResult(
        flattenedResults[
          activeResultIndex >= 0 ? activeResultIndex : 0
        ],
      );
    }
  };

  return (
    <header className="relative z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line-soft bg-surface px-4 md:px-6">
      {/* 왼쪽: 모바일 메뉴 및 검색 */}
      <div className="flex min-w-0 max-w-2xl flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="ui-icon-btn shrink-0 border border-line-soft bg-surface md:hidden"
          aria-label="메뉴 열기"
        >
          <Menu size={18} />
        </button>

        <div
          ref={searchContainerRef}
          className="relative w-full"
        >
          <label className="relative block w-full">
            <span className="pointer-events-none absolute left-3.5 top-1/2 flex -translate-y-1/2">
              <Search
                size={16}
                strokeWidth={1.8}
                className="text-muted"
              />
            </span>

            <input
              type="text"
              value={searchQuery}
              maxLength={100}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setIsSearchOpen(Boolean(event.target.value.trim()));
                setActiveResultIndex(-1);
              }}
              onFocus={() =>
                setIsSearchOpen(Boolean(searchQuery.trim()))
              }
              onKeyDown={handleSearchKeyDown}
              placeholder="무엇을 찾으시나요?"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={
                isSearchOpen && Boolean(searchQuery.trim())
              }
              aria-controls="global-search-results"
              aria-activedescendant={
                activeResultIndex >= 0
                  ? `global-search-result-${activeResultIndex}`
                  : undefined
              }
              className="ui-input h-10 rounded-xl border-line-soft bg-subtle pl-10 pr-3 text-small focus:border-slate-300 focus:bg-surface"
            />
          </label>

          {/* 검색 결과 */}
          {isSearchOpen && searchQuery.trim() && (
            <div
              id="global-search-results"
              role="listbox"
              aria-label="통합 검색 결과"
              className="absolute left-0 right-0 top-full z-30 mt-2 max-h-[min(70vh,32rem)] overflow-y-auto rounded-xl border border-line-soft bg-surface p-2 shadow-[var(--shadow-dropdown)]"
            >
              {isSearchLoading ? (
                <p className="flex items-center gap-2 px-3 py-5 text-small text-muted">
                  <LoaderCircle size={15} className="animate-spin" />
                  검색 중...
                </p>
              ) : searchError ? (
                <p
                  role="alert"
                  className="px-3 py-4 text-small text-red-700"
                >
                  검색하지 못했습니다: {searchError}
                </p>
              ) : flattenedResults.length === 0 ? (
                <p className="px-3 py-5 text-center text-small text-muted">
                  검색 결과가 없습니다.
                </p>
              ) : (
                RESULT_GROUPS.map((group) => {
                  const results = searchResults?.[group.key] || [];

                  if (results.length === 0) return null;

                  const Icon = group.icon;

                  return (
                    <section
                      key={group.key}
                      role="group"
                      aria-label={group.label}
                      className="mb-1 last:mb-0"
                    >
                      <h2 className="px-3 pb-1 pt-3 text-[10px] font-bold tracking-[0.12em] text-muted">
                        {group.label}
                      </h2>

                      {results.map((result) => {
                        const resultIndex = flattenedResults.findIndex(
                          (item) =>
                            item.group === group.key &&
                            item.id === result.id,
                        );

                        return (
                          <button
                            key={`${group.key}-${result.id}`}
                            id={`global-search-result-${resultIndex}`}
                            type="button"
                            role="option"
                            aria-selected={
                              activeResultIndex === resultIndex
                            }
                            onMouseDown={(event) =>
                              event.preventDefault()
                            }
                            onMouseEnter={() =>
                              setActiveResultIndex(resultIndex)
                            }
                            onClick={() => selectResult(result)}
                            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                              activeResultIndex === resultIndex
                                ? 'bg-[#EEF2F8]'
                                : 'hover:bg-subtle'
                            }`}
                          >
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-subtle text-muted">
                              <Icon size={15} />
                            </span>

                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-small font-semibold text-ink">
                                {result.title}
                              </span>

                              {result.detail && (
                                <span className="mt-0.5 block truncate text-meta text-muted">
                                  {result.detail}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </section>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* 오른쪽: 알림 및 설정 */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* 푸시 알림 */}
        <div className="relative">
          <button
            type="button"
            aria-label="푸시 알림 설정"
            aria-haspopup="dialog"
            aria-expanded={isPushPanelOpen}
            aria-controls={
              isPushPanelOpen
                ? 'push-reminder-settings-panel'
                : undefined
            }
            onClick={() =>
              setIsPushPanelOpen((open) => !open)
            }
            className="ui-icon-btn border border-line-soft bg-surface hover:bg-subtle"
          >
            <Bell size={17} strokeWidth={1.8} />

            {push.enabled && (
              <span
                className="absolute right-2 top-2 size-2 rounded-full bg-emerald-500 ring-2 ring-surface"
                aria-hidden="true"
              />
            )}
          </button>

          {isPushPanelOpen && (
            <div id="push-reminder-settings">
              <PushNotificationsPanel
                push={push}
                onClose={() => setIsPushPanelOpen(false)}
              />
            </div>
          )}
        </div>

        {/* 계정 설정 */}
        <div ref={settingsRef} className="relative">
          <button
            type="button"
            aria-label="계정 설정"
            aria-haspopup="menu"
            aria-expanded={isSettingsOpen}
            onClick={() =>
              setIsSettingsOpen((open) => !open)
            }
            className="ui-icon-btn border border-line-soft bg-surface hover:bg-subtle"
          >
            <Settings size={17} strokeWidth={1.8} />
          </button>

          {isSettingsOpen && (
            <div
              role="menu"
              aria-label="계정 설정 메뉴"
              className="absolute right-0 top-full z-30 mt-2 w-60 overflow-hidden rounded-xl border border-line-soft bg-surface py-1 shadow-[var(--shadow-dropdown)]"
            >
              {user?.email && (
                <p className="truncate border-b border-line-soft px-4 py-3 text-meta text-muted">
                  {user.email}
                </p>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsSettingsOpen(false);
                  void handleSignOut();
                }}
                disabled={isSigningOut}
                className="flex h-10 w-full cursor-pointer items-center gap-2.5 px-4 text-left text-small font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
              >
                <LogOut
                  size={15}
                  strokeWidth={1.8}
                  className="text-muted"
                />

                {isSigningOut ? '로그아웃 중...' : '로그아웃'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 로그아웃 오류 */}
      {signOutError && (
        <p
          role="alert"
          className="absolute right-4 top-full z-30 mt-2 max-w-[calc(100vw-2rem)] rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-small text-red-800 shadow-sm md:right-6"
        >
          로그아웃하지 못했습니다: {signOutError}
        </p>
      )}
    </header>
  );
}
