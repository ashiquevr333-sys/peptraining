import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import type { ScheduleState, School, SettingsTabId, TabId, Trainer } from '../types/scheduler';
import { formatDisplayDate } from '../utils/dates';
import { getSchoolName, getTrainerName, getUniqueRoutes, isSchedulePublished } from '../utils/scheduler';

interface DashboardViewProps {
  schools: School[];
  trainers: Trainer[];
  sched: ScheduleState;
  today: string;
  onNavigate: (tab: TabId, settingsSubTab?: SettingsTabId) => void;
}

export function DashboardView({ schools, trainers, sched, today, onNavigate }: DashboardViewProps) {
  const [schoolSearch, setSchoolSearch] = useState('');
  const entries = sched.entries;
  const doneCount = entries.filter((e) => e.status === 'done' || (!e.status && e.date < today)).length;
  const totalSessions = entries.reduce((acc, e) => acc + e.sessions, 0);
  const pendingApprovals = sched.appr.filter((a) => a.st === 'Pending').length;
  const hasSchedule = entries.length > 0;
  const published = isSchedulePublished(sched);

  const steps: {
    key: string;
    title: string;
    desc: string;
    tab: TabId;
    subTab?: SettingsTabId;
    done: boolean;
    action: string;
  }[] = [
    {
      key: 'schools',
      title: 'Set up schools',
      desc: 'Days, sessions, intervals and clusters',
      tab: 'new',
      subTab: 'schools',
      done: true,
      action: 'Review',
    },
    {
      key: 'trainers',
      title: 'Set up trainers',
      desc: 'Subjects, clusters and revisit gaps',
      tab: 'new',
      subTab: 'trainers',
      done: true,
      action: 'Review',
    },
    {
      key: 'new',
      title: 'Create schedule',
      desc: 'Pick dates, subject and clusters',
      tab: 'new',
      done: hasSchedule,
      action: 'Open',
    },
    {
      key: 'app',
      title: 'Review and approve',
      desc: 'Trainers, school approval and publish',
      tab: 'app',
      done: published,
      action: 'Open',
    },
  ];
  const nextStepIdx = steps.findIndex((s) => !s.done);

  const stats = [
    { label: 'Total schools', value: schools.length },
    { label: 'Total trainers', value: trainers.length },
    { label: 'Total sessions', value: totalSessions },
    { label: 'Scheduled trainings', value: entries.length },
    { label: 'Completed', value: doneCount },
    { label: 'Pending trainings', value: entries.length - doneCount },
    { label: 'Pending approvals', value: pendingApprovals },
  ];

  const routes = getUniqueRoutes(schools);
  const filteredSchools = schools.filter(
    (s) =>
      !schoolSearch.trim() ||
      s.name.toLowerCase().includes(schoolSearch.toLowerCase()) ||
      s.route.toLowerCase().includes(schoolSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Operations Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Overview of preschool clusters, trainer assignments, and active training progress.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0"
        >
          {hasSchedule ? 'Manage schedule' : 'Create schedule'}
        </button>
      </div>

      {/* Getting started workflow */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Workflow progress</h2>
        </div>
        <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 sm:divide-x xl:grid-cols-4 dark:divide-slate-800">
          {steps.map((step, idx) => {
            const isNext = idx === nextStepIdx;
            return (
              <div
                key={step.key}
                className={`flex flex-col justify-between p-5 transition-colors ${
                  step.done
                    ? 'bg-emerald-50/35 dark:bg-emerald-950/15'
                    : isNext
                      ? 'bg-indigo-50/35 dark:bg-indigo-950/20'
                      : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold tabular-nums ${
                        step.done
                          ? 'bg-emerald-600 text-white'
                          : isNext
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {step.done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{step.title}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{step.desc}</p>
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => onNavigate(step.tab, step.subTab)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isNext
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500'
                    }`}
                  >
                    {step.action}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* KPI summary */}
      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-3.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {stat.value}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-500 whitespace-nowrap truncate dark:text-slate-400">
              {stat.label}
            </p>
          </div>
        ))}
      </section>

      {/* Route-wise & Trainer-wise grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Cluster-wise overview</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Cluster Name</th>
                  <th className="px-4 py-3 text-right">Schools</th>
                  <th className="px-4 py-3 text-right">Trainings</th>
                  <th className="px-5 py-3">Trainers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {routes.map((route) => {
                  const routeEntries = entries.filter((e) => e.route === route);
                  const assignedTrainers = [...new Set(routeEntries.map((e) => getTrainerName(trainers, e.trainer)))].filter(
                    Boolean
                  );
                  return (
                    <tr key={route} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-semibold text-slate-900 whitespace-nowrap dark:text-white">
                        {route}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {schools.filter((s) => s.route === route).length}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900 dark:text-white">
                        {routeEntries.length}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                        {assignedTrainers.length ? assignedTrainers.join(', ') : <span className="text-slate-400">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Trainer-wise overview</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-5 py-3">Trainer</th>
                  <th className="px-4 py-3 text-right">Trainings</th>
                  <th className="px-4 py-3 text-right">Sessions</th>
                  <th className="px-5 py-3">Schools</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {trainers.map((t) => {
                  const tEntries = entries.filter((e) => e.trainer === t.id);
                  const tSessions = tEntries.reduce((acc, e) => acc + e.sessions, 0);
                  const schoolList = [...new Set(tEntries.map((e) => getSchoolName(schools, e.school)))].filter(Boolean);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-semibold text-slate-900 whitespace-nowrap dark:text-white">
                        {t.name}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900 dark:text-white">
                        {tEntries.length}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {tSessions}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate" title={schoolList.join(', ')}>
                        {schoolList.length ? schoolList.join(', ') : <span className="text-slate-400">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* School-wise report */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            School-wise schedule status ({filteredSchools.length})
          </h2>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={schoolSearch}
              onChange={(e) => setSchoolSearch(e.target.value)}
              placeholder="Filter schools or clusters..."
              aria-label="Filter schools or clusters"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
            />
          </div>
        </div>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-white dark:bg-slate-900">
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">School</th>
                <th className="px-4 py-3">Cluster Name</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Last training</th>
                <th className="px-5 py-3">Next scheduled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredSchools.map((s) => {
                const sEntries = entries.filter((e) => e.school === s.id);
                const isOnline = s.mode === 'online';
                return (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-white">{s.name}</td>
                    <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap dark:text-slate-300">{s.route}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${
                          isOnline
                            ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                            : 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {s.last ? formatDisplayDate(s.last) : '—'}
                    </td>
                    <td className="px-5 py-2.5 tabular-nums text-slate-700 dark:text-slate-200">
                      {sEntries.length ? sEntries.map((e) => formatDisplayDate(e.date)).join(', ') : '—'}
                    </td>
                  </tr>
                );
              })}
              {filteredSchools.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                    No schools match "{schoolSearch}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
