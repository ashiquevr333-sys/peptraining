import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, Send, X, XCircle } from 'lucide-react';
import type { ScheduleState, School, TabId, Trainer } from '../types/scheduler';
import {
  canPublishSchedule,
  computeApprovalOverview,
  type AoApprovalStageStatus,
  type ClassApprovalRow,
  type TrainerApprovalStageStatus,
  type TrainerApprovalSummary,
} from '../utils/approvals';
import { formatDisplayDate } from '../utils/dates';
import { getOverallApprovalStatus, isSchedulePublished } from '../utils/scheduler';
import { StatusBadge } from './StatusBadge';

interface ApprovalViewProps {
  sched: ScheduleState;
  schools: School[];
  trainers: Trainer[];
  onForward: (stage: 'tr' | 'ao' | 'pub') => void;
  onDecideEntries: (entryIds: number[], stage: 'tr' | 'ao', decision: 'Approved' | 'Rejected', remarks: string) => boolean;
  onNavigate: (tab: TabId) => void;
}

type TrainerFilter = 'all' | 'approved' | 'unapproved' | 'rejected';
type ClassFilter = 'all' | 'approved' | 'unapproved' | 'rejected';

function TrainerStageBadge({ summary }: { summary: TrainerApprovalSummary }) {
  const status: TrainerApprovalStageStatus = summary.trainerStatus;
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Approved ({summary.trainerApprovedCount}/{summary.totalClasses})
        </span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Rejected ({summary.trainerRejectedCount}/{summary.totalClasses})
        </span>
      </span>
    );
  }
  if (status === 'Partial') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
        <span>
          Partial ({summary.trainerApprovedCount}/{summary.totalClasses})
        </span>
      </span>
    );
  }
  return <StatusBadge status="Pending" />;
}

function AoStageBadge({ summary }: { summary: TrainerApprovalSummary }) {
  const status: AoApprovalStageStatus = summary.aoStatus;
  if (status === 'Waiting') {
    return (
      <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        AO: Waiting
      </span>
    );
  }
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          AO: Approved ({summary.aoApprovedCount}/{summary.totalClasses})
        </span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>AO: Rejected ({summary.aoRejectedCount})</span>
      </span>
    );
  }
  if (status === 'Partial') {
    return (
      <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
        AO: {summary.aoApprovedCount}/{summary.trainerApprovedCount} ready
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300">
      AO: Pending ({summary.aoPendingCount})
    </span>
  );
}

