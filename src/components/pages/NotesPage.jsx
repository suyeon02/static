
import React, { useEffect, useState } from 'react';
import {
  Bold, Check, Edit3, Eraser, Eye, FileText, Folder, FolderPlus,
  Highlighter, List, ListOrdered, Pencil, Plus, Search, Star,
  Trash2, X, ChevronRight, PanelLeft, ArrowLeft,
} from 'lucide-react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import ErrorAlert from '../common/ErrorAlert';
import normalizeTags from '../../lib/normalizeTags';

const UNFILED = 'unfiled';

const TEXT_COLORS = [
  { label: '기본 검정', value: '#111827' },
  { label: '오렌지', value: '#ff7a30' },
  { label: '레드', value: '#e5484d' },
  { label: '블루', value: '#2563eb' },
  { label: '그린', value: '#16a34a' },
];

const HIGHLIGHT_COLORS = [
  { label: '옐로우', value: '#fef08a' },
  { label: '소프트 오렌지', value: '#ffedd5' },
  { label: '민트', value: '#d1fae5' },
  { label: '핑크', value: '#fce7f3' },
];

const HTML_TAG_RE = /<\/?[a-z][\s\S]*>/i;
const buttonBase =
  'inline-flex shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40';

function escapeHTML(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toEditorHTML(content) {
  const value = String(content || '');
  if (!value) return '';
  if (HTML_TAG_RE.test(value)) return value;

  return value
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => (line ? `<p>${escapeHTML(line)}</p>` : '<p></p>'))
    .join('');
}

