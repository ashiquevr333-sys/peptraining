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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
            Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Overview of preschool clusters, trainer assignments, and active training progress.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-teal-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
        >
          {hasSchedule ? 'Manage schedule' : 'Create schedule'}
        </button>
      </div>

      {/* Unified KPI Metric Ribbon */}
      <section
        aria-label="Key metrics"
        className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]"
      >
        <div className="grid grid-cols-2 divide-x divide-y divide-zinc-200 sm:grid-cols-4 xl:grid-cols-7 xl:divide-y-0 dark:divide-zinc-800">
          {stats.map((stat) => (
            <div key={stat.label} className="px-4 py-3.5">
              <p className="text-xs font-medium text-zinc-500 whitespace-nowrap truncate dark:text-zinc-400">
                {stat.label}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-zinc-950 tabular-nums dark:text-white">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow Progress */}
      <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Workflow progress</h2>
          <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
            {steps.filter((s) => s.done).length}/{steps.length} complete
          </span>
        </div>
        <div className="grid grid-cols-1 divide-y divide-zinc-200 sm:grid-cols-2 sm:divide-y-0 sm:divide-x xl:grid-cols-4 dark:divide-zinc-800">
          {steps.map((step, idx) => {
            const isNext = idx === nextStepIdx;
            return (
              <div
                key={step.key}
                className={`flex flex-col justify-between p-5 transition-colors ${
                  step.done
                    ? 'bg-emerald-50/30 dark:bg-emerald-950/10'
                    : isNext
                      ? 'bg-teal-50/40 dark:bg-teal-950/15'
                      : ''
                }`}
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-bold tabular-nums ${
                        step.done
                          ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-zinc-950'
                          : isNext
                            ? 'bg-teal-700 text-white dark:bg-teal-400 dark:text-zinc-950'
                            : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {step.done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : `0${idx + 1}`}
                    </span>
                    <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">{step.title}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{step.desc}</p>
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => onNavigate(step.tab, step.subTab)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isNext
                        ? 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400'
                        : 'border border-zinc-200 bg-white text-zinc-700 hover:border-teal-600 hover:text-teal-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300'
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

      {/* Route-wise & Trainer-wise grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
          <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Cluster-wise overview</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/70 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-white/[0.02] dark:text-zinc-400">
                  <th className="px-4 py-2.5">Cluster Name</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Schools</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Trainings</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Trainers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {routes.map((route) => {
                  const routeEntries = entries.filter((e) => e.route === route);
                  const assignedTrainers = [
                    ...new Set(routeEntries.map((e) => getTrainerName(trainers, e.trainer))),
                  ].filter(Boolean);
                  return (
                    <tr key={route} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                      <td className="px-4 py-2.5 font-semibold text-zinc-900 dark:text-white">
                        {route}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                        {schools.filter((s) => s.route === route).length}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-zinc-950 dark:text-white">
                        {routeEntries.length}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                        {assignedTrainers.length ? assignedTrainers.join(', ') : <span className="text-zinc-400">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
          <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white">Trainer-wise overview</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/70 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-white/[0.02] dark:text-zinc-400">
                  <th className="px-4 py-2.5">Trainer</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Trainings</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Sessions</th>
                  <th className="px-4 py-2.5">Schools</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {trainers.map((t) => {
                  const tEntries = entries.filter((e) => e.trainer === t.id);
                  const tSessions = tEntries.reduce((acc, e) => acc + e.sessions, 0);
                  const schoolList = [...new Set(tEntries.map((e) => getSchoolName(schools, e.school)))].filter(Boolean);
                  return (
                    <tr key={t.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                      <td className="px-5 py-2.5 font-semibold text-zinc-900 whitespace-nowrap dark:text-white">
                        {t.name}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-zinc-950 dark:text-white">
                        {tEntries.length}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                        {tSessions}
                      </td>
                      <td
                        className="px-5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300 max-w-xs truncate"
                        title={schoolList.join(', ')}
                      >
                        {schoolList.length ? schoolList.join(', ') : <span className="text-zinc-400">—</span>}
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
      <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
            School-wise schedule status{' '}
            <span className="font-mono font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
              · {filteredSchools.length}
            </span>
          </h2>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={schoolSearch}
              onChange={(e) => setSchoolSearch(e.target.value)}
              placeholder="Filter schools or clusters..."
              aria-label="Filter schools or clusters"
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-1.5 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:focus:border-teal-400"
            />
          </div>
        </div>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-zinc-50 dark:bg-[#161C26]">
              <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="px-5 py-2.5">School</th>
                <th className="px-4 py-2.5">Cluster Name</th>
                <th className="px-4 py-2.5">Mode</th>
                <th className="px-4 py-2.5">Last training</th>
                <th className="px-5 py-2.5">Next scheduled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {filteredSchools.map((s) => {
                const sEntries = entries.filter((e) => e.school === s.id);
                const isOnline = s.mode === 'online';
                return (
                  <tr key={s.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                    <td className="px-5 py-2.5 font-medium text-zinc-900 dark:text-white">{s.name}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-600 whitespace-nowrap dark:text-zinc-300">{s.route}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          isOnline ? 'text-teal-700 dark:text-teal-300' : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-zinc-600 whitespace-nowrap dark:text-zinc-300">
                      {s.last ? formatDisplayDate(s.last) : '—'}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-200">
                      {sEntries.length ? sEntries.map((e) => formatDisplayDate(e.date)).join(', ') : '—'}
                    </td>
                  </tr>
                );
              })}
              {filteredSchools.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-zinc-500">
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
