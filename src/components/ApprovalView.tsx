import { useState } from 'react';
import { CheckCircle2, Send, XCircle } from 'lucide-react';
import type { ApprovalItem, ScheduleState, TabId } from '../types/scheduler';
import { getOverallApprovalStatus, isSchedulePublished } from '../utils/scheduler';
import { StatusBadge } from './StatusBadge';

interface ApprovalViewProps {
  sched: ScheduleState;
  onForward: (stage: 'tr' | 'ao' | 'pub') => void;
  onDecide: (index: number, decision: 'Approved' | 'Rejected', remarks: string) => boolean;
  onNavigate: (tab: TabId) => void;
}

export function ApprovalView({ sched, onForward, onDecide, onNavigate }: ApprovalViewProps) {
  const [remarksByIdx, setRemarksByIdx] = useState<Record<number, string>>({});

  if (!sched.appr.length) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">Approval workflow</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Generate a training schedule first to start trainer, AO, and final approvals.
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
  const trainerItems = sched.appr.filter((a) => a.k.startsWith('t'));
  const aoItem = sched.appr.find((a) => a.k === 'ao');
  const finalItem = sched.appr.find((a) => a.k === 'fin');
  const allTrainersApproved = trainerItems.every((a) => a.st === 'Approved');
  const published = isSchedulePublished(sched);
  const overall = getOverallApprovalStatus(sched);

  const renderApprovalCard = (item: ApprovalItem) => {
    const idx = sched.appr.indexOf(item);
    const rem = remarksByIdx[idx] ?? '';
    return (
      <div
        key={item.k}
        className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</p>
          <StatusBadge status={item.st} />
        </div>

        {item.time && (
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {item.st} on {item.time}
            {item.rem ? ` · Remarks: ${item.rem}` : ''}
          </p>
        )}

        {item.st !== 'Approved' && !published && (
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={rem}
              onChange={(e) => setRemarksByIdx((prev) => ({ ...prev, [idx]: e.target.value }))}
              placeholder="Remarks (required to reject)"
              aria-label={`Remarks for ${item.label}`}
              className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              onClick={() => onDecide(idx, 'Approved', rem.trim())}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Approve</span>
            </button>
            <button
              type="button"
              onClick={() => onDecide(idx, 'Rejected', rem.trim())}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reject</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Approval workflow</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Forward to trainers, then to the AO, complete final approval, and publish. If anyone rejects, adjust the
              schedule and restart approvals.
            </p>
          </div>
          <StatusBadge status={overall} />
        </div>

        {/* Stage 1: Trainers */}
        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">1. Trainer approvals</h2>
            {fw.tr ? (
              <span className="text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                Forwarded {fw.tr}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onForward('tr')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Forward to trainers</span>
              </button>
            )}
          </div>

          {fw.tr && <div className="space-y-3">{trainerItems.map(renderApprovalCard)}</div>}
        </div>

        {/* Stage 2: AO */}
        {fw.tr && aoItem && (
          <div className="mt-6 space-y-3 border-t border-slate-200 pt-6 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">2. Academic Officer (AO) approval</h2>
              {fw.ao ? (
                <span className="text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                  Forwarded {fw.ao}
                </span>
              ) : allTrainersApproved ? (
                <button
                  type="button"
                  onClick={() => onForward('ao')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Forward to AO</span>
                </button>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Waiting for every trainer to approve
                </span>
              )}
            </div>

            {fw.ao && renderApprovalCard(aoItem)}
          </div>
        )}

        {/* Stage 3: Final Approval */}
        {fw.ao && aoItem?.st === 'Approved' && finalItem && (
          <div className="mt-6 space-y-3 border-t border-slate-200 pt-6 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">3. Final approval</h2>
            {renderApprovalCard(finalItem)}
          </div>
        )}

        {/* Stage 4: Publish */}
        {fw.ao && aoItem?.st === 'Approved' && finalItem?.st === 'Approved' && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">4. Publish official schedule</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Publishing records all scheduled visits in the official trainer history log.
              </p>
            </div>
            {sched.pub ? (
              <span className="text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                Published {sched.pub}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onForward('pub')}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Publish schedule
              </button>
            )}
          </div>
        )}

        {published && (
          <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
            Published. This is now the official training schedule.
          </div>
        )}
      </section>
    </div>
  );
}