function stripHTML(content) {
  return String(content || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function RichNoteEditor({ note, onChange }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
    ],
    content: toEditorHTML(note.content),
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  useEffect(() => {
    if (!editor) return;
    const nextHTML = toEditorHTML(note.content);
    if (nextHTML !== editor.getHTML()) {
      editor.commands.setContent(nextHTML, false);
    }
  }, [note.content, editor]);

  if (!editor) return null;

  const toolbarButton = (active) =>
    `${buttonBase} size-8 border ${
      active
        ? 'border-[#1E242B] bg-[#1E242B] text-white'
        : 'border-transparent bg-transparent text-gray-500 hover:border-gray-200 hover:bg-gray-100 hover:text-gray-900'
    }`;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 border-b border-gray-100 pb-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={toolbarButton(editor.isActive('bold'))}
            title="굵게"
            aria-label="굵게"
          >
            <Bold size={14} />
          </button>

          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={toolbarButton(editor.isActive('bulletList'))}
            title="글머리 목록"
            aria-label="글머리 목록"
          >
            <List size={15} />
          </button>

          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={toolbarButton(editor.isActive('orderedList'))}
            title="숫자 목록"
            aria-label="숫자 목록"
          >
            <ListOrdered size={15} />
          </button>
        </div>

        <div className="hidden h-5 w-px bg-gray-200 sm:block" />

        <div className="flex items-center gap-1.5" role="group" aria-label="글자 색상 선택">
          <span className="px-1 text-xs font-bold text-gray-500" title="글자 색상">A</span>

          {TEXT_COLORS.map((color) => {
            const isActive = editor.isActive('textStyle', {
              color: color.value,
            });

            return (
              <button
                key={color.value}
                type="button"
                onClick={() =>
                  color.value === '#111827'
                    ? editor.chain().focus().unsetColor().run()
                    : editor.chain().focus().setColor(color.value).run()
                }
                title={`글자색: ${color.label}`}
                aria-label={`글자색 ${color.label}`}
                className={`size-5 rounded-full border transition-transform ${
                  isActive
                    ? 'scale-110 border-[#1E242B] ring-2 ring-[#1E242B] ring-offset-1'
                    : 'border-gray-300 hover:scale-110'
                }`}
                style={{ backgroundColor: color.value }}
              />
            );
          })}
        </div>

        <div className="hidden h-5 w-px bg-gray-200 sm:block" />

        <div className="flex items-center gap-1.5" role="group" aria-label="형광펜 색상 선택">
          <Highlighter size={14} className="mx-0.5 text-gray-500" aria-hidden="true" />

          {HIGHLIGHT_COLORS.map((highlight) => {
            const isActive = editor.isActive('highlight', {
              color: highlight.value,
            });

            return (
              <button
                key={highlight.value}
                type="button"
                onClick={() =>
                  editor.chain().focus().toggleHighlight({
                    color: highlight.value,
                  }).run()
                }
                title={`형광펜: ${highlight.label}`}
                aria-label={`형광펜 ${highlight.label}`}
                className={`size-5 rounded-md border transition-transform ${
                  isActive
                    ? 'scale-110 border-[#1E242B] ring-2 ring-[#1E242B] ring-offset-1'
                    : 'border-gray-300 hover:scale-110'
                }`}
                style={{ backgroundColor: highlight.value }}
              />
            );
          })}

          <button
            type="button"
            onClick={() => editor.chain().focus().unsetHighlight().run()}
            className={`${buttonBase} size-7 text-gray-500 hover:bg-gray-100 hover:text-gray-900`}
            title="형광펜 지우기"
            aria-label="형광펜 지우기"
          >
            <Eraser size={13} />
          </button>
        </div>
      </div>

      <div className="tiptap-editor-wrapper ui-input min-h-0 flex-1 overflow-y-auto rounded-xl border border-gray-200 bg-[#F9FAFB] px-4 py-3.5 text-sm leading-7 text-gray-800 transition-colors focus-within:border-gray-400 focus-within:bg-white sm:px-5 sm:py-4">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

export default function NotesPage({
  notes,
  folders,
  onCreateNote,
  onUpdateNote,
  onSetNoteFavorite,
  onDeleteNote,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  isLoading,
  isFoldersLoading,
  foldersError,
  onRetryFolders,
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [selectedTag, setSelectedTag] = useState(null);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [newTag, setNewTag] = useState('');

  const [isPreview, setIsPreview] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [folderSearchQuery, setFolderSearchQuery] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [renamingFolderId, setRenamingFolderId] = useState(null);
  const [renamingFolderName, setRenamingFolderName] = useState('');
  const [isRenamingFolder, setIsRenamingFolder] = useState(false);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);
  const [mobileView, setMobileView] = useState('list');
  const [showMobileFolders, setShowMobileFolders] = useState(false);

  const activeNote = selectedId
    ? notes.find((note) => note.id === selectedId)
    : null;

  const folderNotes =
    selectedFolder === UNFILED
      ? notes.filter((note) => !note.folderId)
      : selectedFolder
        ? notes.filter((note) => note.folderId === selectedFolder)
        : notes;

  const availableTags = [
    ...new Set([
      ...folderNotes.flatMap((note) => note.tags || []),
      ...(selectedTag ? [selectedTag] : []),
    ]),
  ].sort((a, b) => a.localeCompare(b));

  const visibleNotes = folderNotes.filter((note) => {
    if (onlyFavorites && !note.isFavorite) return false;
    if (selectedTag && !(note.tags || []).includes(selectedTag)) return false;

    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;

    return (
      String(note.title || '').toLowerCase().includes(query) ||
      stripHTML(note.content).toLowerCase().includes(query) ||
      (note.tags || []).join(' ').toLowerCase().includes(query)
    );
  });

  const activeFolderId =
    selectedFolder && selectedFolder !== UNFILED ? selectedFolder : null;

  const selectedFolderName =
    selectedFolder === UNFILED
      ? '미분류'
      : folders.find((folder) => folder.id === selectedFolder)?.name || '전체 노트';

  const unfiledCount = notes.filter((note) => !note.folderId).length;
  const favoriteCount = notes.filter((note) => note.isFavorite).length;

  const getFolderCount = (folderId) =>
    notes.filter((note) => note.folderId === folderId).length;

  const filteredFolders = folders.filter((folder) =>
    folder.name.toLowerCase().includes(folderSearchQuery.trim().toLowerCase()),
  );

  const handleCreateNote = async () => {
    try {
      const newNote = await onCreateNote({
        title: `untitled_${notes.length + 1}`,
        content: '<p>Start writing your note here...</p>',
        folderId: activeFolderId,
      });

      if (!newNote?.id) return;

      setSelectedId(newNote.id);
      setSelectedTag(null);
      setOnlyFavorites(false);
      setSearchQuery('');
      setIsPreview(false);
      setShowMobileFolders(false);
      setMobileView('editor');
    } catch {
      // 저장 훅에서 오류를 표시합니다.
    }
  };

  const handleCreateFolder = async (event) => {
    event.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;

    try {
      const folder = await onCreateFolder(name);
      setNewFolderName('');
      setShowFolderForm(false);

      if (folder?.id) {
        setSelectedFolder(folder.id);
        setSelectedTag(null);
        setSelectedId(null);
        setShowMobileFolders(false);
        setMobileView('list');
      }
    } catch {
      // 저장 훅에서 오류를 표시합니다.
    }
  };

  const handleRenameFolder = async (event) => {
    event.preventDefault();
    const name = renamingFolderName.trim();
    if (!name || !renamingFolderId) return;

    setIsRenamingFolder(true);

    try {
      await onRenameFolder(renamingFolderId, name);
      setRenamingFolderId(null);
      setRenamingFolderName('');
    } catch (error) {
      console.error('폴더 이름 변경 실패:', error);
    } finally {
      setIsRenamingFolder(false);
    }
  };

  const handleDeleteFolder = async () => {
    if (isDeletingFolder) return;

    const folder = folders.find((item) => item.id === selectedFolder);
    if (!folder) return;

    if (!window.confirm(`"${folder.name}" 폴더를 삭제할까요?`)) return;

    setIsDeletingFolder(true);

    try {
      await onDeleteFolder(folder.id);
      setSelectedFolder(null);
      setSelectedTag(null);
      setSelectedId(null);
      setShowMobileFolders(false);
    } catch (error) {
      console.error('폴더 삭제 실패:', error);
    } finally {
      setIsDeletingFolder(false);
    }
  };

  const handleUpdate = (field, value) => {
    if (activeNote) onUpdateNote(activeNote.id, { [field]: value });
  };

  const handleToggleFavorite = async (note) => {
    try {
      await onSetNoteFavorite(note.id, !note.isFavorite);
    } catch {
      // 저장 훅에서 오류를 표시합니다.
    }
  };

  const commitNewTag = (rawValue) => {
    if (!activeNote) return;

    const parsed = normalizeTags(
      String(rawValue || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    );

    if (!parsed.length) return;

    handleUpdate('tags', normalizeTags([...(activeNote.tags || []), ...parsed]));
    setNewTag('');
  };

  const handleAddTag = (event) => {
    event.preventDefault();
    commitNewTag(newTag);
  };

  const handleTagInputChange = (event) => {
    const value = event.target.value;

    if (value.includes(',')) {
      commitNewTag(value);
      return;
    }

    setNewTag(value);
  };

  const handleRemoveTag = (tagToRemove) => {
    if (!activeNote) return;

    handleUpdate(
      'tags',
      (activeNote.tags || []).filter((tag) => tag !== tagToRemove),
    );
  };

  const handleDelete = async (note) => {
    try {
      await onDeleteNote(note);

      if (selectedId === note.id) {
        setSelectedId(null);
        setMobileView('list');
      }
    } catch {
      // 저장 훅에서 오류를 표시합니다.
    }
  };

  const selectNote = (note) => {
    setSelectedId(note.id);
    setIsPreview(true);
    setNewTag('');
    setShowMobileFolders(false);
    setMobileView('editor');
  };

  const selectFolder = (folderId) => {
    setSelectedFolder(folderId);
    setSelectedTag(null);
    setSelectedId(null);
    setMobileView('list');
    setShowMobileFolders(false);
  };

  const renderFolderButton = (id, label, count, icon) => {
    const isActive = selectedFolder === id;

    return (
      <button
        type="button"
        onClick={() => selectFolder(id)}
        aria-pressed={isActive}
        className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
          isActive
            ? 'bg-[#1E242B] font-semibold text-white'
            : 'font-medium text-gray-600 hover:bg-[#F4F5F7] hover:text-gray-900'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          {icon}
          <span className="truncate">{label}</span>
        </span>
        <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] tabular-nums ${
          isActive ? 'bg-white/15 text-white' : 'bg-[#F4F5F7] text-gray-500'
        }`}>
          {count}
        </span>
      </button>
    );
  };

  const renderEditor = () => {
    if (!activeNote) {
      return (
        <div className="flex h-full min-h-0 flex-col items-center justify-center px-6 text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-[#F4F5F7] text-gray-400">
            <FileText size={21} />
          </div>
          <p className="text-sm font-semibold text-gray-800">노트를 선택해 주세요.</p>
          <p className="mt-1 text-xs leading-5 text-gray-400">
            카테고리와 목록에서 노트를 선택하거나 새 노트를 만들어 보세요.
          </p>
          <button
            type="button"
            onClick={handleCreateNote}
            disabled={isLoading || isFoldersLoading}
            className={`${buttonBase} mt-5 h-9 gap-1.5 rounded-xl bg-[#1E242B] px-4 text-xs font-medium text-white hover:bg-gray-800`}
          >
            <Plus size={14} />
            새 노트 추가
          </button>
        </div>
      );
    }

    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-gray-100 px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`${buttonBase} -ml-1.5 h-8 gap-1 px-2 text-xs text-gray-500 hover:bg-gray-100 lg:hidden`}
              aria-label="목록으로 돌아가기"
            >
              <ArrowLeft size={14} />
              <span>목록</span>
            </button>

            <div className="flex min-w-0 items-center gap-1.5 rounded-lg border border-gray-200 bg-[#F9FAFB] px-2.5 py-1.5">
              <Folder size={13} className="shrink-0 text-gray-400" />
              <select
                value={activeNote.folderId || ''}
                onChange={(event) => handleUpdate('folderId', event.target.value || null)}
                disabled={isFoldersLoading}
                className="max-w-[140px] truncate bg-transparent text-xs font-medium text-gray-700 outline-none sm:max-w-[220px]"
                aria-label="노트 폴더 이동"
              >
                <option value="">미분류</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>{folder.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPreview(!isPreview)}
              className={`${buttonBase} h-8 gap-1.5 border px-2.5 text-xs font-medium ${
                isPreview
                  ? 'border-[#1E242B] bg-[#1E242B] text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-[#F9FAFB] hover:text-gray-900'
              }`}
              title={isPreview ? '편집 모드로 전환' : '미리보기 모드로 전환'}
            >
              {isPreview ? <Edit3 size={13} /> : <Eye size={13} />}
              <span>{isPreview ? '편집' : '미리보기'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFavorite(activeNote)}
              className={`${buttonBase} size-8 border ${
                activeNote.isFavorite
                  ? 'border-amber-200 bg-amber-50 text-amber-500'
                  : 'border-gray-200 bg-white text-gray-400 hover:bg-[#F9FAFB] hover:text-amber-500'
              }`}
              title={activeNote.isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
              aria-label="즐겨찾기"
            >
              <Star size={14} fill={activeNote.isFavorite ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={() => void handleDelete(activeNote)}
              className={`${buttonBase} size-8 border border-gray-200 bg-white text-gray-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600`}
              title="노트 삭제"
              aria-label="노트 삭제"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-4 sm:px-5 sm:py-5">
          <input
            type="text"
            value={activeNote.title || ''}
            onChange={(event) => handleUpdate('title', event.target.value)}
            className="mb-3 w-full shrink-0 border-b border-gray-200/80 bg-transparent pb-3 text-lg font-bold tracking-tight text-gray-900 outline-none placeholder:text-gray-300 focus:border-gray-400 sm:text-xl"
            placeholder="제목 없는 노트"
            aria-label="노트 제목"
          />

          <div className="mb-4 flex shrink-0 flex-wrap items-center gap-1.5">
            {(activeNote.tags || []).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md bg-[#F4F5F7] px-2.5 py-1 text-[11px] font-medium text-gray-600"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="text-gray-400 hover:text-gray-800"
                  aria-label={`${tag} 태그 삭제`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}

            <form onSubmit={handleAddTag} className="flex items-center gap-1">
              <input
                value={newTag}
                onChange={handleTagInputChange}
                placeholder="+ 태그 (쉼표로 구분)"
                className="h-7 w-32 rounded-lg border border-gray-200 bg-[#F9FAFB] px-2.5 text-xs text-gray-700 outline-none focus:border-gray-400 focus:bg-white sm:w-36"
                aria-label="새 태그"
              />
              <button
                type="submit"
                disabled={!newTag.trim()}
                className={`${buttonBase} size-7 text-gray-400 hover:bg-gray-100 hover:text-gray-900`}
                aria-label="태그 추가"
              >
                <Plus size={13} />
              </button>
            </form>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden">
            {isPreview ? (
              <div
                className="tiptap-editor-wrapper h-full min-h-0 overflow-y-auto break-words rounded-xl border border-gray-200 bg-[#F9FAFB] px-4 py-3.5 text-sm leading-7 text-gray-800 sm:px-5 sm:py-4"
                dangerouslySetInnerHTML={{ __html: toEditorHTML(activeNote.content) }}
              />
            ) : (
              <RichNoteEditor
                key={activeNote.id}
                note={activeNote}
                onChange={(html) => handleUpdate('content', html)}
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden">
      <div className="shrink-0">
        <ErrorAlert message={foldersError} onRetry={onRetryFolders} />
      </div>

      <div className="mb-2.5 flex shrink-0 items-center justify-between lg:hidden">
        <button
          type="button"
          onClick={() => setShowMobileFolders(!showMobileFolders)}
          aria-expanded={showMobileFolders}
          className={`${buttonBase} h-9 gap-2 rounded-xl border border-gray-200/80 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-[#F9FAFB]`}
        >
          <PanelLeft size={14} />
          <span className="max-w-[160px] truncate">{selectedFolderName}</span>
          <ChevronRight
            size={13}
            className={`transition-transform ${showMobileFolders ? 'rotate-90' : ''}`}
          />
        </button>
      </div>

      {/* h-full 제거: 부모 flex 영역의 남은 높이를 사용 */}
      <div className="relative grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden lg:grid-cols-[220px_290px_minmax(0,1fr)] xl:grid-cols-[235px_305px_minmax(0,1fr)]">
        <aside
          className={`${
            showMobileFolders ? 'flex' : 'hidden'
          } absolute inset-0 z-30 flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white p-4 shadow-lg lg:relative lg:inset-auto lg:z-auto lg:flex lg:min-h-0 lg:shadow-none`}
        >
          <div className="mb-3 flex shrink-0 items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-[#F4F5F7] text-gray-600">
                <FolderPlus size={14} />
              </span>
              <h2 className="text-sm font-bold tracking-tight text-gray-900">폴더 관리</h2>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowFolderForm(!showFolderForm)}
                className={`${buttonBase} size-8 text-gray-400 hover:bg-[#F4F5F7] hover:text-gray-900`}
                title="새 폴더 추가"
                aria-label="폴더 추가"
              >
                <Plus size={15} />
              </button>

              <button
                type="button"
                onClick={() => setShowMobileFolders(false)}
                className={`${buttonBase} size-8 text-gray-400 hover:bg-[#F4F5F7] hover:text-gray-900 lg:hidden`}
                aria-label="폴더 패널 닫기"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {showFolderForm && (
            <form onSubmit={handleCreateFolder} className="mb-3 flex shrink-0 gap-1.5">
              <input
                autoFocus
                value={newFolderName}
                onChange={(event) => setNewFolderName(event.target.value)}
                placeholder="새 폴더 이름"
                className="h-9 min-w-0 flex-1 rounded-xl border border-gray-200 bg-[#F9FAFB] px-2.5 text-xs text-gray-800 outline-none focus:border-gray-400 focus:bg-white"
              />
              <button
                type="submit"
                disabled={!newFolderName.trim()}
                className={`${buttonBase} size-9 rounded-xl bg-[#1E242B] text-white hover:bg-gray-800`}
                aria-label="폴더 저장"
              >
                <Check size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFolderForm(false);
                  setNewFolderName('');
                }}
                className={`${buttonBase} size-9 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-800`}
                aria-label="폴더 추가 취소"
              >
                <X size={14} />
              </button>
            </form>
          )}

          <div className="shrink-0 space-y-1">
            {renderFolderButton(null, '전체 노트', notes.length, <FileText size={14} className="shrink-0" />)}
            {renderFolderButton(UNFILED, '미분류', unfiledCount, <Folder size={14} className="shrink-0" />)}
          </div>

          <div className="my-3 shrink-0 border-t border-gray-100" />

          <div className="mb-2 flex shrink-0 items-center justify-between px-1">
            <span className="text-[11px] font-semibold text-gray-500">내 폴더</span>
            <span className="text-[11px] font-medium tabular-nums text-gray-400">
              {folders.length}개
            </span>
          </div>

          {folders.length > 0 && (
            <div className="relative mb-2.5 shrink-0">
              <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={folderSearchQuery}
                onChange={(event) => setFolderSearchQuery(event.target.value)}
                placeholder="폴더 검색..."
                className="h-9 w-full rounded-xl border border-gray-200 bg-[#F9FAFB] pl-8 pr-7 text-xs text-gray-700 outline-none focus:border-gray-400 focus:bg-white"
                aria-label="폴더 검색"
              />
              {folderSearchQuery && (
                <button
                  type="button"
                  onClick={() => setFolderSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  aria-label="폴더 검색어 지우기"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          )}

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-0.5">
            {filteredFolders.map((folder) => {
              const isActive = selectedFolder === folder.id;
              const count = getFolderCount(folder.id);

              return (
                <div
                  key={folder.id}
                  className={`group flex items-center gap-1 rounded-xl p-1 transition-colors ${
                    isActive ? 'bg-[#1E242B]' : 'hover:bg-[#F4F5F7]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectFolder(folder.id)}
                    aria-pressed={isActive}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-2 text-left"
                  >
                    <Folder size={13} className={`shrink-0 ${isActive ? 'text-white' : 'text-gray-500'}`} />
                    <span className={`min-w-0 flex-1 truncate text-xs ${
                      isActive ? 'font-semibold text-white' : 'font-medium text-gray-600'
                    }`}>
                      {folder.name}
                    </span>
                    <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                      isActive ? 'bg-white/15 text-white' : 'bg-[#F4F5F7] text-gray-500'
                    }`}>
                      {count}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRenamingFolderId(folder.id);
                      setRenamingFolderName(folder.name);
                    }}
                    className={`${buttonBase} size-[22px] shrink-0 rounded-md ${
                      isActive
                        ? 'text-white/70 hover:bg-white/15 hover:text-white'
                        : 'text-gray-400 hover:bg-white hover:text-gray-900'
                    }`}
                    title="폴더 이름 변경"
                    aria-label={`${folder.name} 이름 변경`}
                  >
                    <Pencil size={11} />
                  </button>
                </div>
              );
            })}

            {filteredFolders.length === 0 && (
              <p className="px-2 py-4 text-center text-xs text-gray-400">
                {folderSearchQuery.trim() ? '검색된 폴더가 없습니다.' : '폴더가 없습니다.'}
              </p>
            )}
          </div>

          {renamingFolderId && (
            <form onSubmit={handleRenameFolder} className="mt-2.5 shrink-0 border-t border-gray-100 pt-2.5">
              <p className="mb-1.5 text-[11px] font-semibold text-gray-700">폴더 이름 변경</p>
              <input
                autoFocus
                value={renamingFolderName}
                onChange={(event) => setRenamingFolderName(event.target.value)}
                disabled={isRenamingFolder}
                className="mb-2 h-9 w-full rounded-xl border border-gray-200 bg-[#F9FAFB] px-2.5 text-xs text-gray-800 outline-none focus:border-gray-400 focus:bg-white"
              />
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  disabled={isRenamingFolder || !renamingFolderName.trim()}
                  className={`${buttonBase} h-8 flex-1 rounded-xl bg-[#1E242B] text-xs font-medium text-white hover:bg-gray-800`}
                >
                  저장
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingFolderId(null);
                    setRenamingFolderName('');
                  }}
                  className={`${buttonBase} h-8 flex-1 rounded-xl border border-gray-200 bg-white text-xs text-gray-600 hover:bg-[#F9FAFB]`}
                >
                  취소
                </button>
              </div>
            </form>
          )}

          {selectedFolder && selectedFolder !== UNFILED && (
            <button
              type="button"
              onClick={handleDeleteFolder}
              disabled={isDeletingFolder || isFoldersLoading}
              className={`${buttonBase} mt-2.5 h-9 w-full shrink-0 justify-start gap-1.5 rounded-xl px-3 text-xs text-gray-500 hover:bg-red-50 hover:text-red-600`}
            >
              <Trash2 size={13} />
              선택한 폴더 삭제
            </button>
          )}
        </aside>

        <section
          className={`${
            mobileView === 'list' ? 'flex' : 'hidden'
          } min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white lg:flex`}
        >
          <div className="shrink-0 border-b border-gray-100 p-4">
            <div className="mb-3 flex min-w-0 items-center justify-between gap-2">
              <div className="flex min-w-0 items-baseline gap-2">
                <h2 className="truncate text-sm font-bold text-gray-900">{selectedFolderName}</h2>
                <span className="shrink-0 text-xs font-medium tabular-nums text-gray-400">
                  {visibleNotes.length}개
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOnlyFavorites(!onlyFavorites)}
                  aria-pressed={onlyFavorites}
                  className={`${buttonBase} h-8 gap-1 border px-2.5 text-xs font-medium ${
                    onlyFavorites
                      ? 'border-amber-200 bg-amber-50 text-amber-600'
                      : 'border-gray-200 bg-white text-gray-500 hover:bg-[#F9FAFB]'
                  }`}
                  title="즐겨찾기 노트만 보기"
                >
                  <Star size={12} fill={onlyFavorites ? 'currentColor' : 'none'} />
                  <span className="tabular-nums">{favoriteCount}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCreateNote}
                  disabled={isLoading || isFoldersLoading}
                  className={`${buttonBase} h-8 gap-1 bg-[#1E242B] px-3 text-xs font-medium text-white hover:bg-gray-800`}
                >
                  <Plus size={13} />
                  새 노트
                </button>
              </div>
            </div>

            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="제목, 본문, 태그 검색..."
                aria-label="노트 검색"
                className="h-9 w-full rounded-xl border border-gray-200 bg-[#F9FAFB] pl-9 pr-3 text-xs text-gray-800 outline-none focus:border-gray-400 focus:bg-white"
              />
            </div>
          </div>

          {availableTags.length > 0 && (
            <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-gray-100 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  !selectedTag ? 'bg-[#1E242B] text-white' : 'bg-[#F4F5F7] text-gray-600 hover:bg-gray-200/70'
                }`}
              >
                전체
              </button>

              {availableTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    selectedTag === tag ? 'bg-[#1E242B] text-white' : 'bg-[#F4F5F7] text-gray-600 hover:bg-gray-200/70'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5">
            {isLoading ? (
              <div className="flex min-h-[240px] items-center justify-center text-xs text-gray-400">
                노트를 불러오는 중...
              </div>
            ) : visibleNotes.length === 0 ? (
              <div className="flex min-h-[280px] flex-col items-center justify-center px-5 text-center">
                <div className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-[#F4F5F7] text-gray-400">
                  <FileText size={18} />
                </div>
                <p className="text-xs font-semibold text-gray-700">
                  {searchQuery.trim() || onlyFavorites || selectedTag
                    ? '조건에 맞는 노트가 없습니다.'
                    : '노트가 없습니다.'}
                </p>
                <p className="mt-1 text-[11px] text-gray-400">
                  {searchQuery.trim() || onlyFavorites || selectedTag
                    ? '검색어나 필터를 초기화해 보세요.'
                    : '새 노트를 만들어 기록을 시작해 보세요.'}
                </p>

                {(searchQuery.trim() || onlyFavorites || selectedTag) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setOnlyFavorites(false);
                      setSelectedTag(null);
                    }}
                    className={`${buttonBase} mt-3 h-8 border border-gray-200 bg-white px-3 text-xs font-medium text-gray-600 hover:bg-[#F9FAFB]`}
                  >
                    필터 초기화
                  </button>
                )}
              </div>
            ) : (
              <ul className="space-y-1.5">
                {visibleNotes.map((note) => {
                  const isActive = selectedId === note.id;
                  const preview = stripHTML(note.content);
                  const folderLabel = note.folderId
                    ? folders.find((folder) => folder.id === note.folderId)?.name || '폴더'
                    : '미분류';

                  return (
                    <li key={note.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => selectNote(note)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            selectNote(note);
                          }
                        }}
                        aria-pressed={isActive}
                        className={`group cursor-pointer rounded-xl border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E242B] ${
                          isActive
                            ? 'border-[#1E242B] bg-[#F4F5F7]'
                            : 'border-gray-200/80 bg-white hover:border-gray-300 hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="min-w-0 flex-1 truncate text-xs font-bold text-gray-900">
                            {note.title || '제목 없는 노트'}
                          </span>

                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleToggleFavorite(note);
                            }}
                            className={`${buttonBase} size-6 shrink-0 ${
                              note.isFavorite
                                ? 'text-amber-500'
                                : 'text-gray-300 opacity-100 hover:text-amber-500 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100'
                            }`}
                            aria-label={note.isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                          >
                            <Star size={12} fill={note.isFavorite ? 'currentColor' : 'none'} />
                          </button>
                        </div>

                        <p className="mb-2 truncate text-[11px] leading-5 text-gray-500">
                          {preview || '내용이 없는 노트입니다.'}
                        </p>

                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex max-w-[110px] shrink-0 items-center gap-1 truncate rounded-md bg-[#F4F5F7] px-2 py-0.5 text-[10px] font-medium text-gray-500">
                            <Folder size={10} className="shrink-0" />
                            <span className="truncate">{folderLabel}</span>
                          </span>

                          <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                            {(note.tags || []).slice(0, 2).map((tag) => (
                              <span key={tag} className="truncate text-[10px] font-medium text-gray-400">
                                #{tag}
                              </span>
                            ))}
                            {(note.tags || []).length > 2 && (
                              <span className="shrink-0 text-[10px] text-gray-400">
                                +{note.tags.length - 2}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section
          className={`${
            mobileView === 'editor' ? 'flex' : 'hidden'
          } min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200/80 bg-white lg:flex`}
        >
          {renderEditor()}
        </section>
      </div>
    </div>
  );
}