export function ApprovalView({
  sched,
  schools,
  trainers,
  onForward,
  onDecideEntries,
  onNavigate,
}: ApprovalViewProps) {
  const [remarksByTrainer, setRemarksByTrainer] = useState<Record<number, string>>({});
  const [aoRemarksByTrainer, setAoRemarksByTrainer] = useState<Record<number, string>>({});
  const [trainerFilter, setTrainerFilter] = useState<TrainerFilter>('all');
  const [selectedTrainerId, setSelectedTrainerId] = useState<number | null>(null);
  const [classFilterByTrainer, setClassFilterByTrainer] = useState<Record<number, ClassFilter>>({});
  const [rejectingTarget, setRejectingTarget] = useState<{ entryId: number; stage: 'tr' | 'ao' } | null>(null);
  const [rejectingReason, setRejectingReason] = useState('');
  const detailPanelRef = useRef<HTMLDivElement | null>(null);

  const overview = useMemo(() => computeApprovalOverview(sched, schools, trainers), [sched, schools, trainers]);

  if (!sched.appr.length && !sched.entries.length) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">Approval workflow</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Generate a training schedule first to start trainer and AO approvals before publishing.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Go to Create Schedule
        </button>
      </section>
    );
  }

  const fw = sched.fw ?? {};
  const aoItem = sched.appr.find((a) => a.k === 'ao');
  const published = isSchedulePublished(sched);
  const canPublish = canPublishSchedule(sched, schools, trainers);
  const overall = getOverallApprovalStatus(sched);

  const filteredTrainers = overview.trainerSummaries.filter((t) => {
    if (trainerFilter === 'approved') return t.trainerStatus === 'Approved';
    if (trainerFilter === 'unapproved') return t.trainerStatus !== 'Approved';
    if (trainerFilter === 'rejected') return t.trainerRejectedCount > 0 || t.aoRejectedCount > 0;
    return true;
  });

  const selectedTrainerSummary =
    overview.trainerSummaries.find((t) => t.trainerId === selectedTrainerId) ?? null;

  const handleToggleTrainerInspect = (trainerId: number) => {
    setSelectedTrainerId((prev) => {
      const next = prev === trainerId ? null : trainerId;
      if (next !== null) {
        window.requestAnimationFrame(() => {
          detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
      return next;
    });
  };

  const filterClasses = (rows: ClassApprovalRow[], filter: ClassFilter) => {
    if (filter === 'approved') return rows.filter((r) => r.trDecision.st === 'Approved');
    if (filter === 'unapproved') return rows.filter((r) => r.trDecision.st !== 'Approved');
    if (filter === 'rejected') return rows.filter((r) => r.trDecision.st === 'Rejected' || r.aoDecision.st === 'Rejected');
    return rows;
  };

  const handleConfirmEntryReject = () => {
    if (!rejectingTarget) return;
    const ok = onDecideEntries([rejectingTarget.entryId], rejectingTarget.stage, 'Rejected', rejectingReason);
    if (ok) {
      setRejectingTarget(null);
      setRejectingReason('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Overview Box */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5 sm:px-6 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Approval workflow</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Review trainer &amp; class approvals, track AO sign-off per trainer, and inspect rejection reasons before
              publishing.
            </p>
          </div>
          <StatusBadge status={overall} />
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 xl:grid-cols-4 xl:divide-y-0 sm:divide-x dark:divide-slate-800">
          <div className="p-4 sm:px-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Trainers approved</p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums dark:text-white">
              {overview.trainersFullyApproved} / {overview.totalTrainers}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {overview.trainersPartial} partial · {overview.trainersPending} pending · {overview.trainersRejected} rejected
            </p>
          </div>

          <div className="p-4 sm:px-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Trainer class approvals</p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums dark:text-white">
              {overview.classesTrainerApproved} / {overview.totalClasses}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {overview.classesTrainerPending} pending · {overview.classesTrainerRejected} rejected
            </p>
          </div>

          <div className="p-4 sm:px-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">AO approval progress</p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums dark:text-white">
              {overview.classesAoApproved} / {overview.totalClasses}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {overview.classesAoPendingReview} ready for AO · {overview.classesTrainerUnapproved} waiting for trainer
            </p>
          </div>

          <div className="p-4 sm:px-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Rejected classes</p>
            <p
              className={`mt-1 text-xl font-bold tabular-nums ${
                overview.classesTrainerRejected + overview.classesAoRejected > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {overview.classesTrainerRejected + overview.classesAoRejected}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {overview.classesTrainerRejected} by trainer · {overview.classesAoRejected} by AO
            </p>
          </div>
        </div>
      </section>

      {/* Stage 1: Trainer Boxes */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">1. Trainer &amp; class approvals</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Select a trainer box to inspect approved, pending, and rejected classes with reasons.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              {(
                [
                  { id: 'all', label: `All (${overview.totalTrainers})` },
                  { id: 'approved', label: `Approved (${overview.trainersFullyApproved})` },
                  {
                    id: 'unapproved',
                    label: `Not approved (${overview.totalTrainers - overview.trainersFullyApproved})`,
                  },
                  { id: 'rejected', label: `Rejected (${overview.trainersRejected})` },
                ] as { id: TrainerFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTrainerFilter(f.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    trainerFilter === f.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {fw.tr ? (
              <span className="text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                Forwarded {fw.tr}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onForward('tr')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Forward to trainers</span>
              </button>
            )}
          </div>
        </div>

        {/* Box Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTrainers.map((summary) => {
            const isSelected = selectedTrainerId === summary.trainerId;
            const trainerRemark = remarksByTrainer[summary.trainerId] ?? '';
            const pendingIds = summary.classes
              .filter((c) => c.trDecision.st === 'Pending')
              .map((c) => c.entry.id);
            const approvedPct = summary.totalClasses
              ? Math.round((summary.trainerApprovedCount / summary.totalClasses) * 100)
              : 0;
            const rejectedPct = summary.totalClasses
              ? Math.round((summary.trainerRejectedCount / summary.totalClasses) * 100)
              : 0;

            return (
              <article
                key={summary.trainerId}
                className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition-colors dark:bg-slate-900 ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/15 dark:border-indigo-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  {/* Box Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate dark:text-white">
                        {summary.trainerName}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {summary.totalClasses} {summary.totalClasses === 1 ? 'class' : 'classes'} assigned
                      </p>
                    </div>
                    <TrainerStageBadge summary={summary} />
                  </div>

                  {/* AO status badge row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <AoStageBadge summary={summary} />
                    {summary.trainerLastTime && (
                      <span className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        Updated {summary.trainerLastTime}
                      </span>
                    )}
                  </div>

                  {/* 3-cell class breakdown strip */}
                  <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/70 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
                    <div className="px-2 py-2">
                      <p className="text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {summary.trainerApprovedCount}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Approved</p>
                    </div>
                    <div className="px-2 py-2">
                      <p className="text-sm font-bold text-amber-700 tabular-nums dark:text-amber-400">
                        {summary.trainerPendingCount}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Pending</p>
                    </div>
                    <div className="px-2 py-2">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          summary.trainerRejectedCount > 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {summary.trainerRejectedCount}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Rejected</p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 flex dark:bg-slate-800"
                    aria-hidden="true"
                  >
                    {approvedPct > 0 && <div className="bg-emerald-500" style={{ width: `${approvedPct}%` }} />}
                    {rejectedPct > 0 && <div className="bg-rose-500" style={{ width: `${rejectedPct}%` }} />}
                  </div>

                  {/* Rejection notes inside box */}
                  {summary.rejectionNotes.length > 0 && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200">
                      <p className="font-semibold">
                        Rejection reason{summary.rejectionNotes.length > 1 ? 's' : ''} ({summary.rejectionNotes.length}):
                      </p>
                      <ul className="mt-1 space-y-1">
                        {summary.rejectionNotes.map((note) => (
                          <li key={`${note.stage}-${note.entryId}`} className="tabular-nums leading-snug">
                            <span className="font-semibold">{note.stage}:</span> {note.schoolName} (
                            {formatDisplayDate(note.date)}) — &ldquo;{note.reason}&rdquo;
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Quick Trainer-Level Actions for pending classes */}
                  {fw.tr && !published && pendingIds.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        value={trainerRemark}
                        onChange={(e) =>
                          setRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: e.target.value }))
                        }
                        placeholder="Remarks (required to reject)"
                        aria-label={`Trainer remarks for ${summary.trainerName}`}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (onDecideEntries(pendingIds, 'tr', 'Approved', trainerRemark)) {
                              setRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: '' }));
                            }
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {pendingIds.length < summary.totalClasses
                              ? `Approve pending (${pendingIds.length})`
                              : `Approve all (${pendingIds.length})`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onDecideEntries(pendingIds, 'tr', 'Rejected', trainerRemark)) {
                              setRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: '' }));
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {pendingIds.length < summary.totalClasses ? `Reject (${pendingIds.length})` : 'Reject'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Box Footer */}
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                    {summary.trainerPendingCount === 0
                      ? 'All classes decided'
                      : `${summary.trainerPendingCount} pending decision`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleTrainerInspect(summary.trainerId)}
                    aria-expanded={isSelected}
                    aria-label={`Inspect classes for ${summary.trainerName}`}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50'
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

        {filteredTrainers.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            No trainers match this approval filter.
          </div>
        )}

        {/* Selected Trainer Class-by-Class Detail Box */}
        {selectedTrainerSummary && (
          <div
            ref={detailPanelRef}
            className="rounded-xl border border-indigo-200 bg-white overflow-hidden dark:border-indigo-900/60 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Class-by-class details: {selectedTrainerSummary.trainerName}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {selectedTrainerSummary.totalClasses} total · {selectedTrainerSummary.trainerApprovedCount} approved ·{' '}
                  {selectedTrainerSummary.trainerPendingCount} pending · {selectedTrainerSummary.trainerRejectedCount}{' '}
                  rejected
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  {(
                    [
                      { id: 'all', label: `All (${selectedTrainerSummary.totalClasses})` },
                      { id: 'approved', label: `Approved (${selectedTrainerSummary.trainerApprovedCount})` },
                      { id: 'unapproved', label: `Not approved (${selectedTrainerSummary.trainerUnapprovedCount})` },
                      { id: 'rejected', label: `Rejected (${selectedTrainerSummary.trainerRejectedCount})` },
                    ] as { id: ClassFilter; label: string }[]
                  ).map((cf) => {
                    const activeClassFilter = classFilterByTrainer[selectedTrainerSummary.trainerId] ?? 'all';
                    return (
                      <button
                        key={cf.id}
                        type="button"
                        onClick={() =>
                          setClassFilterByTrainer((prev) => ({
                            ...prev,
                            [selectedTrainerSummary.trainerId]: cf.id,
                          }))
                        }
                        className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                          activeClassFilter === cf.id
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        {cf.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedTrainerId(null)}
                  aria-label="Close class details"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {(() => {
              const activeClassFilter = classFilterByTrainer[selectedTrainerSummary.trainerId] ?? 'all';
              const visibleClasses = filterClasses(selectedTrainerSummary.classes, activeClassFilter);
              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-400">
                        <th className="px-4 py-2.5 font-semibold">Date &amp; Subject</th>
                        <th className="px-4 py-2.5 font-semibold">School &amp; Cluster</th>
                        <th className="px-4 py-2.5 font-semibold">Trainer approval</th>
                        <th className="px-4 py-2.5 font-semibold">AO approval</th>
                        {fw.tr && !published && <th className="px-4 py-2.5 font-semibold text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {visibleClasses.map((row) => {
                        const isRejectingTr =
                          rejectingTarget?.entryId === row.entry.id && rejectingTarget.stage === 'tr';
                        const isRejectingAo =
                          rejectingTarget?.entryId === row.entry.id && rejectingTarget.stage === 'ao';

                        return (
                          <tr key={row.entry.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {formatDisplayDate(row.entry.date)}
                              </p>
                              <p className="text-slate-500 dark:text-slate-400">
                                {row.entry.subject} · {row.entry.sessions} sess
                              </p>
                            </td>
                            <td className="px-4 py-2.5">
                              <p className="font-medium text-slate-900 dark:text-white">{row.schoolName}</p>
                              <p className="text-slate-500 dark:text-slate-400">{row.entry.route}</p>
                            </td>
                            <td className="px-4 py-2.5">
                              <StatusBadge status={row.trDecision.st} />
                              {row.trDecision.time && (
                                <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                                  {row.trDecision.time}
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
                                <span className="text-slate-400 dark:text-slate-500">Waiting for trainer</span>
                              ) : (
                                <>
                                  <StatusBadge status={row.aoDecision.st} />
                                  {row.aoDecision.time && (
                                    <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                                      {row.aoDecision.time}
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
                            {fw.tr && !published && (
                              <td className="px-4 py-2.5 text-right">
                                <div className="flex flex-col items-end gap-1.5">
                                  {row.trDecision.st === 'Pending' ||
                                  (fw.ao && row.aoReady && row.aoDecision.st === 'Pending') ? (
                                    <div className="flex flex-wrap justify-end gap-1.5">
                                      {row.trDecision.st === 'Pending' && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => onDecideEntries([row.entry.id], 'tr', 'Approved', '')}
                                            className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                                          >
                                            Approve class
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setRejectingTarget({ entryId: row.entry.id, stage: 'tr' });
                                              setRejectingReason('');
                                            }}
                                            className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                                          >
                                            Reject class
                                          </button>
                                        </>
                                      )}
                                      {fw.ao && row.aoReady && row.aoDecision.st === 'Pending' && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => onDecideEntries([row.entry.id], 'ao', 'Approved', '')}
                                            className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
                                          >
                                            AO Approve
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setRejectingTarget({ entryId: row.entry.id, stage: 'ao' });
                                              setRejectingReason('');
                                            }}
                                            className="rounded-md border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap dark:border-rose-900/60 dark:text-rose-300"
                                          >
                                            AO Reject
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                                      Locked
                                    </span>
                                  )}

                                  {(isRejectingTr || isRejectingAo) && (
                                    <div className="mt-1 flex flex-wrap items-center justify-end gap-1.5">
                                      <input
                                        type="text"
                                        value={rejectingReason}
                                        onChange={(e) => setRejectingReason(e.target.value)}
                                        placeholder={`${isRejectingAo ? 'AO' : 'Trainer'} rejection reason...`}
                                        aria-label={`Rejection reason for ${row.schoolName}`}
                                        className="w-48 rounded border border-rose-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-rose-500 focus:outline-none dark:border-rose-800 dark:bg-slate-800 dark:text-white"
                                      />
                                      <button
                                        type="button"
                                        onClick={handleConfirmEntryReject}
                                        className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                                      >
                                        Confirm reject
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRejectingTarget(null);
                                          setRejectingReason('');
                                        }}
                                        className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:text-slate-300"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {visibleClasses.length === 0 && (
                        <tr>
                          <td
                            colSpan={fw.tr && !published ? 5 : 4}
                            className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400"
                          >
                            No classes match this filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        )}
      </section>

      {/* Stage 2: AO Per-Trainer Boxes */}
      {fw.tr && aoItem && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                2. Academic Officer (AO) approval
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Review and track AO approval status per trainer as soon as trainers approve classes.
              </p>
            </div>
            {fw.ao ? (
              <span className="text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                Forwarded {fw.ao}
              </span>
            ) : overview.anyTrainerApprovedClasses ? (
              <button
                type="button"
                onClick={() => onForward('ao')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Forward to AO ({overview.classesTrainerApproved} ready)</span>
              </button>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Waiting for at least one trainer to approve
              </span>
            )}
          </div>

          {fw.ao && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {overview.trainerSummaries.map((summary) => {
                const aoPendingIds = summary.classes
                  .filter((c) => c.trDecision.st === 'Approved' && c.aoDecision.st === 'Pending')
                  .map((c) => c.entry.id);
                const aoRemark = aoRemarksByTrainer[summary.trainerId] ?? '';
                const needsAoAction = !published && aoPendingIds.length > 0;
                const aoRejections = summary.rejectionNotes.filter((n) => n.stage === 'AO');

                return (
                  <article
                    key={`ao-${summary.trainerId}`}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate dark:text-white">
                            {summary.trainerName}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            Trainer: {summary.trainerApprovedCount}/{summary.totalClasses} · AO:{' '}
                            {summary.aoApprovedCount}/{summary.totalClasses}
                          </p>
                        </div>
                        <AoStageBadge summary={summary} />
                      </div>

                      {aoRejections.length > 0 && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200">
                          {aoRejections.map((note) => (
                            <p key={note.entryId} className="tabular-nums">
                              {note.schoolName} ({formatDisplayDate(note.date)}) — &ldquo;{note.reason}&rdquo;
                            </p>
                          ))}
                        </div>
                      )}

                      {needsAoAction && (
                        <div className="space-y-2 pt-0.5">
                          <input
                            type="text"
                            value={aoRemark}
                            onChange={(e) =>
                              setAoRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: e.target.value }))
                            }
                            placeholder="AO remarks (required to reject)"
                            aria-label={`AO remarks for ${summary.trainerName}`}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (onDecideEntries(aoPendingIds, 'ao', 'Approved', aoRemark)) {
                                  setAoRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: '' }));
                                }
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>AO Approve ({aoPendingIds.length})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (onDecideEntries(aoPendingIds, 'ao', 'Rejected', aoRemark)) {
                                  setAoRemarksByTrainer((prev) => ({ ...prev, [summary.trainerId]: '' }));
                                }
                              }}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>AO Reject</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
                      <span>{summary.aoLastTime ? `Updated ${summary.aoLastTime}` : 'No AO decision yet'}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Stage 3: Publish Official Schedule */}
      {sched.entries.length > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">3. Publish official schedule</h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {published
                ? 'All scheduled visits are recorded in the official trainer history log.'
                : canPublish
                  ? `Trainer (${overview.classesTrainerApproved}/${overview.totalClasses}) and AO (${overview.classesAoApproved}/${overview.totalClasses}) approvals are complete. You can publish the training schedule now.`
                  : `Available once all trainer and AO approvals are completed (Trainer ${overview.classesTrainerApproved}/${overview.totalClasses} · AO ${overview.classesAoApproved}/${overview.totalClasses}).`}
            </p>
          </div>
          {published ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Published {sched.pub}</span>
            </span>
          ) : canPublish ? (
            <button
              type="button"
              onClick={() => onForward('pub')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Publish schedule</span>
            </button>
          ) : (
            <button
              type="button"
              disabled
              title="Available once all Trainer and AO approvals are completed"
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-slate-200 px-5 py-2 text-sm font-semibold text-slate-500 whitespace-nowrap dark:bg-slate-800 dark:text-slate-500"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Publish schedule</span>
            </button>
          )}
        </section>
      )}

      {published && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          Published. This is now the official training schedule.
        </div>
      )}
    </div>
  );
}
