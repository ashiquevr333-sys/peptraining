import { useMemo, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronRight, Clock, X, XCircle } from 'lucide-react';
import type { ScheduleEntry, ScheduleState, School, Trainer } from '../types/scheduler';
import type { AoApprovalStageStatus, ClassApprovalRow } from '../utils/approvals';
import { formatDisplayDate } from '../utils/dates';
import {
  computeSchoolApprovalOverview,
  getPublishedTrainingDatesForSchool,
  getSchoolEntrySessionDetails,
  type SchoolTrainerBatchSummary,
} from '../utils/schoolPortal';
import { StatusBadge } from './StatusBadge';

interface SchoolPortalViewProps {
  schoolId: number;
  schools: School[];
  trainers: Trainer[];
  sched: ScheduleState;
  archived: ScheduleEntry[];
  today: string;
  onDecideEntries: (
    entryIds: number[],
    stage: 'tr' | 'ao',
    decision: 'Approved' | 'Rejected',
    remarks: string
  ) => boolean;
  onSwitchAccount: () => void;
}

type SchoolBatchFilter = 'all' | 'ready' | 'approved' | 'rejected';
type SchoolClassFilter = 'all' | 'ready' | 'approved' | 'rejected';

function SchoolStatusBadge({ summary }: { summary: SchoolTrainerBatchSummary }) {
  const status: AoApprovalStageStatus = summary.schoolStatus;
  if (status === 'Waiting') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 whitespace-nowrap dark:text-zinc-400">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Waiting for trainer</span>
      </span>
    );
  }
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          School Approved (<span className="font-mono tabular-nums">{summary.schoolApprovedCount}/{summary.totalClasses}</span>)
        </span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 whitespace-nowrap dark:text-rose-400">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          School Rejected (<span className="font-mono tabular-nums">{summary.schoolRejectedCount}</span>)
        </span>
      </span>
    );
  }
  if (status === 'Partial') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 whitespace-nowrap dark:text-teal-300">
        <span>
          School <span className="font-mono tabular-nums">{summary.schoolApprovedCount}/{summary.trainerApprovedCount}</span> approved
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 whitespace-nowrap dark:text-amber-400">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        Pending School (<span className="font-mono tabular-nums">{summary.schoolPendingCount}</span>)
      </span>
    </span>
  );
}

