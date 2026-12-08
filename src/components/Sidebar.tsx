import {
  BarChart3,
  CalendarDays,
  CalendarPlus,
  CheckSquare,
  LayoutDashboard,
  LogIn,
  X,
} from 'lucide-react';
import type { AuthSession, TabId } from '../types/scheduler';

interface SidebarProps {
  activeTab: TabId;
  selectedYear: string;
  session: AuthSession;
  trainerName?: string;
  schoolName?: string;
  pendingApprovalsCount: number;
  mobileOpen: boolean;
  onSelectTab: (tab: TabId) => void;
  onCloseMobile: () => void;
}

const ADMIN_NAV_ITEMS: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'year', label: 'PEP Years', icon: CalendarDays },
  { id: 'dash', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new', label: 'Create Schedule', icon: CalendarPlus },
  { id: 'app', label: 'Approval', icon: CheckSquare },
  { id: 'rep', label: 'Reports', icon: BarChart3 },
  { id: 'portal', label: 'Portal Login', icon: LogIn },
];

export function Sidebar({
  activeTab,
  selectedYear,
  session,
  trainerName,
  schoolName,
  pendingApprovalsCount,
  mobileOpen,
  onSelectTab,
  onCloseMobile,
}: SidebarProps) {
  const navItems: { id: TabId; label: string; icon: typeof LayoutDashboard }[] =
    session.role === 'school'
      ? [
          { id: 'app', label: 'School Approvals', icon: CheckSquare },
          { id: 'portal', label: 'Switch Account', icon: LogIn },
        ]
      : session.role === 'trainer'
        ? [
            { id: 'app', label: 'My Approvals', icon: CheckSquare },
            { id: 'portal', label: 'Switch Account', icon: LogIn },
          ]
        : ADMIN_NAV_ITEMS;

  const accountTitle =
    session.role === 'school'
      ? schoolName || 'School'
      : session.role === 'trainer'
        ? trainerName || 'Trainer'
        : 'HQ Admin';

  const accountSubtitle =
    session.role === 'school'
      ? 'School Approval Portal'
      : session.role === 'trainer'
        ? 'Trainer Approval Portal'
        : 'HQ Super Admin';

  const navSectionLabel =
    session.role === 'admin' ? 'Training Management' : 'Approval Portal';

  const navContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-sm font-extrabold text-white tracking-tight">
            ZQ
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-sm text-white leading-tight">ZeeQue Scheduler</p>
            <p className="truncate text-xs text-slate-400">PEP {selectedYear}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-5 pb-2">
        <p className="px-2 text-xs font-semibold text-slate-400">{navSectionLabel}</p>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 pb-6 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            session.role === 'admin'
              ? activeTab === item.id
              : item.id === 'portal'
                ? activeTab === 'portal'
                : activeTab !== 'portal';

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'app' && pendingApprovalsCount > 0 && (
                <span
                  className={`tabular-nums text-xs font-semibold ${
                    isActive ? 'text-indigo-100' : 'text-amber-400'
                  }`}
                >
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 px-5 py-4">
        <p className="truncate text-xs font-semibold text-white">{accountTitle}</p>
        <p className="truncate text-xs text-slate-400">{accountSubtitle}</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-68 max-w-[85vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
}
