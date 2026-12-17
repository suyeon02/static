
import React from 'react';
import {
  FileText,
  FolderKanban,
  LayoutDashboard,
  StickyNote,
  CalendarDays,
  Bookmark,
  Star,
  Cpu,
  Trash2,
  X,
  FileArchive,
  Database,
  Mail,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    title: '홈',
    items: [
      { id: 'dashboard', label: '대시보드', icon: LayoutDashboard },
    ],
  },
  {
    title: '주요 기능',
    items: [
      { id: 'favorites', label: '즐겨찾기', icon: Star },
      { id: 'notes', label: '노트', icon: FileText },
      { id: 'quick_memo', label: '빠른 메모', icon: StickyNote },
      { id: 'projects', label: '프로젝트', icon: FolderKanban },
      { id: 'mail', label: '메일', icon: Mail },
    ],
  },
  {
    title: '일정 관리',
    items: [
      { id: 'schedule', label: '일정 관리', icon: CalendarDays },
    ],
  },
  {
    title: '보관 및 관리',
    items: [
      { id: 'files', label: '파일 보관함', icon: FileArchive },
      { id: 'bookmarks', label: '북마크', icon: Bookmark },
      { id: 'ai_tools', label: 'AI 도구', icon: Cpu },
      { id: 'trash', label: '휴지통', icon: Trash2 },
      { id: 'backup', label: '백업', icon: Database },
    ],
  },
];

export default function Sidebar({
  activeMenu,
  onSelectMenu,
  isOpen,
  onClose,
}) {
  const renderMenu = () => (
    <nav
      aria-label="주 메뉴"
      className="flex flex-1 flex-col gap-6 overflow-y-auto overflow-x-hidden px-3 py-5 scrollbar-none"
    >
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="w-full min-w-0">
          <div className="mb-2.5 px-3 text-[10px] font-bold tracking-[0.14em] text-white/40">
            {group.title}
          </div>

          <div className="flex flex-col gap-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeMenu === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    onSelectMenu(item.id);
                    onClose();
                  }}
                  className={`
                    group flex h-10 w-full min-w-0
                    items-center gap-3 rounded-xl px-3
                    text-left transition-all duration-150
                    ${
                      isActive
                        ? 'bg-white shadow-sm'
                        : 'bg-transparent hover:bg-white/[0.08]'
                    }
                  `}
                >
                  <Icon
                    size={19}
                    strokeWidth={isActive ? 2.2 : 1.8}
                    className="shrink-0"
                    style={{
                      color: isActive ? '#39465A' : '#AEB3BC',
                    }}
                  />

                  <span
                    className="block min-w-0 flex-1 truncate text-[13px]"
                    style={{
                      color: isActive ? '#252B36' : '#D0D3D9',
                      fontWeight: isActive ? 700 : 500,
                    }}
                  >
                    {item.label}
                  </span>

                  {isActive && (
                    <span
                      className="ml-auto size-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: '#647FA8' }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const renderSidebar = (mobile = false) => (
    <aside
      className={`
        flex h-full w-[240px] shrink-0 flex-col
        border-r border-white/[0.08]
        bg-[#292D34] text-white
        ${mobile ? 'shadow-2xl' : ''}
      `}
    >
      {/* 로고 */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] px-5">
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-white text-sm font-black text-[#292D34]">
            S
          </span>

          <span className="text-[17px] font-extrabold tracking-[-0.8px] text-white">
            STATIC
          </span>
        </div>

        {mobile && (
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
            aria-label="사이드바 닫기"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* 메뉴 */}
      {renderMenu()}

      {/* 하단 */}
      <div className="flex h-12 shrink-0 items-center gap-2.5 border-t border-white/[0.08] px-5">
        <span className="size-1.5 rounded-full bg-emerald-400/80" />

        <span className="text-[10px] font-medium tracking-[0.13em] text-white/40">
          PERSONAL WORKSPACE
        </span>
      </div>
    </aside>
  );

  return (
    <>
      {/* 데스크톱 사이드바 */}
      <div className="hidden h-dvh shrink-0 md:block">
        {renderSidebar()}
      </div>

      {/* 모바일 사이드바 */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            type="button"
            className="fixed inset-0 cursor-default bg-black/45 backdrop-blur-[2px]"
            onClick={onClose}
            aria-label="사이드바 닫기"
          />

          <div className="relative z-10 h-full">
            {renderSidebar(true)}
          </div>
        </div>
      )}
    </>
  );
}
