import { LogIn, Menu, Moon, Sun } from 'lucide-react';
import type { AuthSession, ScheduleWorkspaceTab, SettingsTabId, TabId } from '../types/scheduler';

interface TopBarProps {
  activeTab: TabId;
  scheduleTab?: ScheduleWorkspaceTab;
  settingsTab?: SettingsTabId;
  selectedYear: string;
  session: AuthSession;
  trainerName?: string;
  schoolName?: string;
  darkMode: boolean;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onOpenPortalLogin: () => void;
}

const TAB_TITLES: Record<TabId, string> = {
  year: 'PEP Years',
  dash: 'Dashboard',
  new: 'Create Schedule',
  app: 'Approval',
  rep: 'Reports',
  portal: 'Portal Login',
};

const SETTINGS_SUBTITLES: Record<SettingsTabId, string> = {
  schools: 'School settings',
  trainers: 'Trainer settings',
  clusters: 'Cluster Name',
  subjects: 'Subjects',
  leaves: 'Common Leave',
};

export function TopBar({
  activeTab,
  scheduleTab,
  settingsTab,
  selectedYear,
  session,
  trainerName,
  schoolName,
  darkMode,
  onToggleTheme,
  onOpenMobileMenu,
  onOpenPortalLogin,
}: TopBarProps) {
  const showNestedSettings = session.role === 'admin' && activeTab === 'new' && scheduleTab === 'settings';
  const showNestedApproval = session.role === 'admin' && activeTab === 'new' && scheduleTab === 'approval';
  const currentTabTitle =
    activeTab === 'portal'
      ? TAB_TITLES.portal
      : session.role === 'school'
        ? `${schoolName || 'School'} Approvals`
        : session.role === 'trainer'
          ? `${trainerName || 'Trainer'} Approvals`
          : TAB_TITLES[activeTab];

  return (
    <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-6 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 dark:border-zinc-800/80 dark:bg-[#0D1117]/95">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-md p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 lg:hidden dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm text-zinc-500 whitespace-nowrap truncate dark:text-zinc-400">
          <span className="hidden sm:inline">Training</span>
          <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline font-mono text-xs font-medium text-zinc-600 dark:text-zinc-300">
            PEP {selectedYear}
          </span>
          <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700" aria-hidden="true">
            /
          </span>
          <span
            className={
              showNestedSettings || showNestedApproval
                ? 'font-medium text-zinc-600 dark:text-zinc-300'
                : 'font-semibold text-zinc-950 dark:text-white'
            }
          >
            {currentTabTitle}
          </span>
          {showNestedApproval && (
            <>
              <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-zinc-950 dark:text-white">Approval</span>
            </>
          )}
          {showNestedSettings && (
            <>
              <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                /
              </span>
              <span
                className={
                  settingsTab
                    ? 'font-medium text-zinc-600 dark:text-zinc-300'
                    : 'font-semibold text-zinc-950 dark:text-white'
                }
              >
                Settings
              </span>
              {settingsTab && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                    /
                  </span>
                  <span className="font-semibold text-zinc-950 dark:text-white">
                    {SETTINGS_SUBTITLES[settingsTab]}
                  </span>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenPortalLogin}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors duration-150 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
        >
          <LogIn className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span>{session.role === 'admin' ? 'Portal Login' : 'Switch Account'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 hover:text-zinc-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:hover:text-white"
        >
          {darkMode ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{darkMode ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </header>
  );
}
