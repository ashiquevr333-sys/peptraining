import { Fragment, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  CheckCircle2,
  Edit3,
  GripVertical,
  Plus,
  RotateCcw,
  Send,
  Settings,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  CommonLeave,
  MonthFilterTab,
  ScheduleEntry,
  ScheduleFilters,
  ScheduleState,
  ScheduleWorkspaceTab,
  School,
  SettingsTabId,
  SubjectCode,
  Trainer,
} from '../types/scheduler';
import { computeApprovalOverview } from '../utils/approvals';
import {
  addDays,
  DAY_NAMES,
  formatDisplayDate,
  formatMonthYear,
  getWeekStartIso,
  parseIsoDate,
  toIsoDate,
} from '../utils/dates';
import {
  getEntryStatusLabel,
  getSchoolName,
  getTrainerName,
  getUniqueRoutes,
  isEntryCompleted,
  isEntryPublished,
  isSchedulePublished,
  matchesScheduleFilters,
} from '../utils/scheduler';
import { MultiSelectDropdown } from './MultiSelectDropdown';
import { SettingsView } from './SettingsView';
import { StatusBadge } from './StatusBadge';

interface ScheduleViewProps {
  schools: School[];
  trainers: Trainer[];
  clusters: string[];
  subjects: SubjectCode[];
  commonLeaves: CommonLeave[];
  sched: ScheduleState;
  archived: ScheduleEntry[];
  today: string;
  defaultFrom: string;
  defaultTo: string;
  warns: string[];
  workspaceTab: ScheduleWorkspaceTab;
  settingsSubTab: SettingsTabId;
  onChangeWorkspaceTab: (tab: ScheduleWorkspaceTab) => void;
  onChangeSettingsSubTab: (sub: SettingsTabId) => void;
  onSaveSchool: (updated: School) => void;
  onCopyToAllSchools: (source: School) => void;
  onImportSchools: (nextSchools: School[], message: string) => void;
  onSaveTrainer: (updated: Trainer) => void;
  onImportTrainers: (nextTrainers: Trainer[], message: string) => void;
  onAddCluster: (name: string) => boolean;
  onEditCluster: (oldName: string, newName: string) => boolean;
  onRemoveCluster: (name: string) => void;
  onAddSubject: (name: string) => boolean;
  onEditSubject: (oldName: string, newName: string) => boolean;
  onRemoveSubject: (name: string) => void;
  onAddCommonLeave: (fromDate: string, toDate: string, reason: string) => boolean;
  onEditCommonLeave: (id: string, fromDate: string, toDate: string, reason: string) => boolean;
  onRemoveCommonLeave: (id: string) => void;
  onGenerate: (params: { fromDate: string; toDate: string; subject: SubjectCode; routes: string[] }) => boolean;
  onDeleteAll: () => void;
  onAddManual: (params: { schoolId: number; date: string; subject: SubjectCode; trainerId: number }) => boolean;
  onSaveRow: (id: number, newDate: string, newTrainerId: number) => boolean;
  onDeleteRow: (id: number) => void;
  onMarkDone: (id: number) => void;
  onCancelEntry: (id: number, reason: string) => boolean;
  onUndoStatus: (id: number) => void;
  onDragMoveDate: (id: number, targetDate: string) => void;
  onDragSwapRouteTrainers: (sourceId: number, targetId: number) => void;
  onPublishSchedule: () => void;
  onOpenApprovals: () => void;
}

const EMPTY_FILTERS: ScheduleFilters = { s: [], t: [], j: [], r: [], f: '', e: '' };

