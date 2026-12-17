import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkPlus,
  ExternalLink,
  Plus,
  Star,
  Trash2,
  LoaderCircle,
  Search,
  X,
  LayoutGrid,
  List,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getLocalizedErrorMessage } from '../../lib/userFacingError';
import { getDomain, normalizeUrl } from '../../lib/url';
import BookmarkFavicon from '../common/BookmarkFavicon';
import ErrorAlert from '../common/ErrorAlert';

const BOOKMARK_COLUMNS = 'id, title, url, created_at, is_favorite';

export default function BookmarksPage({ userId }) {
  const [bookmarks, setBookmarks] = useState([]);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortType, setSortType] = useState('recent');
  const [viewMode, setViewMode] = useState('grid');

  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const favoriteCount = bookmarks.filter(
    (bookmark) => bookmark.is_favorite,
  ).length;

  const canAdd = Boolean(
    !isAdding && !isLoading && title.trim() && url.trim(),
  );

  const filteredBookmarks = useMemo(() => {
    let result = [...bookmarks];

    if (activeFilter === 'favorite') {
      result = result.filter((bookmark) => bookmark.is_favorite);
    }

    const keyword = searchText.trim().toLowerCase();

    if (keyword) {
      result = result.filter((bookmark) => {
        const bookmarkTitle = bookmark.title?.toLowerCase() || '';
        const bookmarkUrl = bookmark.url?.toLowerCase() || '';
        const domain = getDomain(bookmark.url || '').toLowerCase();

        return (
          bookmarkTitle.includes(keyword) ||
          bookmarkUrl.includes(keyword) ||
          domain.includes(keyword)
        );
      });
    }

    result.sort((a, b) => {
      if (sortType === 'name') {
        return (a.title || '').localeCompare(b.title || '', 'ko');
      }

      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();

      return sortType === 'oldest' ? dateA - dateB : dateB - dateA;
    });

    return result;
  }, [bookmarks, activeFilter, searchText, sortType]);

  useEffect(() => {
    let isCurrent = true;

    const loadBookmarks = async () => {
      setIsLoading(true);
      setBookmarks([]);
      setError('');
      setRetryAction(null);

      const { data, error: loadError } = await supabase
        .from('bookmarks')
        .select(BOOKMARK_COLUMNS)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (!isCurrent) return;

      if (loadError) {
        setError(
          `북마크를 불러오지 못했습니다. ${getLocalizedErrorMessage(loadError, '다시 시도해 주세요.')}`,
        );
        setRetryAction(() => () => setLoadAttempt((attempt) => attempt + 1));
      } else {
        setBookmarks(data || []);
      }

      setIsLoading(false);
    };

    void loadBookmarks().catch((loadError) => {
      if (!isCurrent) return;

      setError(
        `북마크를 불러오지 못했습니다. ${getLocalizedErrorMessage(loadError, '다시 시도해 주세요.')}`,
      );
      setRetryAction(() => () => setLoadAttempt((attempt) => attempt + 1));
      setIsLoading(false);
    });

    return () => {
      isCurrent = false;
    };
  }, [userId, loadAttempt]);

  const handleAdd = async (event) => {
    event.preventDefault();

    const trimmedTitle = title.trim();
    const normalizedUrl = normalizeUrl(url);

    if (!trimmedTitle || !normalizedUrl) {
      setError(
        !trimmedTitle
          ? '북마크 제목을 입력해 주세요.'
          : '올바른 HTTP 또는 HTTPS 주소를 입력해 주세요.',
      );
      setRetryAction(null);
      return;
    }

    const saveBookmark = async () => {
      setIsAdding(true);
      setError('');
      setRetryAction(null);

      try {
        const { data, error: saveError } = await supabase
          .from('bookmarks')
          .insert({ title: trimmedTitle, url: normalizedUrl })
          .select(BOOKMARK_COLUMNS)
          .single();

        if (saveError) throw saveError;

        setBookmarks((current) => [data, ...current]);
        setTitle('');
        setUrl('');
        setSearchText('');
        setActiveFilter('all');
        setSortType('recent');
      } catch (saveError) {
        setError(
          `북마크를 저장하지 못했습니다. ${getLocalizedErrorMessage(saveError, '다시 시도해 주세요.')}`,
        );
        setRetryAction(() => saveBookmark);
      } finally {
        setIsAdding(false);
      }
    };

    await saveBookmark();
  };

  const handleDelete = async (bookmark) => {
    const deleteBookmark = async () => {
      setDeletingId(bookmark.id);
      setError('');
      setRetryAction(null);

      try {
        const { error: deleteError } = await supabase
          .from('bookmarks')
          .delete()
          .eq('id', bookmark.id);

        if (deleteError) throw deleteError;

        setBookmarks((current) =>
          current.filter((item) => item.id !== bookmark.id),
        );
      } catch (deleteError) {
        setError(
          `북마크를 삭제하지 못했습니다. ${getLocalizedErrorMessage(deleteError, '다시 시도해 주세요.')}`,
        );
        setRetryAction(() => deleteBookmark);
      } finally {
        setDeletingId(null);
      }
    };

    await deleteBookmark();
  };

  const handleToggleFavorite = async (bookmark) => {
    const isFavorite = !bookmark.is_favorite;

    setBookmarks((current) =>
      current.map((item) =>
        item.id === bookmark.id ? { ...item, is_favorite: isFavorite } : item,
      ),
    );

    setError('');
    setRetryAction(null);

    try {
      const { error: updateError } = await supabase
        .from('bookmarks')
        .update({ is_favorite: isFavorite })
        .eq('id', bookmark.id)
        .eq('user_id', userId);

      if (updateError) throw updateError;
    } catch (updateError) {
      setBookmarks((current) =>
        current.map((item) =>
          item.id === bookmark.id
            ? { ...item, is_favorite: bookmark.is_favorite }
            : item,
        ),
      );

      setError(
        `북마크를 수정하지 못했습니다. ${getLocalizedErrorMessage(updateError, '다시 시도해 주세요.')}`,
      );
    }
  };

  const handleRetry = () => {
    if (!retryAction) return;

    const retry = retryAction;
    setRetryAction(null);
    retry();
  };

  const renderBookmark = (bookmark) => (
    <li
      key={bookmark.id}
      className={`group relative flex min-w-0 items-center gap-3 border border-gray-200/80 transition-colors hover:border-gray-300 hover:bg-[#F9FAFB] ${
        viewMode === 'grid'
          ? 'rounded-xl bg-white px-3 py-3'
          : 'border-x-0 border-t-0 px-2 py-2.5 last:border-b-0'
      }`}
    >
      <a
        href={bookmark.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${bookmark.title} 사이트 새 탭에서 열기`}
        className="absolute inset-0 z-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E242B]"
      />

      <div className="pointer-events-none relative z-10 flex size-9 shrink-0 items-center justify-center rounded-xl border border-gray-200/80 bg-[#F4F5F7]">
        <BookmarkFavicon url={bookmark.url} />
      </div>

      <div className="pointer-events-none relative z-10 min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-gray-900">
          <span className="truncate">{bookmark.title}</span>
          <ExternalLink size={11} className="shrink-0 text-gray-400" />
        </div>

        <p
          className="mt-0.5 truncate text-[11px] text-gray-500"
          title={bookmark.url}
        >
          {getDomain(bookmark.url)}
        </p>
      </div>

      <div className="relative z-10 flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => void handleToggleFavorite(bookmark)}
          aria-label={`즐겨찾기 ${bookmark.is_favorite ? '해제' : '추가'}: ${bookmark.title}`}
          aria-pressed={bookmark.is_favorite}
          title={bookmark.is_favorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
          className={`flex size-8 items-center justify-center rounded-lg transition-colors ${
            bookmark.is_favorite
              ? 'text-amber-500 hover:bg-amber-50'
              : 'text-gray-400 hover:bg-gray-100 hover:text-amber-500'
          }`}
        >
          <Star
            size={14}
            fill={bookmark.is_favorite ? 'currentColor' : 'none'}
          />
        </button>

        <button
          type="button"
          onClick={() => void handleDelete(bookmark)}
          disabled={deletingId !== null}
          aria-label={`북마크 삭제: ${bookmark.title}`}
          title="북마크 삭제"
          className="flex size-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {deletingId === bookmark.id ? (
            <LoaderCircle size={14} className="animate-spin" />
          ) : (
            <Trash2 size={14} />
          )}
        </button>
      </div>
    </li>
  );

  return (
    <div className="min-w-0 space-y-4">
      <ErrorAlert
        message={error}
        onRetry={retryAction ? handleRetry : undefined}
      />

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(250px,0.75fr)_minmax(0,1.8fr)]">
        {/* 왼쪽: 북마크 현황(상단) 및 새 북마크 추가(하단) */}
        <aside className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-gray-200/80 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F7]">
                <Bookmark size={15} className="text-gray-600" />
              </div>
              <h2 className="text-xs font-bold text-gray-900">
                북마크 현황
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#F4F5F7] px-3 py-3">
                <p className="text-[11px] font-medium text-gray-500">
                  전체 북마크
                </p>
                <p className="mt-1.5 text-xl font-bold tabular-nums text-gray-900">
                  {isLoading ? '-' : bookmarks.length}
                  <span className="ml-1 text-[11px] font-medium text-gray-500">
                    개
                  </span>
                </p>
              </div>

              <div className="rounded-xl bg-[#F4F5F7] px-3 py-3">
                <p className="flex items-center gap-1 text-[11px] font-medium text-gray-500">
                  <Star size={10} />
                  즐겨찾기
                </p>
                <p className="mt-1.5 text-xl font-bold tabular-nums text-gray-900">
                  {isLoading ? '-' : favoriteCount}
                  <span className="ml-1 text-[11px] font-medium text-gray-500">
                    개
                  </span>
                </p>
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-gray-400">
              자주 사용하는 웹사이트를 저장하고 즐겨찾기로 관리할 수 있습니다.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200/80 bg-white p-4">
            <div className="mb-4 flex items-center gap-2.5 border-b border-gray-100 pb-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F7]">
                <BookmarkPlus size={16} className="text-gray-600" />
              </div>

              <div className="min-w-0">
                <h2 className="text-sm font-bold text-gray-900">
                  새 북마크 추가
                </h2>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  웹사이트를 저장하세요.
                </p>
              </div>
            </div>

            <form onSubmit={handleAdd} className="space-y-3">
              <div className="min-w-0">
                <label
                  htmlFor="bookmark-title"
                  className="mb-1.5 block text-[11px] font-semibold text-gray-600"
                >
                  북마크 이름
                </label>
                <input
                  id="bookmark-title"
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="예: 자주 사용하는 사이트"
                  required
                  className="ui-input h-10 w-full min-w-0 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3 text-xs font-medium text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:border-gray-400 focus:bg-white"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="bookmark-url"
                  className="mb-1.5 block text-[11px] font-semibold text-gray-600"
                >
                  웹사이트 주소
                </label>
                <input
                  id="bookmark-url"
                  type="text"
                  inputMode="url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com"
                  required
                  className="ui-input h-10 w-full min-w-0 rounded-xl border border-gray-200 bg-[#F9FAFB] px-3 text-xs font-medium text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:border-gray-400 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={isAdding || isLoading}
                className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
                  canAdd
                    ? 'bg-[#1E242B] text-white hover:bg-gray-800'
                    : 'bg-[#1E242B] text-white opacity-90 hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-[#F4F5F7] disabled:text-gray-400 disabled:opacity-100'
                }`}
              >
                {isAdding ? (
                  <LoaderCircle size={14} className="animate-spin" />
                ) : (
                  <Plus size={14} strokeWidth={2.5} />
                )}
                {isAdding ? '저장 중...' : '북마크 추가하기'}
              </button>
            </form>
          </section>
        </aside>

        {/* 오른쪽: 북마크 목록 */}
        <section className="min-w-0 rounded-2xl border border-gray-200/80 bg-white p-4">
          {/* 검색 */}
          <div className="mb-3">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="북마크 이름 또는 웹사이트 주소 검색"
                aria-label="북마크 검색"
                className="h-10 w-full rounded-xl border border-gray-200 bg-[#F9FAFB] pl-9 pr-9 text-xs font-medium text-gray-900 outline-none transition-colors placeholder:text-gray-400 focus:border-gray-400 focus:bg-white"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="검색어 지우기"
                  className="absolute right-2.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* 필터, 정렬, 보기 전환 */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                aria-pressed={activeFilter === 'all'}
                className={`relative flex items-center gap-1.5 py-2.5 text-xs transition-colors ${
                  activeFilter === 'all'
                    ? 'font-bold text-gray-900'
                    : 'font-medium text-gray-400 hover:text-gray-700'
                }`}
              >
                전체
                <span className="text-[11px] tabular-nums text-gray-400">
                  {bookmarks.length}
                </span>
                {activeFilter === 'all' && (
                  <span className="absolute inset-x-0 bottom-[-1px] h-[2px] rounded-full bg-[#1E242B]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveFilter('favorite')}
                aria-pressed={activeFilter === 'favorite'}
                className={`relative flex items-center gap-1.5 py-2.5 text-xs transition-colors ${
                  activeFilter === 'favorite'
                    ? 'font-bold text-gray-900'
                    : 'font-medium text-gray-400 hover:text-gray-700'
                }`}
              >
                <Star
                  size={12}
                  fill={activeFilter === 'favorite' ? 'currentColor' : 'none'}
                />
                즐겨찾기
                <span className="text-[11px] tabular-nums text-gray-400">
                  {favoriteCount}
                </span>
                {activeFilter === 'favorite' && (
                  <span className="absolute inset-x-0 bottom-[-1px] h-[2px] rounded-full bg-[#1E242B]" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 pb-1">
              <select
                value={sortType}
                onChange={(event) => setSortType(event.target.value)}
                aria-label="북마크 정렬"
                className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-[11px] font-medium text-gray-600 outline-none focus:border-gray-400"
              >
                <option value="recent">최근 추가순</option>
                <option value="oldest">오래된순</option>
                <option value="name">이름순</option>
              </select>

              <div className="flex items-center rounded-lg border border-gray-200 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="카드형 보기"
                  aria-pressed={viewMode === 'grid'}
                  title="카드형 보기"
                  className={`flex size-7 items-center justify-center rounded-md transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#1E242B] text-white'
                      : 'text-gray-500 hover:bg-[#F4F5F7]'
                  }`}
                >
                  <LayoutGrid size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="목록형 보기"
                  aria-pressed={viewMode === 'list'}
                  title="목록형 보기"
                  className={`flex size-7 items-center justify-center rounded-md transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#1E242B] text-white'
                      : 'text-gray-500 hover:bg-[#F4F5F7]'
                  }`}
                >
                  <List size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* 목록 */}
          {isLoading ? (
            <div className="flex min-h-[220px] items-center justify-center gap-2 text-xs text-gray-500">
              <LoaderCircle size={15} className="animate-spin" />
              북마크를 불러오는 중입니다.
            </div>
          ) : bookmarks.length === 0 ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
              <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-[#F4F5F7]">
                <Bookmark size={19} className="text-gray-400" />
              </div>
              <p className="text-xs font-bold text-gray-800">
                저장된 북마크가 없습니다.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                왼쪽에서 자주 사용하는 웹사이트를 추가해 보세요.
              </p>
            </div>
          ) : filteredBookmarks.length === 0 ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center text-center">
              <Search size={20} className="mb-3 text-gray-400" />
              <p className="text-xs font-bold text-gray-800">
                검색 결과가 없습니다.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                검색어나 필터를 변경해 보세요.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchText('');
                  setActiveFilter('all');
                }}
                className="mt-3 text-xs font-semibold text-gray-600 underline underline-offset-4 hover:text-gray-900"
              >
                검색 및 필터 초기화
              </button>
            </div>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] text-gray-500">
                  검색 결과{' '}
                  <span className="font-semibold tabular-nums text-gray-700">
                    {filteredBookmarks.length}개
                  </span>
                </p>
              </div>

              <ul
                className={
                  viewMode === 'grid'
                    ? 'grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2'
                    : 'flex min-w-0 flex-col'
                }
              >
                {filteredBookmarks.map(renderBookmark)}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}