
import React, { useState } from 'react';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import CalendarWidget from './components/widgets/CalendarWidget';
import ScheduleWidget from './components/widgets/ScheduleWidget';
import TodoWidget from './components/widgets/TodoWidget';
import AiToolsWidget from './components/widgets/AiToolsWidget';
import MemoWidget from './components/widgets/MemoWidget';
import WeatherWidget from './components/widgets/WeatherWidget';
import NotesPage from './components/pages/NotesPage';
import QuickMemoPage from './components/pages/QuickMemoPage';
import ProjectsPage from './components/pages/ProjectsPage';
import SchedulePage from './components/pages/SchedulePage';
import BookmarksPage from './components/pages/BookmarksPage';
import FavoritesPage from './components/pages/FavoritesPage';
import FilesPage from './components/pages/FilesPage';
import BackupPage from './components/pages/BackupPage';
import TrashPage from './components/pages/TrashPage';
import AiToolsPage from './components/pages/AiToolsPage';
import MailPage from './components/pages/MailPage';
import ServiceLimitsPage from './components/pages/ServiceLimitsPage';
import ErrorAlert from './components/common/ErrorAlert';
import AuthPage from './components/AuthPage';
import { useAuth } from './contexts/AuthContext';
import useNotes from './hooks/useNotes';
import useTasks from './hooks/useTasks';
import useScheduleEvents from './hooks/useScheduleEvents';
import useProjects from './hooks/useProjects';
import useUnifiedSearch from './hooks/useUnifiedSearch';
import useTrash from './hooks/useTrash';
import useQuickMemos from './hooks/useQuickMemos';
import useHashPage from './hooks/useHashPage';
import { getTodayDateKey } from './lib/dateKey';

const PAGE_IDS = [
  'dashboard',
  'favorites',
  'notes',
  'quick_memo',
  'projects',
  'mail',
  'schedule',
  'files',
  'bookmarks',
  'ai_tools',
  'trash',
  'backup',
  'service_limits',
];

