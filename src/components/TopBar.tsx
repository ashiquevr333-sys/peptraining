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
  const currentTabTitle =
    activeTab === 'portal'
      ? TAB_TITLES.portal
      : session.role === 'school'
        ? `${schoolName || 'School'} Approvals`
        : session.role === 'trainer'
          ? `${trainerName || 'Trainer'} Approvals`
          : TAB_TITLES[activeTab];

  return (
    <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm text-slate-500 whitespace-nowrap truncate dark:text-slate-400">
          <span className="hidden sm:inline">Training</span>
          <span className="hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="font-medium text-slate-700 dark:text-slate-300">PEP {selectedYear}</span>
          <span aria-hidden="true">/</span>
          <span
            className={
              showNestedSettings
                ? 'font-medium text-slate-700 dark:text-slate-300'
                : 'font-semibold text-slate-900 dark:text-white'
            }
          >
            {currentTabTitle}
          </span>
          {showNestedSettings && (
            <>
              <span aria-hidden="true">/</span>
              <span className={settingsTab ? 'font-medium text-slate-700 dark:text-slate-300' : 'font-semibold text-slate-900 dark:text-white'}>
                Settings
              </span>
              {settingsTab && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 whitespace-nowrap shrink-0 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300"
        >
          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{session.role === 'admin' ? 'Portal Login' : 'Switch Account'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {darkMode ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{darkMode ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </header>
  );
}
