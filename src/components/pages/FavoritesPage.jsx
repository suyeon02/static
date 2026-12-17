
import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  FileText,
  FolderKanban,
  Star,
  LoaderCircle,
  Globe,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getLocalizedErrorMessage } from '../../lib/userFacingError';
import ErrorAlert from '../common/ErrorAlert';

const BOOKMARK_FIELDS = 'id, title, url, is_favorite';

function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url || '';
  }
}

function BookmarkFavicon({ url }) {
  const [hasError, setHasError] = useState(false);

  let faviconUrl = '';

  try {
    const parsedUrl = new URL(url);
    faviconUrl = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(parsedUrl.origin)}&sz=64`;
  } catch {
    // 기본 아이콘 표시
  }

  if (hasError || !faviconUrl) {
    return <Globe size={18} className="text-[#777777]" />;
  }

  return (
    <img
      src={faviconUrl}
      alt=""
      className="size-5 object-contain"
      onError={() => setHasError(true)}
    />
  );
}

function FavoriteSection({
  title,
  count,
  icon: Icon,
  children,
  isEmpty,
  isLoading,
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-xl border border-black/[0.06] bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-black/[0.06] pb-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F5F5]">
            <Icon size={17} strokeWidth={1.7} className="text-[#555555]" />
          </div>

          <h2 className="truncate text-sm font-bold tracking-[-0.02em] text-[#292929]">
            {title}
          </h2>
        </div>

        <span className="shrink-0 rounded-md bg-[#F5F5F5] px-2 py-1 text-xs font-medium tabular-nums text-[#777777]">
          {count}
        </span>
      </div>

      {isLoading ? (
        <div className="flex min-h-[100px] items-center justify-center gap-2 text-xs text-[#888888]">
          <LoaderCircle size={15} className="animate-spin" />
          불러오는 중...
        </div>
      ) : isEmpty ? (
        <div className="flex min-h-[100px] flex-col items-center justify-center gap-2 text-center">
          <Icon size={21} strokeWidth={1.6} className="text-[#BBBBBB]" />
          <p className="text-xs leading-relaxed text-[#888888]">
            등록된 즐겨찾기가 없습니다.
          </p>
        </div>
      ) : (
        <ul className="flex min-w-0 flex-col gap-2">
          {children}
        </ul>
      )}
    </section>
  );
}

function FavoriteItem({
  title,
  subtitle,
  onOpen,
  onRemove,
  icon: Icon,
  isRemoving = false,
  isBookmark = false,
}) {
  return (
    <li className="group relative flex min-w-0 items-center gap-3 rounded-lg border border-black/[0.06] px-2 py-3 transition-colors hover:border-black/[0.14] hover:bg-[#FAFAFA]">
      <div className="pointer-events-none relative z-10 flex size-10 shrink-0 items-center justify-center rounded-lg border border-black/[0.05] bg-[#F7F7F7]">
        {isBookmark ? (
          <BookmarkFavicon url={subtitle} />
        ) : (
          <Icon size={18} strokeWidth={1.7} className="text-[#777777]" />
        )}
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="relative z-10 min-w-0 flex-1 cursor-pointer text-left outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#555555]"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#333333]">
          <span className="truncate">{title}</span>

          {isBookmark && (
            <ExternalLink
              size={12}
              className="shrink-0 text-[#999999]"
            />
          )}
        </span>

        <span
          className="mt-1 block truncate text-xs text-[#999999]"
          title={isBookmark ? subtitle : undefined}
        >
          {isBookmark ? getDomain(subtitle) : subtitle}
        </span>
      </button>

      <div className="relative z-10 flex shrink-0 items-center">
        <button
          type="button"
          onClick={onRemove}
          disabled={isRemoving}
          aria-label={`${title} 즐겨찾기 해제`}
          title="즐겨찾기 해제"
          className="flex size-8 items-center justify-center rounded-md text-[#B58A36] transition-colors hover:bg-[#FAF6EC] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isRemoving ? (
            <LoaderCircle size={15} className="animate-spin" />
          ) : (
            <Star size={15} fill="currentColor" />
          )}
        </button>
      </div>
    </li>
  );
}

export default function FavoritesPage({
  userId,
  notes = [],
  projects = [],
  isNotesLoading,
  isProjectsLoading,
  onSetNoteFavorite,
  onUpdateProject,
  onNavigate,
}) {
  const [bookmarks, setBookmarks] = useState([]);
  const [isBookmarksLoading, setIsBookmarksLoading] = useState(true);

  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [removingBookmarkId, setRemovingBookmarkId] = useState(null);
  const [removingNoteId, setRemovingNoteId] = useState(null);
  const [removingProjectId, setRemovingProjectId] = useState(null);

  const loadBookmarks = useCallback(async () => {
    setIsBookmarksLoading(true);
    setError('');
    setRetryAction(null);

    try {
      const { data, error: loadError } = await supabase
        .from('bookmarks')
        .select(BOOKMARK_FIELDS)
        .eq('user_id', userId)
        .eq('is_favorite', true)
        .order('created_at', { ascending: false });

      if (loadError) throw loadError;

      setBookmarks(data || []);
    } catch (loadError) {
      setError(
        `즐겨찾기 북마크를 불러오지 못했습니다. ${getLocalizedErrorMessage(
          loadError,
          '다시 시도해 주세요.',
        )}`,
      );
      setRetryAction(() => loadBookmarks);
    } finally {
      setIsBookmarksLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    let isCurrent = true;

    const fetchBookmarks = async () => {
      setIsBookmarksLoading(true);
      setError('');
      setRetryAction(null);

      try {
        const { data, error: loadError } = await supabase
          .from('bookmarks')
          .select(BOOKMARK_FIELDS)
          .eq('user_id', userId)
          .eq('is_favorite', true)
          .order('created_at', { ascending: false });

        if (!isCurrent) return;

        if (loadError) throw loadError;

        setBookmarks(data || []);
      } catch (loadError) {
        if (!isCurrent) return;

        setError(
          `즐겨찾기 북마크를 불러오지 못했습니다. ${getLocalizedErrorMessage(
            loadError,
            '다시 시도해 주세요.',
          )}`,
        );

        setRetryAction(() => () => {
          setLoadAttempt((attempt) => attempt + 1);
        });
      } finally {
        if (isCurrent) {
          setIsBookmarksLoading(false);
        }
      }
    };

    void fetchBookmarks();

    return () => {
      isCurrent = false;
    };
  }, [userId, loadAttempt]);

  const handleActionError = (message, action) => {
    setError(message);
    setRetryAction(() => action);
  };

  const removeBookmarkFavorite = async (bookmark) => {
    if (removingBookmarkId) return;

    setRemovingBookmarkId(bookmark.id);
    setError('');
    setRetryAction(null);

    try {
      const { error: updateError } = await supabase
        .from('bookmarks')
        .update({ is_favorite: false })
        .eq('id', bookmark.id)
        .eq('user_id', userId);

      if (updateError) throw updateError;

      setBookmarks((current) =>
        current.filter((item) => item.id !== bookmark.id),
      );
    } catch (updateError) {
      handleActionError(
        `북마크 즐겨찾기를 수정하지 못했습니다. ${getLocalizedErrorMessage(
          updateError,
          '다시 시도해 주세요.',
        )}`,
        () => removeBookmarkFavorite(bookmark),
      );
    } finally {
      setRemovingBookmarkId(null);
    }
  };

  const removeNoteFavorite = async (id) => {
    if (removingNoteId) return;

    setRemovingNoteId(id);
    setError('');
    setRetryAction(null);

    try {
      await onSetNoteFavorite(id, false);
    } catch (updateError) {
      handleActionError(
        `노트 즐겨찾기를 수정하지 못했습니다. ${getLocalizedErrorMessage(
          updateError,
          '다시 시도해 주세요.',
        )}`,
        () => removeNoteFavorite(id),
      );
    } finally {
      setRemovingNoteId(null);
    }
  };

  const removeProjectFavorite = async (id) => {
    if (removingProjectId) return;

    setRemovingProjectId(id);
    setError('');
    setRetryAction(null);

    try {
      await onUpdateProject(id, { is_favorite: false });
    } catch (updateError) {
      handleActionError(
        `프로젝트 즐겨찾기를 수정하지 못했습니다. ${getLocalizedErrorMessage(
          updateError,
          '다시 시도해 주세요.',
        )}`,
        () => removeProjectFavorite(id),
      );
    } finally {
      setRemovingProjectId(null);
    }
  };

  const handleRetry = () => {
    if (!retryAction) return;

    const retry = retryAction;
    setRetryAction(null);
    void retry();
  };

  const favoriteNotes = notes.filter((note) => note.isFavorite);
  const favoriteProjects = projects.filter(
    (project) => project.isFavorite,
  );

  return (
    <div className="w-full min-w-0 space-y-4">
      {error && (
        <ErrorAlert
          message={error}
          onRetry={retryAction ? handleRetry : undefined}
        />
      )}

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        <FavoriteSection
          title="NOTES"
          count={favoriteNotes.length}
          icon={FileText}
          isLoading={isNotesLoading}
          isEmpty={favoriteNotes.length === 0}
        >
          {favoriteNotes.map((note) => (
            <FavoriteItem
              key={note.id}
              title={note.title}
              subtitle={note.updatedAt}
              icon={FileText}
              onOpen={() => onNavigate('notes')}
              onRemove={() => void removeNoteFavorite(note.id)}
              isRemoving={removingNoteId === note.id}
            />
          ))}
        </FavoriteSection>

        <FavoriteSection
          title="PROJECTS"
          count={favoriteProjects.length}
          icon={FolderKanban}
          isLoading={isProjectsLoading}
          isEmpty={favoriteProjects.length === 0}
        >
          {favoriteProjects.map((project) => (
            <FavoriteItem
              key={project.id}
              title={project.title}
              subtitle={[project.tag, project.status]
                .filter(Boolean)
                .join(' · ')}
              icon={FolderKanban}
              onOpen={() => onNavigate('projects')}
              onRemove={() => void removeProjectFavorite(project.id)}
              isRemoving={removingProjectId === project.id}
            />
          ))}
        </FavoriteSection>

        <FavoriteSection
          title="BOOKMARKS"
          count={bookmarks.length}
          icon={Bookmark}
          isLoading={isBookmarksLoading}
          isEmpty={bookmarks.length === 0}
        >
          {bookmarks.map((bookmark) => (
            <FavoriteItem
              key={bookmark.id}
              title={bookmark.title}
              subtitle={bookmark.url}
              icon={Bookmark}
              isBookmark
              onOpen={() => onNavigate('bookmarks')}
              onRemove={() => void removeBookmarkFavorite(bookmark)}
              isRemoving={removingBookmarkId === bookmark.id}
            />
          ))}
        </FavoriteSection>
      </div>
    </div>
  );
}
