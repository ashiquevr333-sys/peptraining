import { School as SchoolIcon, Users } from 'lucide-react';
import type { School, SettingsTabId, Trainer } from '../types/scheduler';
import { SchoolsView } from './SchoolsView';
import { TrainersView } from './TrainersView';

interface SettingsViewProps {
  activeSubTab: SettingsTabId;
  onSelectSubTab: (sub: SettingsTabId) => void;
  schools: School[];
  trainers: Trainer[];
  onSaveSchool: (updated: School) => void;
  onCopyToAll: (source: School) => void;
  onSaveTrainer: (updated: Trainer) => void;
}

export function SettingsView({
  activeSubTab,
  onSelectSubTab,
  schools,
  trainers,
  onSaveSchool,
  onCopyToAll,
  onSaveTrainer,
}: SettingsViewProps) {
  const tabs: { id: SettingsTabId; label: string; count: number; icon: typeof SchoolIcon }[] = [
    { id: 'schools', label: 'School settings', count: schools.length, icon: SchoolIcon },
    { id: 'trainers', label: 'Trainer settings', count: trainers.length, icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage preschool schedules, routes, sessions, and trainer configurations.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = activeSubTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectSubTab(item.id)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap -mb-px ${
                active
                  ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-xs tabular-nums font-semibold ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={activeSubTab === 'schools' ? 'School settings' : 'Trainer settings'}>
        {activeSubTab === 'schools' ? (
          <SchoolsView schools={schools} onSaveSchool={onSaveSchool} onCopyToAll={onCopyToAll} embedded />
        ) : (
          <TrainersView trainers={trainers} schools={schools} onSaveTrainer={onSaveTrainer} embedded />
        )}
      </div>
    </div>
  );
}