export function ScheduleView({
  schools,
  trainers,
  clusters,
  subjects,
  commonLeaves,
  sched,
  archived,
  today,
  defaultFrom,
  defaultTo,
  warns,
  workspaceTab,
  settingsSubTab,
  onChangeWorkspaceTab,
  onChangeSettingsSubTab,
  onSaveSchool,
  onCopyToAllSchools,
  onImportSchools,
  onSaveTrainer,
  onImportTrainers,
  onAddCluster,
  onEditCluster,
  onRemoveCluster,
  onAddSubject,
  onEditSubject,
  onRemoveSubject,
  onAddCommonLeave,
  onEditCommonLeave,
  onRemoveCommonLeave,
  onGenerate,
  onDeleteAll,
  onAddManual,
  onSaveRow,
  onDeleteRow,
  onMarkDone,
  onCancelEntry,
  onUndoStatus,
  onDragMoveDate,
  onDragSwapRouteTrainers,
  onPublishSchedule,
  onOpenApprovals,
}: ScheduleViewProps) {
  const routes = getUniqueRoutes(schools);
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [subject, setSubject] = useState<SubjectCode>(subjects[0] ?? 'P1');
  const [selectedRoutes, setSelectedRoutes] = useState<string[]>(routes);

  const [monthSel, setMonthSel] = useState<string>('');
  const [statusTab, setStatusTab] = useState<MonthFilterTab>('sch');
  const [filters, setFilters] = useState<ScheduleFilters>(EMPTY_FILTERS);

  // Manual quick-add form
  const [addSchoolId, setAddSchoolId] = useState<number>(schools[0]?.id ?? 1);
  const [addDate, setAddDate] = useState<string>(defaultFrom);
  const [addSubject, setAddSubject] = useState<SubjectCode>(subjects[0] ?? 'P1');
  const [addTrainerId, setAddTrainerId] = useState<number>(trainers[0]?.id ?? 1);

  const resolvedSubject = subjects.includes(subject) ? subject : (subjects[0] ?? '');
  const resolvedAddSubject = subjects.includes(addSubject) ? addSubject : (subjects[0] ?? '');

  // Row interaction state
  const [editingRowId, setEditingRowId] = useState<number | null>(null);
  const [pendingDate, setPendingDate] = useState<string>('');
  const [pendingTrainerId, setPendingTrainerId] = useState<number>(0);
  const [confirmDeleteRowId, setConfirmDeleteRowId] = useState<number | null>(null);
  const [cancellingRowId, setCancellingRowId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState<string>('');

  // Drag state
  const [dragPayload, setDragPayload] = useState<{ kind: 'row' | 'trainer'; id: number } | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

  const allEntries = [...archived, ...sched.entries].sort((a, b) => a.date.localeCompare(b.date));
  const published = isSchedulePublished(sched);
  const approvalOverview = computeApprovalOverview(sched, schools, trainers);
  const approvalRowById = new Map(
    approvalOverview.trainerSummaries.flatMap((t) => t.classes.map((c) => [c.entry.id, c]))
  );
  const canPublish = approvalOverview.readyToPublishCount > 0;

  // Compute month list & resolved month selection
  const months = [...new Set(allEntries.map((e) => e.date.slice(0, 7)))];
  const currentMonth = today.slice(0, 7);
  const activeMonth =
    monthSel === '*' || months.includes(monthSel)
      ? monthSel
      : months.includes(currentMonth)
        ? currentMonth
        : (months[0] ?? '*');

  const inMonth = allEntries.filter((e) => (activeMonth === '*' || e.date.slice(0, 7) === activeMonth) && matchesScheduleFilters(e, filters));

  const tabBuckets: Record<MonthFilterTab, { label: string; items: ScheduleEntry[] }> = {
    sch: { label: 'Scheduled', items: inMonth.filter((e) => !e.status && e.date >= today) },
    today: { label: 'Today', items: allEntries.filter((e) => e.date === today && matchesScheduleFilters(e, filters)) },
    all: { label: 'All', items: inMonth },
    done: { label: 'Completed', items: inMonth.filter((e) => isEntryCompleted(e, today)) },
    cancel: { label: 'Cancelled', items: inMonth.filter((e) => e.status === 'cancel') },
  };

  const hasActiveFilters = Object.values(filters).some((v) => v.length > 0);

  // Scheduled preview entries (active sched.entries matching current month + filters + upcoming)
  const previewEntries = sched.entries.filter(
    (e) =>
      !e.status &&
      e.date >= today &&
      (activeMonth === '*' || e.date.slice(0, 7) === activeMonth) &&
      matchesScheduleFilters(e, filters)
  );
  const weeks = [...new Set(previewEntries.map((e) => getWeekStartIso(e.date)))].sort();

  // Route-Trainer summary for preview entries
  const routeTrainerGroups: ScheduleEntry[][] = [];
  if (previewEntries.length) {
    const map = new Map<string, ScheduleEntry[]>();
    previewEntries.forEach((e) => {
      const key = `${e.route}|${e.trainer}`;
      const list = map.get(key) ?? [];
      list.push(e);
      map.set(key, list);
    });
    routeTrainerGroups.push(
      ...[...map.values()].sort((a, b) => a[0].date.localeCompare(b[0].date))
    );
  }

  const toggleRoute = (r: string) => {
    setSelectedRoutes((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));
  };

  const startRowEdit = (entry: ScheduleEntry) => {
    setEditingRowId(entry.id);
    setPendingDate(entry.date);
    setPendingTrainerId(entry.trainer);
    setConfirmDeleteRowId(null);
    setCancellingRowId(null);
  };

  const handleSaveRow = (id: number) => {
    if (onSaveRow(id, pendingDate, pendingTrainerId)) {
      setEditingRowId(null);
    }
  };

  const emptyMessage: Record<MonthFilterTab, string> = {
    today: `No trainings scheduled for today (${formatDisplayDate(today)}).`,
    sch: `No scheduled trainings left in ${formatMonthYear(activeMonth)}.`,
    all: `No trainings in ${formatMonthYear(activeMonth)}.`,
    done: `No completed trainings in ${formatMonthYear(activeMonth)} yet.`,
    cancel: `No cancelled trainings in ${formatMonthYear(activeMonth)}.`,
  };

  return (
    <div className="space-y-6">
      {/* Header action bar + in-page Schedule / Settings switch */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {workspaceTab === 'settings' ? 'Schedule settings' : 'Training schedule'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {workspaceTab === 'settings'
                ? 'Manage school schedules, cluster names, subjects, common leaves, bulk Excel imports, and trainer assignments.'
                  : sched.entries.length > 0
                    ? `${sched.entries.length} trainings in the current schedule · ${approvalOverview.publishedClassesCount}/${approvalOverview.totalClasses} published · ${approvalOverview.publishPendingCount} pending`
                    : 'No schedule created yet. Generate an automated schedule or add trainings manually.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="Create schedule sections"
              className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === 'planner'}
                onClick={() => onChangeWorkspaceTab('planner')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  workspaceTab === 'planner'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Schedule</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === 'settings'}
                onClick={() => onChangeWorkspaceTab('settings')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  workspaceTab === 'settings'
                    ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Settings</span>
              </button>
            </div>

            {workspaceTab === 'planner' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowForm((v) => !v)}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                    showForm
                      ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{showForm ? 'Close generator' : 'Add schedule'}</span>
                </button>

                {sched.entries.length > 0 &&
                  (confirmDeleteAll ? (
                    <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 dark:border-rose-900/60 dark:bg-rose-950/40">
                      <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                        Delete all {sched.entries.length} trainings?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteAll();
                          setConfirmDeleteAll(false);
                        }}
                        className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        Yes, delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAll(false)}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAll(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>Delete schedule</span>
                    </button>
                  ))}
              </>
            )}
          </div>
        </div>

        {workspaceTab === 'planner' && sched.entries.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {published ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    All {approvalOverview.totalClasses} classes published ({approvalOverview.publishedClassesCount}/
                    {approvalOverview.totalClasses})
                  </span>
                </span>
              ) : canPublish ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Published: {approvalOverview.publishedClassesCount} / {approvalOverview.totalClasses} · Pending:{' '}
                    {approvalOverview.publishPendingCount} · {approvalOverview.readyToPublishCount} School-approved
                    ready to publish
                  </span>
                </span>
              ) : (
                <span className="text-slate-600 tabular-nums dark:text-slate-400">
                  Published: {approvalOverview.publishedClassesCount} / {approvalOverview.totalClasses} · Pending:{' '}
                  {approvalOverview.publishPendingCount} · Trainer {approvalOverview.classesTrainerApproved}/
                  {approvalOverview.totalClasses} · School {approvalOverview.classesAoApproved}/
                  {approvalOverview.totalClasses}
                  {approvalOverview.classesTrainerRejected + approvalOverview.classesAoRejected > 0
                    ? ` · ${approvalOverview.classesTrainerRejected + approvalOverview.classesAoRejected} rejected`
                    : ''}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {published ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 tabular-nums dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Published ({approvalOverview.publishedClassesCount}/{approvalOverview.totalClasses})</span>
                </span>
              ) : canPublish ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenApprovals}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Approval details
                  </button>
                  <button
                    type="button"
                    onClick={onPublishSchedule}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Publish School approved ({approvalOverview.readyToPublishCount})</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onOpenApprovals}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Open approvals
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Available as soon as schools approve classes"
                    className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-500 whitespace-nowrap dark:bg-slate-800 dark:text-slate-500"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Publish School approved (0)</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {workspaceTab === 'settings' ? (
        <SettingsView
          activeSubTab={settingsSubTab}
          onSelectSubTab={onChangeSettingsSubTab}
          schools={schools}
          trainers={trainers}
          clusters={clusters}
          subjects={subjects}
          commonLeaves={commonLeaves}
          entries={allEntries}
          onSaveSchool={onSaveSchool}
          onCopyToAll={onCopyToAllSchools}
          onImportSchools={onImportSchools}
          onSaveTrainer={onSaveTrainer}
          onImportTrainers={onImportTrainers}
          onAddCluster={onAddCluster}
          onEditCluster={onEditCluster}
          onRemoveCluster={onRemoveCluster}
          onAddSubject={onAddSubject}
          onEditSubject={onEditSubject}
          onRemoveSubject={onRemoveSubject}
          onAddCommonLeave={onAddCommonLeave}
          onEditCommonLeave={onEditCommonLeave}
          onRemoveCommonLeave={onRemoveCommonLeave}
          embedded
        />
      ) : (
        <>

      {/* Automated Schedule Generator Form */}
      {showForm && (
        <section className="rounded-xl border border-indigo-200 bg-white p-5 sm:p-6 dark:border-indigo-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Create training schedule</h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3 max-w-2xl">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>From date</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>To date</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>Subject</span>
              <select
                value={resolvedSubject}
                onChange={(e) => setSubject(e.target.value as SubjectCode)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Cluster Name ({selectedRoutes.length} of {routes.length} selected)
              </span>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSelectedRoutes(routes)}
                  className="text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRoutes([])}
                  className="text-slate-500 hover:underline dark:text-slate-400"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
              {routes.map((r) => {
                const active = selectedRoutes.includes(r);
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleRoute(r)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Trainer-നെ സിസ്റ്റം തനിയെ തിരഞ്ഞെടുക്കും. Trainers are assigned automatically based on subject eligibility, cluster
            coverage, school intervals, and revisit gaps. One trainer completes an entire cluster before starting another.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const ok = onGenerate({ fromDate, toDate, subject: resolvedSubject, routes: selectedRoutes });
                if (ok) {
                  setShowForm(false);
                  setAddDate(fromDate);
                }
              }}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Generate schedule
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* Warnings */}
      {warns.length > 0 && (
        <section
          aria-label="Scheduling warnings"
          className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/30"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Scheduling notices ({warns.length})</span>
          </div>
          <ul className="mt-2 space-y-1 text-xs text-amber-800 dark:text-amber-300">
            {warns.map((w, idx) => (
              <li key={idx}>• {w}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Month & Status Filter Workspace */}
      {allEntries.length > 0 && (
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Month-wise training status</h2>

            {/* Month pills */}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMonthSel('*')}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeMonth === '*'
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                All months
              </button>
              {months.map((m) => {
                const inM = allEntries.filter((e) => e.date.slice(0, 7) === m);
                const doneInM = inM.filter((e) => Boolean(e.status) || e.date < today).length;
                const active = activeMonth === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMonthSel(m)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <span>{formatMonthYear(m)}</span>
                    <span className={`tabular-nums ${active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      {doneInM}/{inM.length}
                      {doneInM === inM.length ? ' ✓' : ''}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 5-Tab Status Selector */}
            <div
              role="tablist"
              aria-label="Training status filter"
              className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5"
            >
              {(Object.keys(tabBuckets) as MonthFilterTab[]).map((key) => {
                const bucket = tabBuckets[key];
                const isSelected = statusTab === key;
                return (
                  <button
                    key={key}
                    role="tab"
                    type="button"
                    aria-selected={isSelected}
                    onClick={() => setStatusTab(key)}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-bold uppercase tracking-wide transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300'
                    }`}
                  >
                    <span>{bucket.label}</span>
                    <span className="tabular-nums opacity-80">{bucket.items.length}</span>
                  </button>
                );
              })}
            </div>

            {/* Multi-select filter bar */}
            <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <MultiSelectDropdown
                label="School"
                allLabel="All schools"
                options={schools.map((s) => ({ value: String(s.id), label: s.name }))}
                selected={filters.s}
                onChange={(s) => setFilters((prev) => ({ ...prev, s }))}
              />
              <MultiSelectDropdown
                label="Trainer"
                allLabel="All trainers"
                options={trainers.map((t) => ({ value: String(t.id), label: t.name }))}
                selected={filters.t}
                onChange={(t) => setFilters((prev) => ({ ...prev, t }))}
              />
              <MultiSelectDropdown
                label="Subject"
                allLabel="All subjects"
                options={subjects.map((j) => ({ value: j, label: j }))}
                selected={filters.j}
                onChange={(j) => setFilters((prev) => ({ ...prev, j }))}
              />
              <MultiSelectDropdown
                label="Cluster Name"
                allLabel="All clusters"
                options={routes.map((r) => ({ value: r, label: r }))}
                selected={filters.r}
                onChange={(r) => setFilters((prev) => ({ ...prev, r }))}
              />

              <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>From date</span>
                <input
                  type="date"
                  value={filters.f}
                  onChange={(e) => setFilters((prev) => ({ ...prev, f: e.target.value }))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>To date</span>
                <input
                  type="date"
                  value={filters.e}
                  onChange={(e) => setFilters((prev) => ({ ...prev, e: e.target.value }))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Clear filters
                </button>
              )}
            </div>
          </section>

          {/* Scheduled Tab Content */}
          {statusTab === 'sch' ? (
            <div className="space-y-6">
              {/* Route-Trainer Summary */}
              {routeTrainerGroups.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">Trainer for each cluster</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <th className="px-5 py-3">Cluster Name</th>
                          <th className="px-4 py-3">Trainer</th>
                          <th className="px-4 py-3 text-right">Schools</th>
                          <th className="px-4 py-3">From</th>
                          <th className="px-5 py-3">To</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {routeTrainerGroups.map((group, idx) => (
                          <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-2.5 font-semibold text-slate-900 dark:text-white">{group[0].route}</td>
                            <td className="px-4 py-2.5 font-medium text-indigo-700 dark:text-indigo-300">
                              {getTrainerName(trainers, group[0].trainer)}
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                              {new Set(group.map((e) => e.school)).size}
                            </td>
                            <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                              {formatDisplayDate(group[0].date)}
                            </td>
                            <td className="px-5 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                              {formatDisplayDate(group[group.length - 1].date)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Quick Add Single Training */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Add a training</h2>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span>School</span>
                    <select
                      value={addSchoolId}
                      onChange={(e) => setAddSchoolId(Number(e.target.value))}
                      className="max-w-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {schools.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span>Date</span>
                    <input
                      type="date"
                      value={addDate}
                      onChange={(e) => setAddDate(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span>Subject</span>
                    <select
                      value={resolvedAddSubject}
                      onChange={(e) => setAddSubject(e.target.value as SubjectCode)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {subjects.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <span>Trainer</span>
                    <select
                      value={addTrainerId}
                      onChange={(e) => setAddTrainerId(Number(e.target.value))}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {trainers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      onAddManual({
                        schoolId: addSchoolId,
                        date: addDate,
                        subject: resolvedAddSubject,
                        trainerId: addTrainerId,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add training</span>
                  </button>
                </div>
              </section>

              {/* Week-by-Week Schedule Grid */}
              {weeks.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                  {emptyMessage.sch}
                </div>
              ) : (
                weeks.map((weekStart, wIdx) => {
                  const weekEnd = toIsoDate(addDays(parseIsoDate(weekStart), 5));
                  const weekEntries = previewEntries.filter((e) => getWeekStartIso(e.date) === weekStart);
                  const weekDays = [0, 1, 2, 3, 4, 5].map((offset) => toIsoDate(addDays(parseIsoDate(weekStart), offset)));

                  return (
                    <section
                      key={weekStart}
                      className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="text-base font-bold text-slate-900 tabular-nums dark:text-white">
                            Week {wIdx + 1}: {formatDisplayDate(weekStart)} to {formatDisplayDate(weekEnd)}
                          </h2>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Edit rows to reschedule, or drag a row onto a weekday below
                          </span>
                        </div>

                        {/* Weekday Drop Targets */}
                        <div className="mt-3 flex flex-wrap gap-2">
                          {weekDays.map((dayIso) => {
                            const d = parseIsoDate(dayIso);
                            const isOver = dragOverTarget === `day:${dayIso}`;
                            return (
                              <div
                                key={dayIso}
                                onDragOver={(ev) => {
                                  if (dragPayload?.kind === 'row') {
                                    ev.preventDefault();
                                    setDragOverTarget(`day:${dayIso}`);
                                  }
                                }}
                                onDragLeave={() => setDragOverTarget(null)}
                                onDrop={(ev) => {
                                  ev.preventDefault();
                                  setDragOverTarget(null);
                                  if (dragPayload?.kind === 'row') {
                                    onDragMoveDate(dragPayload.id, dayIso);
                                  }
                                  setDragPayload(null);
                                }}
                                className={`rounded-md border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
                                  isOver
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'border-dashed border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300'
                                }`}
                              >
                                {DAY_NAMES[d.getDay()]} {formatDisplayDate(dayIso).slice(0, 5)}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                              <th className="px-5 py-3">Trainer</th>
                              <th className="px-4 py-3">School</th>
                              <th className="px-4 py-3">Cluster Name</th>
                              <th className="px-4 py-3">Subject</th>
                              <th className="px-4 py-3 text-right">Sessions</th>
                              <th className="px-4 py-3">Date / Move to</th>
                              <th className="px-4 py-3">Actions</th>
                              <th className="px-5 py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {weekDays.map((dayIso) => {
                              const dayRows = weekEntries.filter((e) => e.date === dayIso);
                              const dayDate = parseIsoDate(dayIso);
                              const totalDaySessions = dayRows.reduce((acc, e) => acc + e.sessions, 0);

                              return (
                                <Fragment key={dayIso}>
                                  <tr
                                    className="border-y border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-800/50"
                                  >
                                    <td colSpan={8} className="px-5 py-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                                      <span className="tabular-nums">
                                        {DAY_NAMES[dayDate.getDay()]} {formatDisplayDate(dayIso)}
                                      </span>
                                      <span className="ml-2 font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                                        ·{' '}
                                        {dayRows.length
                                          ? `${dayRows.length} training${dayRows.length > 1 ? 's' : ''}, ${totalDaySessions} sessions`
                                          : 'No trainings'}
                                      </span>
                                    </td>
                                  </tr>

                                  {dayRows.map((entry) => {
                                    const isEditing = editingRowId === entry.id;
                                    const isRowOver = dragOverTarget === `row:${entry.id}`;
                                    const isDeleting = confirmDeleteRowId === entry.id;
                                    const isCancelling = cancellingRowId === entry.id;

                                    return (
                                      <tr
                                        key={entry.id}
                                        draggable={isEditing}
                                        onDragStart={() => {
                                          if (isEditing) setDragPayload({ kind: 'row', id: entry.id });
                                        }}
                                        onDragEnd={() => {
                                          setDragPayload(null);
                                          setDragOverTarget(null);
                                        }}
                                        onDragOver={(ev) => {
                                          if (dragPayload?.kind === 'trainer' && dragPayload.id !== entry.id) {
                                            ev.preventDefault();
                                            setDragOverTarget(`row:${entry.id}`);
                                          }
                                        }}
                                        onDragLeave={() => setDragOverTarget(null)}
                                        onDrop={(ev) => {
                                          ev.preventDefault();
                                          setDragOverTarget(null);
                                          if (dragPayload?.kind === 'trainer') {
                                            onDragSwapRouteTrainers(dragPayload.id, entry.id);
                                          }
                                          setDragPayload(null);
                                        }}
                                        className={`border-b border-slate-100 last:border-b-0 transition-colors dark:border-slate-800/70 ${
                                          isRowOver
                                            ? 'bg-indigo-50 dark:bg-indigo-950/40'
                                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                                        }`}
                                      >
                                        <td className="px-5 py-3 whitespace-nowrap">
                                          {isEditing ? (
                                            <div className="flex items-center gap-2">
                                              <span
                                                draggable
                                                onDragStart={(ev) => {
                                                  ev.stopPropagation();
                                                  setDragPayload({ kind: 'trainer', id: entry.id });
                                                }}
                                                title="Drag onto another cluster row to swap trainers"
                                                className="cursor-grab text-slate-400 hover:text-indigo-600"
                                              >
                                                <GripVertical className="h-4 w-4" aria-hidden="true" />
                                              </span>
                                              <select
                                                aria-label={`Trainer for ${getSchoolName(schools, entry.school)}`}
                                                value={pendingTrainerId}
                                                onChange={(e) => setPendingTrainerId(Number(e.target.value))}
                                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                              >
                                                {trainers
                                                  .filter(
                                                    (t) => t.subjects.includes(entry.subject) || t.id === entry.trainer
                                                  )
                                                  .map((t) => (
                                                    <option key={t.id} value={t.id}>
                                                      {t.name}
                                                    </option>
                                                  ))}
                                              </select>
                                            </div>
                                          ) : (
                                            <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                                              {getTrainerName(trainers, entry.trainer)}
                                            </span>
                                          )}
                                        </td>

                                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                                          {getSchoolName(schools, entry.school)}
                                        </td>

                                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap dark:text-slate-300">
                                          {entry.route}
                                        </td>

                                        <td className="px-4 py-3 font-medium text-slate-700 whitespace-nowrap dark:text-slate-300">
                                          {entry.subject}
                                        </td>

                                        <td className="px-4 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                                          {entry.sessions}
                                          {entry.parts > 1 && (
                                            <span className="ml-1 text-xs text-slate-400">
                                              (day {entry.part}/{entry.parts})
                                            </span>
                                          )}
                                        </td>

                                        <td className="px-4 py-3 whitespace-nowrap">
                                          {isEditing ? (
                                            <select
                                              aria-label={`Move ${getSchoolName(schools, entry.school)} to date`}
                                              value={pendingDate}
                                              onChange={(e) => setPendingDate(e.target.value)}
                                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            >
                                              {weekDays.map((wd) => {
                                                const d = parseIsoDate(wd);
                                                return (
                                                  <option key={wd} value={wd}>
                                                    {DAY_NAMES[d.getDay()]} {formatDisplayDate(wd).slice(0, 5)}
                                                  </option>
                                                );
                                              })}
                                            </select>
                                          ) : (
                                            <span className="text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
                                              {DAY_NAMES[parseIsoDate(entry.date).getDay()]}{' '}
                                              {formatDisplayDate(entry.date).slice(0, 5)}
                                            </span>
                                          )}
                                        </td>

                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div className="flex items-center gap-1.5">
                                            {isEditing ? (
                                              <>
                                                <button
                                                  type="button"
                                                  onClick={() => handleSaveRow(entry.id)}
                                                  className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                                                >
                                                  Save
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setEditingRowId(null)}
                                                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                                >
                                                  Back
                                                </button>
                                              </>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() => startRowEdit(entry)}
                                                aria-label={`Edit training for ${getSchoolName(schools, entry.school)}`}
                                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                              >
                                                <Edit3 className="h-3 w-3" aria-hidden="true" />
                                                <span>Edit</span>
                                              </button>
                                            )}

                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (isDeleting) {
                                                  onDeleteRow(entry.id);
                                                  setConfirmDeleteRowId(null);
                                                } else {
                                                  setConfirmDeleteRowId(entry.id);
                                                }
                                              }}
                                              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                                                isDeleting
                                                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                                                  : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
                                              }`}
                                            >
                                              {isDeleting ? 'Sure? Delete' : 'Delete'}
                                            </button>
                                          </div>
                                        </td>

                                        <td className="px-5 py-3 whitespace-nowrap">
                                          {isCancelling ? (
                                            <div className="flex items-center gap-1.5">
                                              <input
                                                type="text"
                                                value={cancelReason}
                                                onChange={(e) => setCancelReason(e.target.value)}
                                                placeholder="Reason..."
                                                aria-label="Cancellation reason"
                                                className="w-32 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (onCancelEntry(entry.id, cancelReason)) {
                                                    setCancellingRowId(null);
                                                    setCancelReason('');
                                                  }
                                                }}
                                                className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                                              >
                                                Confirm
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setCancellingRowId(null);
                                                  setCancelReason('');
                                                }}
                                                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                              >
                                                Back
                                              </button>
                                            </div>
                                          ) : (
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              {isEntryPublished(entry, sched) ? (
                                                <StatusBadge status="Published" />
                                              ) : approvalRowById.get(entry.id)?.aoDecision.st === 'Approved' ? (
                                                <StatusBadge status="Approved" />
                                              ) : approvalRowById.get(entry.id)?.trDecision.st === 'Rejected' ||
                                                approvalRowById.get(entry.id)?.aoDecision.st === 'Rejected' ? (
                                                <StatusBadge status="Rejected" />
                                              ) : (
                                                <StatusBadge status="Pending" />
                                              )}
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setCancellingRowId(entry.id);
                                                  setCancelReason('');
                                                  setConfirmDeleteRowId(null);
                                                }}
                                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                              >
                                                <XCircle className="h-3 w-3" aria-hidden="true" />
                                                <span>Cancel</span>
                                              </button>
                                            </div>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </Fragment>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  );
                })
              )}
            </div>
          ) : (
            /* Today, All, Completed, Cancelled List View */
            <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {tabBuckets[statusTab].items.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {emptyMessage[statusTab]}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="px-5 py-3">Date</th>
                        <th className="px-4 py-3">Trainer</th>
                        <th className="px-4 py-3">School</th>
                        <th className="px-4 py-3">Cluster Name</th>
                        <th className="px-4 py-3">Subject</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Reason</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {tabBuckets[statusTab].items.map((entry) => {
                        const isTodayUpcoming = !entry.status && entry.date === today;
                        const statusLabel = isTodayUpcoming ? 'Today' : getEntryStatusLabel(entry, today);
                        return (
                          <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-3 font-medium tabular-nums text-slate-900 whitespace-nowrap dark:text-white">
                              {DAY_NAMES[parseIsoDate(entry.date).getDay()]} {formatDisplayDate(entry.date)}
                            </td>
                            <td className="px-4 py-3 font-semibold text-indigo-700 whitespace-nowrap dark:text-indigo-300">
                              {getTrainerName(trainers, entry.trainer)}
                            </td>
                            <td className="px-4 py-3 text-slate-900 dark:text-white">
                              {getSchoolName(schools, entry.school)}
                            </td>
                            <td className="px-4 py-3 text-slate-600 whitespace-nowrap dark:text-slate-300">
                              {entry.route}
                            </td>
                            <td className="px-4 py-3 text-slate-700 whitespace-nowrap dark:text-slate-300">
                              {entry.subject}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <StatusBadge status={statusLabel} />
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                              {entry.reason || '—'}
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              {!entry.status && entry.date <= today && (
                                <button
                                  type="button"
                                  onClick={() => onMarkDone(entry.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                                >
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  <span>Mark done</span>
                                </button>
                              )}
                              {entry.status && (
                                <button
                                  type="button"
                                  onClick={() => onUndoStatus(entry.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                >
                                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                  <span>Undo</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
}
