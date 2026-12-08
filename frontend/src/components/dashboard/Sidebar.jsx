import {
  ArrowLeftRight,
  History,
  LayoutDashboard,
  LogOut,
  ScanSearch,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { DEFAULT_FALLBACK_AVATAR } from '../../utils/avatarUtils';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'review', label: 'Code Review', icon: ScanSearch },
  { id: 'optimize', label: 'Code Optimization', icon: Sparkles },
  { id: 'convert', label: 'Code Converter', icon: ArrowLeftRight },
  { id: 'history', label: 'Review History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({
  activeSection,
  onSelectSection,
  user,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'Developer';
  const displayEmail = user?.email || 'developer@coderefine.ai';

  const handleNavClick = (id) => {
    onSelectSection(id);
    if (mobileOpen && onCloseMobile) {
      onCloseMobile();
    }
  };

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-[#173C30]/35 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-[#176B50]/60 bg-[#064B3C] text-[#FFFFFF] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between border-b border-[#176B50]/70 px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#B8DDC8]/40 bg-[#FFFFFF]">
              <svg viewBox="0 0 28 28" className="h-4 w-4" fill="none" aria-hidden="true">
                <path
                  d="M10 8L4.5 14L10 20"
                  stroke="#087A55"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M18 8L23.5 14L18 20"
                  stroke="#087A55"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M15.5 6.5L12.5 21.5"
                  stroke="#173C30"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="text-sm font-bold tracking-tight text-[#FFFFFF]">
              Code<span className="text-[#B8DDC8]">Refine</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-md p-1 text-[#DCEFE5] hover:bg-[#176B50] hover:text-[#FFFFFF] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace Navigation */}
        <nav aria-label="Dashboard Navigation" className="flex-1 space-y-1 px-2.5 py-4">
          <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#B8DDC8]/80">
            Workspace
          </p>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive =
              activeSection === id || (id === 'dashboard' && activeSection === 'editor');
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-[#087A55] text-[#FFFFFF] shadow-xs ring-1 ring-[#32A879]/40'
                    : 'text-[#DCEFE5] hover:bg-[#176B50]/75 hover:text-[#FFFFFF]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#FFFFFF]' : 'text-[#B8DDC8]'
                  }`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* User Profile & Logout Footer */}
        <div className="border-t border-[#176B50]/70 p-3 space-y-2">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#176B50] bg-[#176B50]/55 px-2.5 py-2">
            <img
              src={user?.avatar_url || DEFAULT_FALLBACK_AVATAR}
              alt={displayName}
              className="h-8 w-8 shrink-0 rounded-full border border-[#B8DDC8]/50 bg-[#DCEFE5] object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#FFFFFF]">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-[#B8DDC8]">{displayEmail}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#176B50] bg-[#176B50]/40 px-3 py-1.5 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#087A55] hover:border-[#32A879]"
          >
            <LogOut className="h-3.5 w-3.5 text-[#B8DDC8]" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