export function SchoolPortalView({
  schoolId,
  schools,
  trainers,
  sched,
  archived,
  today,
  onDecideEntries,
  onSwitchAccount,
}: SchoolPortalViewProps) {
  const [filter, setFilter] = useState<SchoolBatchFilter>('all');
  const [remarksByTrainer, setRemarksByTrainer] = useState<Record<number, string>>({});
  const [selectedTrainerId, setSelectedTrainerId] = useState<number | null>(null);
  const [classFilter, setClassFilter] = useState<SchoolClassFilter>('all');
  const [rejectingEntryId, setRejectingEntryId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const detailRef = useRef<HTMLDivElement | null>(null);

  const overview = useMemo(
    () => computeSchoolApprovalOverview({ schoolId, sched, schools, trainers }),
    [schoolId, sched, schools, trainers]
  );

  const archivedDates = useMemo(() => {
    const activeIds = new Set(sched.entries.map((e) => e.id));
    return getPublishedTrainingDatesForSchool({ schoolId, sched, archived, today }).filter(
      (item) => !activeIds.has(item.id)
    );
  }, [schoolId, sched, archived, today]);

  if (overview.totalClasses === 0 && archivedDates.length === 0) {
    return (
      <section className="rounded-lg border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#11161E]">
        <CalendarDays className="mx-auto h-8 w-8 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-bold text-zinc-900 dark:text-zinc-50">{overview.schoolName} — School Portal</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          No training schedule has been assigned to your school yet.
        </p>
        <button
          type="button"
          onClick={onSwitchAccount}
          className="mt-5 rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
        >
          Switch account
        </button>
      </section>
    );
  }

  const school = schools.find((s) => s.id === schoolId);
  const scheduleSentDate = sched.fw?.ao || sched.fw?.tr || 'Not sent';
  const filteredBatches = overview.trainerBatches.filter((b) => {
    if (filter === 'ready') return b.schoolPendingCount > 0;
    if (filter === 'approved') return b.schoolApprovedCount > 0 && b.schoolPendingCount === 0;
    if (filter === 'rejected') return b.schoolRejectedCount > 0 || b.trainerRejectedCount > 0;
    return true;
  });

  const selectedBatch = overview.trainerBatches.find((b) => b.trainerId === selectedTrainerId) ?? null;

  const filterClassRows = (rows: ClassApprovalRow[]) => {
    if (classFilter === 'ready') return rows.filter((r) => r.aoReady && r.aoDecision.st === 'Pending');
    if (classFilter === 'approved') return rows.filter((r) => r.aoDecision.st === 'Approved');
    if (classFilter === 'rejected') {
      return rows.filter((r) => r.aoDecision.st === 'Rejected' || r.trDecision.st === 'Rejected');
    }
    return rows;
  };

  const handleToggleInspect = (trainerId: number) => {
    setSelectedTrainerId((prev) => {
      const next = prev === trainerId ? null : trainerId;
      if (next !== null) {
        window.requestAnimationFrame(() => {
          detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
      return next;
    });
  };

  const handleConfirmEntryReject = () => {
    if (rejectingEntryId === null) return;
    if (onDecideEntries([rejectingEntryId], 'ao', 'Rejected', rejectReason)) {
      setRejectingEntryId(null);
      setRejectReason('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Overview Stats */}
      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 p-5 sm:px-6 dark:border-zinc-800">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {overview.schoolName} — School Approval Portal
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Approve trainer-verified classes as they arrive. HQ Admin can publish immediately as your school approvals
              are submitted.
            </p>
          </div>
          <div className="flex flex-col items-end gap-0.5 text-right shrink-0">
            <span className="font-mono text-xs font-semibold text-teal-700 tabular-nums dark:text-teal-300">
              {overview.pendingSchoolReviewCount} ready for school review
            </span>
            <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              Schedule Sent Date: {scheduleSentDate}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y divide-zinc-200 sm:grid-cols-3 xl:grid-cols-5 xl:divide-y-0 sm:divide-x dark:divide-zinc-800">
          <div className="p-4 sm:px-5">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Trainer verified</p>
            <p className="mt-1 font-mono text-xl font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
              {overview.trainerApprovedCount} / {overview.totalClasses}
            </p>
            <p className="mt-0.5 font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {overview.trainerUnapprovedCount} waiting/rejected
            </p>
          </div>
          <div className="p-4 sm:px-5">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Pending School review</p>
            <p className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums dark:text-amber-400">
              {overview.pendingSchoolReviewCount}
            </p>
          </div>
          <div className="p-4 sm:px-5">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">School Approved</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {overview.schoolApprovedCount}
            </p>
          </div>
          <div className="p-4 sm:px-5">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">School Rejected</p>
            <p className="mt-1 font-mono text-xl font-bold text-rose-700 tabular-nums dark:text-rose-400">
              {overview.schoolRejectedCount}
            </p>
          </div>
          <div className="p-4 sm:px-5">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Published by Admin</p>
            <p className="mt-1 font-mono text-xl font-bold text-teal-700 tabular-nums dark:text-teal-300">
              {overview.publishedCount} / {overview.totalClasses}
            </p>
            <p className="mt-0.5 font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {overview.publishPendingCount} pending
            </p>
          </div>
        </div>
      </section>

      {overview.totalClasses > 0 && !overview.anyTrainerApprovedClasses && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-5 py-3.5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
          No trainer-approved classes are ready for your school review yet. Once trainers sign in and approve classes,
          they will unlock here immediately.
        </div>
      )}

      {overview.totalClasses > 0 && (
        <>
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">Assigned training review</h2>
            <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#11161E]">
              {(
                [
                  { id: 'all', label: `All (${overview.trainerBatches.length})` },
                  {
                    id: 'ready',
                    label: `Ready for School (${overview.trainerBatches.filter((b) => b.schoolPendingCount > 0).length})`,
                  },
                  {
                    id: 'approved',
                    label: `School Approved (${
                      overview.trainerBatches.filter((b) => b.schoolApprovedCount > 0 && b.schoolPendingCount === 0)
                        .length
                    })`,
                  },
                  {
                    id: 'rejected',
                    label: `Rejected (${
                      overview.trainerBatches.filter((b) => b.schoolRejectedCount > 0 || b.trainerRejectedCount > 0)
                        .length
                    })`,
                  },
                ] as { id: SchoolBatchFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    filter === f.id
                      ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-zinc-950'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Column School Review Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredBatches.map((summary) => {
              const isSelected = selectedTrainerId === summary.trainerId;
              const pendingIds = summary.classes
                .filter((c) => c.trDecision.st === 'Approved' && c.aoDecision.st === 'Pending')
                .map((c) => c.entry.id);
              const remark = remarksByTrainer[summary.trainerId] ?? '';

              return (
                <article
                  key={summary.trainerId}
                  className={`flex flex-col justify-between rounded-lg border bg-white p-4 transition-colors dark:bg-[#11161E] ${
                    isSelected
                      ? 'border-teal-600 ring-1 ring-teal-600/20 dark:border-teal-400 dark:ring-teal-400/20'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-zinc-900 truncate dark:text-zinc-50">
                          {summary.trainerName}
                        </h3>
                        <p className="mt-0.5 font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                          Trainer: {summary.trainerApprovedCount}/{summary.totalClasses} · Published:{' '}
                          {summary.publishedCount}/{summary.totalClasses}
                        </p>
                      </div>
                      <SchoolStatusBadge summary={summary} />
                    </div>

                    {/* Trainer, Date, Subject, Time, Schedule Sent & Decision Dates */}
                    <dl className="grid grid-cols-1 gap-1.5 border-y border-zinc-100 py-2.5 text-xs dark:border-zinc-800">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">Trainer Name</dt>
                        <dd className="text-right font-semibold text-zinc-900 truncate dark:text-zinc-100">
                          {summary.trainerName}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">Date</dt>
                        <dd className="text-right font-mono font-medium text-zinc-800 tabular-nums dark:text-zinc-200">
                          {summary.dateRange}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">Subject</dt>
                        <dd className="text-right font-semibold text-teal-700 dark:text-teal-300">
                          {summary.subjectsLabel}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">Time</dt>
                        <dd className="text-right font-mono font-medium text-zinc-800 tabular-nums dark:text-zinc-200">
                          {summary.timeRange}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-zinc-100 pt-1.5 dark:border-zinc-800">
                        <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">Schedule Sent Date</dt>
                        <dd className="text-right font-mono font-medium text-zinc-800 tabular-nums dark:text-zinc-200">
                          {scheduleSentDate}
                        </dd>
                      </div>
                      {summary.schoolApprovedLastTime && (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">Approved Date</dt>
                          <dd className="text-right font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                            {summary.schoolApprovedLastTime}
                          </dd>
                        </div>
                      )}
                      {summary.schoolRejectedLastTime && (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">Rejected Date</dt>
                          <dd className="text-right font-mono font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                            {summary.schoolRejectedLastTime}
                          </dd>
                        </div>
                      )}
                      {!summary.schoolApprovedLastTime && !summary.schoolRejectedLastTime && (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">
                            Approved / Rejected Date
                          </dt>
                          <dd className="text-right font-mono font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
                            {summary.trainerRejectedLastTime && summary.schoolPendingCount === 0
                              ? `Trainer rejected (${summary.trainerRejectedLastTime})`
                              : 'Pending'}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {/* Session-wise Class, Time & Date Breakdown */}
                    {summary.sessionDetails.length > 0 && (
                      <div className="border-b border-zinc-100 pb-2.5 text-xs dark:border-zinc-800">
                        <p className="font-semibold text-zinc-700 dark:text-zinc-200">Session schedule</p>
                        <div className="mt-1.5 divide-y divide-zinc-100 dark:divide-zinc-800">
                          {summary.sessionDetails.map((ses) => (
                            <div key={`${ses.entryId}-${ses.sessionNumber}`} className="py-1.5 first:pt-0 last:pb-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-teal-700 dark:text-teal-300">
                                  {ses.label}
                                  {summary.classes.length > 1 ? ` · ${ses.subject}` : ''}
                                </span>
                                <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                                  {ses.formattedDate}
                                </span>
                              </div>
                              <div className="mt-0.5 flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-zinc-700 dark:text-zinc-200">
                                  Class: {ses.classesLabel}
                                </span>
                                <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                                  {ses.timeRange}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 3-Cell Summary */}
                    <div className="grid grid-cols-3 divide-x divide-zinc-100 py-1 text-center dark:divide-zinc-800">
                      <div className="px-2">
                        <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {summary.schoolApprovedCount}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">School Approved</p>
                      </div>
                      <div className="px-2">
                        <p className="font-mono text-sm font-bold text-amber-700 tabular-nums dark:text-amber-400">
                          {summary.schoolPendingCount}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">Ready for School</p>
                      </div>
                      <div className="px-2">
                        <p
                          className={`font-mono text-sm font-bold tabular-nums ${
                            summary.schoolRejectedCount > 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {summary.schoolRejectedCount}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">School Rejected</p>
                      </div>
                    </div>

                    {summary.rejectionNotes.length > 0 && (
                      <div className="border-t border-rose-200 pt-2 text-xs text-rose-800 dark:border-rose-900/50 dark:text-rose-200">
                        <p className="font-semibold">Rejections ({summary.rejectionNotes.length}):</p>
                        <ul className="mt-1 space-y-1">
                          {summary.rejectionNotes.map((note) => (
                            <li key={`${note.stage}-${note.entryId}`} className="tabular-nums leading-snug">
                              <span className="font-semibold">{note.stage}:</span>{' '}
                              <span className="font-mono">{formatDisplayDate(note.date)}</span> — &ldquo;{note.reason}&rdquo;
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="space-y-2 pt-1">
                      {pendingIds.length > 0 && (
                        <input
                          type="text"
                          value={remark}
                          onChange={(e) =>
                            setRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: e.target.value }))
                          }
                          placeholder="School remarks (required to reject)"
                          aria-label={`School remarks for ${summary.trainerName}`}
                          className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
                        />
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={pendingIds.length === 0}
                          onClick={() => {
                            if (onDecideEntries(pendingIds, 'ao', 'Approved', remark)) {
                              setRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: '' }));
                            }
                          }}
                          title={
                            pendingIds.length > 0
                              ? `Approve ${pendingIds.length} ready classes`
                              : summary.schoolStatus === 'Approved'
                                ? 'School approved (locked)'
                                : summary.schoolStatus === 'Rejected'
                                  ? 'Rejected items cannot be approved'
                                  : 'Waiting for trainer approval'
                          }
                          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            pendingIds.length > 0
                              ? 'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400'
                              : summary.schoolStatus === 'Approved'
                                ? 'cursor-not-allowed border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'cursor-not-allowed border border-zinc-200 bg-zinc-100 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{pendingIds.length > 0 ? `Approved (${pendingIds.length})` : 'Approved'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={pendingIds.length === 0}
                          onClick={() => {
                            if (onDecideEntries(pendingIds, 'ao', 'Rejected', remark)) {
                              setRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: '' }));
                            }
                          }}
                          title={
                            pendingIds.length > 0
                              ? `Reject ${pendingIds.length} ready classes`
                              : summary.schoolStatus === 'Rejected'
                                ? 'School rejected (locked)'
                                : summary.schoolStatus === 'Approved'
                                  ? 'Approved items cannot be rejected'
                                  : 'Waiting for trainer approval'
                          }
                          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            pendingIds.length > 0
                              ? 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-zinc-900 dark:text-rose-300 dark:hover:bg-rose-950/40'
                              : summary.schoolStatus === 'Rejected'
                                ? 'cursor-not-allowed border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
                                : 'cursor-not-allowed border border-zinc-200 bg-zinc-100 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500'
                          }`}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Rejected</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                      {summary.trainerApprovedLastTime
                        ? `Trainer approved ${summary.trainerApprovedLastTime}`
                        : summary.trainerRejectedLastTime
                          ? `Trainer rejected ${summary.trainerRejectedLastTime}`
                          : 'Waiting for trainer'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleInspect(summary.trainerId)}
                      aria-expanded={isSelected}
                      aria-label={`Inspect classes for ${summary.trainerName}`}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400'
                          : 'text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40'
                      }`}
                    >
                      <span>{isSelected ? 'Hide classes' : `View classes (${summary.totalClasses})`}</span>
                      <ChevronRight
                        className={`h-3.5 w-3.5 transition-transform ${isSelected ? 'rotate-90' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {filteredBatches.length === 0 && (
            <div className="rounded-lg border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#11161E] dark:text-zinc-400">
              No training batches match this filter.
            </div>
          )}

          {/* Selected Trainer Class-by-Class Review Box */}
          {selectedBatch && (
            <div
              ref={detailRef}
              className="rounded-lg border border-teal-500/60 bg-white overflow-hidden dark:border-teal-500/40 dark:bg-[#11161E]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50/70 px-5 py-3.5 dark:border-zinc-800 dark:bg-white/[0.02]">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    School class review: {selectedBatch.trainerName}
                  </h3>
                  <p className="mt-0.5 font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                    Schedule Sent Date: {scheduleSentDate} · Trainer approved {selectedBatch.trainerApprovedCount}/
                    {selectedBatch.totalClasses} · School approved {selectedBatch.schoolApprovedCount} · Published{' '}
                    {selectedBatch.publishedCount}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900">
                    {(
                      [
                        { id: 'all', label: `All (${selectedBatch.totalClasses})` },
                        { id: 'ready', label: `Ready (${selectedBatch.schoolPendingCount})` },
                        { id: 'approved', label: `School Approved (${selectedBatch.schoolApprovedCount})` },
                        {
                          id: 'rejected',
                          label: `Rejected (${selectedBatch.schoolRejectedCount + selectedBatch.trainerRejectedCount})`,
                        },
                      ] as { id: SchoolClassFilter; label: string }[]
                    ).map((cf) => (
                      <button
                        key={cf.id}
                        type="button"
                        onClick={() => setClassFilter(cf.id)}
                        className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          classFilter === cf.id
                            ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-zinc-950'
                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                        }`}
                      >
                        {cf.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTrainerId(null)}
                    aria-label="Close school class details"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50/70 dark:bg-white/[0.02]">
                    <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                      <th className="px-4 py-2.5 font-semibold">Date &amp; Subject</th>
                      <th className="px-4 py-2.5 font-semibold">School &amp; Cluster</th>
                      <th className="px-4 py-2.5 font-semibold">Trainer status</th>
                      <th className="px-4 py-2.5 font-semibold">School status</th>
                      <th className="px-4 py-2.5 font-semibold">Publish</th>
                      <th className="px-4 py-2.5 font-semibold text-right">School Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                    {filterClassRows(selectedBatch.classes).map((row) => {
                      const isRejecting = rejectingEntryId === row.entry.id;
                      const entrySessions = getSchoolEntrySessionDetails(row.entry, school);
                      return (
                        <tr key={row.entry.id} className="align-top hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                          <td className="px-4 py-2.5 tabular-nums">
                            <p className="font-mono font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                              {formatDisplayDate(row.entry.date)}
                            </p>
                            <p className="text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                              {row.entry.subject} · <span className="font-mono">{row.timeSlot}</span>
                            </p>
                            <ul className="mt-1.5 space-y-0.5 text-xs text-zinc-600 dark:text-zinc-300">
                              {entrySessions.map((ses) => (
                                <li key={`${ses.entryId}-${ses.sessionNumber}`} className="whitespace-nowrap">
                                  <span className="font-semibold text-teal-700 dark:text-teal-300">
                                    {ses.label}:
                                  </span>{' '}
                                  {ses.classesLabel} · <span className="font-mono">{ses.timeRange}</span> ·{' '}
                                  <span className="font-mono">{ses.formattedDate}</span>
                                </li>
                              ))}
                            </ul>
                          </td>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-zinc-900 dark:text-zinc-100">{row.schoolName}</p>
                            <p className="text-zinc-500 dark:text-zinc-400">{row.entry.route}</p>
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={row.trDecision.st} />
                            {row.trDecision.time && (
                              <p className="mt-1 font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                                {row.trDecision.st === 'Rejected' ? 'Rejected' : 'Approved'}: {row.trDecision.time}
                              </p>
                            )}
                            {row.trDecision.st === 'Rejected' && (
                              <p className="mt-1 font-medium text-rose-700 dark:text-rose-300">
                                Reason: {row.trDecision.rem || 'No reason provided'}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            {!row.aoReady ? (
                              <span className="text-zinc-400 dark:text-zinc-500">Waiting for trainer</span>
                            ) : (
                              <>
                                <StatusBadge status={row.aoDecision.st} />
                                {row.aoDecision.time && (
                                  <p className="mt-1 font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                                    {row.aoDecision.st === 'Rejected' ? 'Rejected' : 'Approved'}: {row.aoDecision.time}
                                  </p>
                                )}
                                {row.aoDecision.st === 'Rejected' && (
                                  <p className="mt-1 font-medium text-rose-700 dark:text-rose-300">
                                    Reason: {row.aoDecision.rem || 'No reason provided'}
                                  </p>
                                )}
                              </>
                            )}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {row.published ? (
                              <div>
                                <StatusBadge status="Published" />
                                {row.publishTime && (
                                  <p className="mt-1 font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                                    {row.publishTime}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-zinc-400 dark:text-zinc-500">Pending</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              {row.aoReady && row.aoDecision.st === 'Pending' ? (
                                <div className="flex flex-wrap justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onDecideEntries([row.entry.id], 'ao', 'Approved', '')}
                                    className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
                                  >
                                    Approved
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingEntryId(row.entry.id);
                                      setRejectReason('');
                                    }}
                                    className="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-rose-900/60 dark:bg-zinc-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                                  >
                                    Rejected
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                                  {row.aoReady ? 'Locked' : 'Waiting'}
                                </span>
                              )}

                              {isRejecting && (
                                <div className="mt-1 flex flex-wrap items-center justify-end gap-1.5">
                                  <input
                                    type="text"
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                    placeholder="School rejection reason..."
                                    aria-label={`School rejection reason for ${row.schoolName}`}
                                    className="w-48 rounded-md border border-rose-300 bg-white px-2 py-1 text-xs text-zinc-900 focus:border-rose-500 focus:outline-none dark:border-rose-800 dark:bg-zinc-900 dark:text-zinc-100"
                                  />
                                  <button
                                    type="button"
                                    onClick={handleConfirmEntryReject}
                                    className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-800 whitespace-nowrap shrink-0"
                                  >
                                    Confirm reject
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingEntryId(null);
                                      setRejectReason('');
                                    }}
                                    className="rounded-md border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Archived prior published dates for this school, if any */}
      {archivedDates.length > 0 && (
        <section className="rounded-lg border border-zinc-200 bg-white overflow-hidden dark:border-zinc-800 dark:bg-[#11161E]">
          <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
              Previously Published Training Dates (<span className="font-mono tabular-nums">{archivedDates.length}</span>)
            </h2>
          </div>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {archivedDates.map((item) => (
              <div key={item.id} className="flex items-center justify-between px-5 py-3 text-xs font-mono tabular-nums">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">{formatDisplayDate(item.date)}</span>
                <span className="text-zinc-500 dark:text-zinc-400">
                  {item.publishTime ? `Published ${item.publishTime}` : 'Published'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