export default function App() {
  const [activeMenu, setActiveMenu] = useHashPage(PAGE_IDS, 'dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayDateKey);
  const [monthDate, setMonthDate] = useState(getTodayDateKey);

  const { user, isLoading } = useAuth();

  const {
    memoText,
    setMemoText,
    quickMemos,
    createQuickMemo,
    updateQuickMemo,
    deleteQuickMemo,
    mergeBackupMemos,
    isLoading: areMemosLoading,
    error: memosError,
    retry: retryMemos,
  } = useQuickMemos(user?.id);

  const {
    items: trash,
    isLoading: isTrashLoading,
    error: trashError,
    addItem: addTrashItem,
    deleteItem: deleteTrashItem,
    emptyTrash,
    retry: retryTrash,
  } = useTrash(user?.id);

  const {
    events,
    isLoading: isSchedulesLoading,
    isReady: areSchedulesReady,
    error: schedulesError,
    createEvent,
    deleteEvent,
    retry: retrySchedules,
  } = useScheduleEvents(user?.id, selectedDate);

  const {
    events: monthEvents,
    isLoading: isMonthSchedulesLoading,
    isReady: areMonthSchedulesReady,
    error: monthSchedulesError,
    createEvent: createMonthEvent,
    deleteEvent: deleteMonthEvent,
    retry: retryMonthSchedules,
  } = useScheduleEvents(user?.id, monthDate, 'month');

  const {
    tasks: todos,
    isLoading: isTasksLoading,
    isReady: areTasksReady,
    error: tasksError,
    createTask,
    toggleTask,
    deleteTask,
    retry: retryTasks,
  } = useTasks(user?.id);

  const filteredTodos = searchQuery
    ? todos.filter((t) =>
        t.text.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : todos;

  const filteredSchedules = searchQuery
    ? events.filter((s) =>
        s.title.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : events;

  const {
    notes,
    isLoading: isNotesLoading,
    error: notesError,
    createNote,
    updateNote,
    setNoteFavorite,
    deleteNote,
    retry: retryNotes,
    folders,
    isFoldersLoading,
    foldersError,
    createFolder,
    renameFolder,
    deleteFolder,
    retry: retryFolders,
  } = useNotes(user?.id);

  const deleteNoteToTrash = async (note) => {
    const trashItem = await addTrashItem({ ...note, type: 'NOTE' });

    try {
      await deleteNote(note);
    } catch (deleteError) {
      await deleteTrashItem(trashItem.id);
      throw deleteError;
    }
  };

  const archiveQuickMemo = async (memo) => {
    const trashItem = await addTrashItem({
      id: memo.id,
      title: memo.content.slice(0, 25) + '...',
      content: memo.content,
      createdAt: memo.createdAt,
      type: 'QUICK_MEMO',
    });

    try {
      await deleteQuickMemo(memo.id);
    } catch (deleteError) {
      await deleteTrashItem(trashItem.id);
      throw deleteError;
    }
  };

  const restoreFromTrash = async (item) => {
    try {
      if (item.type === 'NOTE') {
        await createNote(item.itemData);
      } else if (item.type === 'QUICK_MEMO') {
        const restoredMemo = await createQuickMemo(item.itemData.content, {
          id: item.itemData.id,
          createdAt: item.itemData.createdAt || item.deletedAt,
          ifMissing: true,
        });

        try {
          await deleteTrashItem(item.id);
        } catch (deleteError) {
          if (restoredMemo) {
            await deleteQuickMemo(restoredMemo.id);
          }

          throw deleteError;
        }

        return;
      }

      await deleteTrashItem(item.id);
    } catch {
      // Persistence hooks display retryable errors.
    }
  };

  const handleEmptyTrash = async () => {
    try {
      await emptyTrash();
    } catch {
      // The trash hook displays the persistence error.
    }
  };

  const handleDeleteTrashItem = async (id) => {
    try {
      await deleteTrashItem(id);
    } catch {
      // The trash hook displays the persistence error.
    }
  };

  const {
    projects,
    isLoading: isProjectsLoading,
    isReady: areProjectsReady,
    error: projectsError,
    createProject,
    updateProject,
    deleteProject,
    retry: retryProjects,
  } = useProjects(user?.id);

  const {
    results: searchResults,
    isLoading: isSearchLoading,
    error: searchError,
  } = useUnifiedSearch(user?.id, searchQuery);

  const handleSelectSearchResult = (result) => {
    if (result.type === 'event' && result.date) {
      setSelectedDate(result.date);
      setMonthDate(`${result.date.slice(0, 7)}-01`);
    }

    setActiveMenu(result.target);
    setSearchQuery('');
  };

  const retryAllSchedules = () => {
    retrySchedules();
    retryMonthSchedules();
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-small text-muted">
        불러오는 중...
      </div>
    );
  }

  if (!user) return <AuthPage />;

  const persistenceErrors = [
    { key: 'notes', message: notesError, onRetry: retryNotes },
    { key: 'trash', message: trashError, onRetry: retryTrash },
    { key: 'memos', message: memosError, onRetry: retryMemos },
    { key: 'tasks', message: tasksError, onRetry: retryTasks },
    {
      key: 'schedules',
      message: schedulesError || monthSchedulesError,
      onRetry: retryAllSchedules,
    },
    { key: 'projects', message: projectsError, onRetry: retryProjects },
  ].filter((item) => item.message);

  const dashSchedules = filteredSchedules.slice(0, 4);
  const dashTodos = filteredTodos.slice(0, 5);

  const handleChangeScheduleMonth = (date) => {
    setMonthDate(date);
    setSelectedDate(date);
  };

  // 노트와 파일 페이지는 페이지 내부에서 스크롤
  const usesInternalScroll =
    activeMenu === 'notes' || activeMenu === 'files';

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas text-ink">
      <Sidebar
        activeMenu={activeMenu}
        onSelectMenu={setActiveMenu}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="z-20 shrink-0">
          <Header
            onOpenSidebar={() => setIsSidebarOpen(true)}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            searchResults={searchResults}
            isSearchLoading={isSearchLoading}
            searchError={searchError}
            onSelectSearchResult={handleSelectSearchResult}
          />
        </div>

        <div
          className={`min-h-0 flex-1 overscroll-contain ${
            usesInternalScroll
              ? 'overflow-hidden'
              : 'overflow-y-auto'
          }`}
        >
          <div
            className={`mx-auto w-full max-w-[1800px] px-4 py-4 sm:px-5 md:px-6 md:py-5 xl:px-7 ${
              usesInternalScroll
                ? 'flex h-full min-h-0 flex-col'
                : 'min-h-full'
            }`}
          >
            {persistenceErrors.length > 0 && (
              <div className="mb-4 shrink-0 space-y-2">
                {persistenceErrors.map((item) => (
                  <ErrorAlert
                    key={item.key}
                    message={item.message}
                    onRetry={item.onRetry}
                  />
                ))}
              </div>
            )}

            {/* 대시보드 */}
            {activeMenu === 'dashboard' && (
              <>
                <div className="mb-4">
                  <WeatherWidget />
                </div>

                <div className="flex w-full flex-col gap-4 pb-5">
                  <section className="min-w-0">
                    <AiToolsWidget />
                  </section>

                  <section className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-12">
                    <div className="min-w-0 md:col-span-1 xl:col-span-3">
                      <CalendarWidget
                        selectedDate={selectedDate}
                        onSelectDate={setSelectedDate}
                      />
                    </div>

                    <div className="min-w-0 md:col-span-1 xl:col-span-5">
                      <ScheduleWidget
                        schedules={dashSchedules}
                        selectedDate={selectedDate}
                        isLoading={isSchedulesLoading}
                        isReady={areSchedulesReady}
                        onCreateSchedule={createEvent}
                        onDeleteSchedule={deleteEvent}
                      />
                    </div>

                    <div className="min-w-0 md:col-span-2 xl:col-span-4">
                      <TodoWidget
                        todos={dashTodos}
                        isLoading={isTasksLoading}
                        isReady={areTasksReady}
                        onCreateTodo={createTask}
                        onToggleTodo={toggleTask}
                        onDeleteTodo={deleteTask}
                      />
                    </div>
                  </section>

                  <section className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12">
                    <div className="min-w-0 xl:col-span-4">
                      <MemoWidget
                        memoText={memoText}
                        setMemoText={setMemoText}
                        onSaveMemo={createQuickMemo}
                        isLoading={areMemosLoading || Boolean(memosError)}
                      />
                    </div>
                  </section>
                </div>
              </>
            )}

            {/* 메일 */}
            {activeMenu === 'mail' && <MailPage />}

            {/* 노트 */}
            {activeMenu === 'notes' && (
              <div className="min-h-0 flex-1">
                <NotesPage
                  notes={notes}
                  folders={folders}
                  onCreateNote={createNote}
                  onUpdateNote={updateNote}
                  onSetNoteFavorite={setNoteFavorite}
                  onDeleteNote={deleteNoteToTrash}
                  onCreateFolder={createFolder}
                  onRenameFolder={renameFolder}
                  onDeleteFolder={deleteFolder}
                  isLoading={isNotesLoading}
                  isFoldersLoading={isFoldersLoading}
                  foldersError={foldersError}
                  onRetryFolders={retryFolders}
                />
              </div>
            )}

            {/* 즐겨찾기 */}
            {activeMenu === 'favorites' && (
              <FavoritesPage
                userId={user.id}
                notes={notes}
                projects={projects}
                isNotesLoading={isNotesLoading}
                isProjectsLoading={isProjectsLoading}
                onSetNoteFavorite={setNoteFavorite}
                onUpdateProject={updateProject}
                onNavigate={setActiveMenu}
              />
            )}

            {/* 빠른 메모 */}
            {activeMenu === 'quick_memo' && (
              <QuickMemoPage
                quickMemos={quickMemos}
                onCreateMemo={createQuickMemo}
                onUpdateMemo={updateQuickMemo}
                onMoveToTrash={archiveQuickMemo}
                isLoading={areMemosLoading || Boolean(memosError)}
              />
            )}

            {/* 프로젝트 */}
            {activeMenu === 'projects' && (
              <ProjectsPage
                projects={projects}
                isLoading={isProjectsLoading}
                isReady={areProjectsReady}
                onCreateProject={createProject}
                onUpdateProject={updateProject}
                onDeleteProject={deleteProject}
              />
            )}

            {/* 독립 일정 관리 페이지 */}
            {activeMenu === 'schedule' && (
              <SchedulePage
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                monthDate={monthDate}
                onChangeMonth={handleChangeScheduleMonth}
                events={monthEvents}
                isLoading={isMonthSchedulesLoading}
                isReady={areMonthSchedulesReady}
                onCreateSchedule={createMonthEvent}
                onDeleteSchedule={deleteMonthEvent}
              />
            )}

            {/* 북마크 */}
            {activeMenu === 'bookmarks' && (
              <BookmarksPage key={user.id} userId={user.id} />
            )}

            {/* 파일 보관함 */}
            {activeMenu === 'files' && (
              <div className="min-h-0 flex-1">
                <FilesPage key={user.id} userId={user.id} />
              </div>
            )}

            {/* 백업 */}
            {activeMenu === 'backup' && (
              <BackupPage
                key={user.id}
                userId={user.id}
                memoText={memoText}
                quickMemos={quickMemos}
                mergeBackupMemos={mergeBackupMemos}
                onRestoreComplete={() => {
                  retryNotes();
                  retryFolders();
                  retryTasks();
                  retryAllSchedules();
                  retryProjects();
                  retryTrash();
                }}
              />
            )}

            {/* 서비스 사용량 */}
            {activeMenu === 'service_limits' && <ServiceLimitsPage />}

            {/* AI 도구 */}
            {activeMenu === 'ai_tools' && <AiToolsPage />}

            {/* 휴지통 */}
            {activeMenu === 'trash' && (
              <TrashPage
                items={trash}
                isLoading={isTrashLoading}
                onRestore={restoreFromTrash}
                onDelete={handleDeleteTrashItem}
                onEmpty={handleEmptyTrash}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
