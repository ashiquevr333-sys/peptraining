import { useMemo, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { ScheduleState, School, Trainer } from '../types/scheduler';
import { computeApprovalOverview } from '../utils/approvals';
import { DAY_NAMES, formatDisplayDate, parseIsoDate } from '../utils/dates';
import { StatusBadge } from './StatusBadge';

interface TrainerPortalViewProps {
  trainerId: number;
  sched: ScheduleState;
  schools: School[];
  trainers: Trainer[];
  onDecideEntries: (entryIds: number[], stage: 'tr' | 'ao', decision: 'Approved' | 'Rejected', remarks: string) => boolean;
  onSwitchAccount: () => void;
}

type TrainerClassFilter = 'all' | 'approved' | 'pending' | 'rejected';

export function TrainerPortalView({
  trainerId,
  sched,
  schools,
  trainers,
  onDecideEntries,
  onSwitchAccount,
}: TrainerPortalViewProps) {
  const [filter, setFilter] = useState<TrainerClassFilter>('all');
  const [batchRemarks, setBatchRemarks] = useState('');
  const [rejectingEntryId, setRejectingEntryId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const trainer = trainers.find((t) => t.id === trainerId);
  const overview = useMemo(() => computeApprovalOverview(sched, schools, trainers), [sched, schools, trainers]);
  const summary = overview.trainerSummaries.find((s) => s.trainerId === trainerId) ?? null;

  const fwTr = Boolean(sched.fw?.tr);

  if (!sched.entries.length || !summary) {
    return (
      <section className="rounded-lg border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#11161E]">
        <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
          Trainer Approval Portal: {trainer?.name ?? 'Trainer'}
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          No training classes are currently assigned to your account.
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

  const pendingIds = summary.classes
    .filter((c) => c.trDecision.st === 'Pending')
    .map((c) => c.entry.id);

  const visibleClasses = summary.classes.filter((c) => {
    if (filter === 'approved') return c.trDecision.st === 'Approved';
    if (filter === 'pending') return c.trDecision.st === 'Pending';
    if (filter === 'rejected') return c.trDecision.st === 'Rejected';
    return true;
  });

  const handleConfirmSingleReject = () => {
    if (rejectingEntryId === null) return;
    if (onDecideEntries([rejectingEntryId], 'tr', 'Rejected', rejectReason)) {
      setRejectingEntryId(null);
      setRejectReason('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Trainer Stats */}
      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 p-5 sm:px-6 dark:border-zinc-800">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {summary.trainerName} — My Training Approvals
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Approve or reject your assigned training classes. Decisions are locked once submitted.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
              <span>
                <strong className="font-sans font-semibold text-zinc-800 dark:text-zinc-200">Schedule Sent Date:</strong>{' '}
                {sched.fw?.tr || 'Not sent'}
              </span>
              {summary.trainerApprovedLastTime && (
                <span className="text-emerald-700 dark:text-emerald-400">
                  <strong className="font-sans font-semibold">Approved Date:</strong> {summary.trainerApprovedLastTime}
                </span>
              )}
              {summary.trainerRejectedLastTime && (
                <span className="text-rose-700 dark:text-rose-400">
                  <strong className="font-sans font-semibold">Rejected Date:</strong> {summary.trainerRejectedLastTime}
                </span>
              )}
              {!summary.trainerApprovedLastTime && !summary.trainerRejectedLastTime && (
                <span>
                  <strong className="font-sans font-semibold text-zinc-800 dark:text-zinc-200">
                    Approved / Rejected Date:
                  </strong>{' '}
                  Pending
                </span>
              )}
            </div>
          </div>
          <StatusBadge
            status={
              summary.publishedCount === summary.totalClasses && summary.totalClasses > 0
                ? 'Published'
                : summary.trainerStatus === 'Approved'
                  ? 'Approved'
                  : summary.trainerStatus === 'Rejected'
                    ? 'Rejected'
                    : 'Pending'
            }
          />
        </div>

        <div className="grid grid-cols-2 divide-y divide-zinc-200 sm:grid-cols-3 xl:grid-cols-6 xl:divide-y-0 sm:divide-x dark:divide-zinc-800">
          <div className="p-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Assigned classes</p>
            <p className="mt-1 font-mono text-xl font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
              {summary.totalClasses}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">My Approved</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {summary.trainerApprovedCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">My Pending</p>
            <p className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums dark:text-amber-400">
              {summary.trainerPendingCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">My Rejected</p>
            <p className="mt-1 font-mono text-xl font-bold text-rose-700 tabular-nums dark:text-rose-400">
              {summary.trainerRejectedCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">School Approved</p>
            <p className="mt-1 font-mono text-xl font-bold text-teal-700 tabular-nums dark:text-teal-300">
              {summary.aoApprovedCount} / {summary.totalClasses}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Published</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {summary.publishedCount} / {summary.totalClasses}
            </p>
            <p className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {summary.publishPendingCount} pending
            </p>
          </div>
        </div>
      </section>

      {!fwTr && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-5 py-3.5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
          Waiting for HQ Admin to forward this schedule for trainer approvals. You can preview your upcoming classes
          below.
        </div>
      )}

      {/* Batch Action Box for Pending Classes */}
      {fwTr && pendingIds.length > 0 && (
        <section className="rounded-lg border border-teal-500/60 bg-white p-5 dark:border-teal-500/40 dark:bg-[#11161E]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Pending class approvals (<span className="font-mono tabular-nums">{pendingIds.length}</span>)
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Approve all pending classes together, or review each class individually below.
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={batchRemarks}
              onChange={(e) => setBatchRemarks(e.target.value)}
              placeholder="Remarks (required to reject)"
              aria-label="Trainer batch remarks"
              className="flex-1 min-w-[220px] rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
            />
            <button
              type="button"
              onClick={() => {
                if (onDecideEntries(pendingIds, 'tr', 'Approved', batchRemarks)) {
                  setBatchRemarks('');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {pendingIds.length < summary.totalClasses
                  ? `Approve pending (${pendingIds.length})`
                  : `Approve all (${pendingIds.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onDecideEntries(pendingIds, 'tr', 'Rejected', batchRemarks)) {
                  setBatchRemarks('');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-rose-900/60 dark:bg-zinc-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Reject pending ({pendingIds.length})</span>
            </button>
          </div>
        </section>
      )}

      {/* Class-by-class table */}
      <section className="rounded-lg border border-zinc-200 bg-white overflow-hidden dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">Assigned classes</h2>

          <div className="flex flex-wrap items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
            {(
              [
                { id: 'all', label: `All (${summary.totalClasses})` },
                { id: 'approved', label: `Approved (${summary.trainerApprovedCount})` },
                { id: 'pending', label: `Pending (${summary.trainerPendingCount})` },
                { id: 'rejected', label: `Rejected (${summary.trainerRejectedCount})` },
              ] as { id: TrainerClassFilter; label: string }[]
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

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50/70 dark:bg-white/[0.02]">
              <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="px-4 py-3 font-semibold">Date &amp; Subject</th>
                <th className="px-4 py-3 font-semibold">School &amp; Cluster</th>
                <th className="px-4 py-3 font-semibold">My approval</th>
                <th className="px-4 py-3 font-semibold">School approval</th>
                <th className="px-4 py-3 font-semibold">Schedule status</th>
                {fwTr && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {visibleClasses.map((row) => {
                const isRejecting = rejectingEntryId === row.entry.id;
                return (
                  <tr key={row.entry.id} className="align-top hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      <p className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                        {DAY_NAMES[parseIsoDate(row.entry.date).getDay()]} {formatDisplayDate(row.entry.date)}
                      </p>
                      <p className="text-zinc-500 dark:text-zinc-400">
                        {row.entry.subject} · <span className="font-mono">{row.entry.sessions} sess</span>
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">{row.schoolName}</p>
                      <p className="text-zinc-500 dark:text-zinc-400">{row.entry.route}</p>
                    </td>
                    <td className="px-4 py-3">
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
                    <td className="px-4 py-3">
                      {!row.aoReady ? (
                        <span className="text-zinc-400 dark:text-zinc-500">Waiting for my approval</span>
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
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.published ? (
                        <StatusBadge status="Published" />
                      ) : (
                        <span className="text-zinc-500 dark:text-zinc-400">Not published</span>
                      )}
                    </td>
                    {fwTr && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          {row.trDecision.st === 'Pending' ? (
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onDecideEntries([row.entry.id], 'tr', 'Approved', '')}
                                className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
                              >
                                Approve class
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingEntryId(row.entry.id);
                                  setRejectReason('');
                                }}
                                className="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-rose-900/60 dark:bg-zinc-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                              >
                                Reject class
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">Locked</span>
                          )}

                          {isRejecting && (
                            <div className="mt-1 flex flex-wrap items-center justify-end gap-1.5">
                              <input
                                type="text"
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="Rejection reason..."
                                aria-label={`Rejection reason for ${row.schoolName}`}
                                className="w-48 rounded-md border border-rose-300 bg-white px-2 py-1 text-xs text-zinc-900 focus:border-rose-500 focus:outline-none dark:border-rose-800 dark:bg-zinc-900 dark:text-zinc-100"
                              />
                              <button
                                type="button"
                                onClick={handleConfirmSingleReject}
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
                    )}
                  </tr>
                );
              })}

              {visibleClasses.length === 0 && (
                <tr>
                  <td colSpan={fwTr ? 6 : 5} className="px-4 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No classes match this filter.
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
