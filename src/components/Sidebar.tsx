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
    session.role === 'admin' ? 'Operations' : 'Portal Access';

  const navContent = (
    <div className="flex h-full flex-col border-r border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800/80 dark:bg-[#0D1117] dark:text-zinc-300">
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800/80">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-teal-700 text-xs font-extrabold text-white tracking-tight dark:bg-teal-500 dark:text-zinc-950">
            ZQ
          </div>
          <div className="min-w-0">
            <p className="truncate font-bold text-sm text-zinc-950 leading-tight tracking-tight dark:text-white">
              ZeeQue Scheduler
            </p>
            <p className="truncate text-xs text-zinc-500 font-mono tabular-nums dark:text-zinc-400">
              PEP {selectedYear}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pt-5 pb-2">
        <p className="text-xs font-medium text-zinc-400 dark:text-zinc-500">{navSectionLabel}</p>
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
              className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 ${
                isActive
                  ? 'bg-teal-50/90 text-teal-800 font-semibold dark:bg-teal-950/50 dark:text-teal-300'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-teal-700 dark:text-teal-400' : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'app' && pendingApprovalsCount > 0 && (
                <span
                  className={`font-mono tabular-nums text-xs font-semibold ${
                    isActive ? 'text-teal-700 dark:text-teal-300' : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-zinc-200 px-5 py-4 dark:border-zinc-800/80">
        <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">{accountTitle}</p>
        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{accountSubtitle}</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[248px]">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
}
