import { useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarOff, Check, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import type { CommonLeave, ScheduleEntry } from '../types/scheduler';
import { DAY_NAMES, diffDays, formatDisplayDate, parseIsoDate } from '../utils/dates';

interface CommonLeavesViewProps {
  commonLeaves: CommonLeave[];
  entries: ScheduleEntry[];
  onAddLeave: (fromDate: string, toDate: string, reason: string) => boolean;
  onEditLeave: (id: string, fromDate: string, toDate: string, reason: string) => boolean;
  onRemoveLeave: (id: string) => void;
  embedded?: boolean;
}

function formatLeaveRange(fromDate: string, toDate: string): string {
  return fromDate === toDate
    ? formatDisplayDate(fromDate)
    : `${formatDisplayDate(fromDate)} – ${formatDisplayDate(toDate)}`;
}

export function CommonLeavesView({
  commonLeaves,
  entries,
  onAddLeave,
  onEditLeave,
  onRemoveLeave,
  embedded = false,
}: CommonLeavesViewProps) {
  const [newFromDate, setNewFromDate] = useState('');
  const [newToDate, setNewToDate] = useState('');
  const [newReason, setNewReason] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFromDate, setEditFromDate] = useState('');
  const [editToDate, setEditToDate] = useState('');
  const [editReason, setEditReason] = useState('');
  const [editError, setEditError] = useState('');

  const handleNewFromChange = (val: string) => {
    setNewFromDate(val);
    if (val && (!newToDate || newToDate < val)) {
      setNewToDate(val);
    }
    if (error) setError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const fromVal = newFromDate.trim();
    const toVal = (newToDate.trim() || fromVal);
    const reasonVal = newReason.trim().replace(/\s+/g, ' ');
    if (!fromVal) {
      setError('Select a From date.');
      return;
    }
    if (toVal < fromVal) {
      setError('To date cannot be earlier than From date.');
      return;
    }
    const overlap = commonLeaves.find((l) => l.fromDate <= toVal && fromVal <= l.toDate);
    if (overlap) {
      setError(`Overlaps with existing Common Leave (${formatLeaveRange(overlap.fromDate, overlap.toDate)}).`);
      return;
    }
    const ok = onAddLeave(fromVal, toVal, reasonVal);
    if (ok) {
      setNewFromDate('');
      setNewToDate('');
      setNewReason('');
      setError('');
    }
  };

  const startEdit = (leave: CommonLeave) => {
    setEditingId(leave.id);
    setEditFromDate(leave.fromDate);
    setEditToDate(leave.toDate);
    setEditReason(leave.reason);
    setEditError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditFromDate('');
    setEditToDate('');
    setEditReason('');
    setEditError('');
  };

  const saveEdit = (leave: CommonLeave) => {
    const nextFrom = editFromDate.trim();
    const nextTo = editToDate.trim() || nextFrom;
    const nextReason = editReason.trim().replace(/\s+/g, ' ');
    if (!nextFrom) {
      setEditError('From date cannot be empty.');
      return;
    }
    if (nextTo < nextFrom) {
      setEditError('To date cannot be earlier than From date.');
      return;
    }
    const overlap = commonLeaves.find(
      (l) => l.id !== leave.id && l.fromDate <= nextTo && nextFrom <= l.toDate
    );
    if (overlap) {
      setEditError(`Overlaps with existing Common Leave (${formatLeaveRange(overlap.fromDate, overlap.toDate)}).`);
      return;
    }
    if (nextFrom === leave.fromDate && nextTo === leave.toDate && nextReason === leave.reason) {
      cancelEdit();
      return;
    }
    const ok = onEditLeave(leave.id, nextFrom, nextTo, nextReason);
    if (ok) {
      cancelEdit();
    }
  };

  const trimmedSearch = search.trim().toLowerCase();
  const filtered = commonLeaves.filter((leave) => {
    if (!trimmedSearch) return true;
    const formattedFrom = formatDisplayDate(leave.fromDate).toLowerCase();
    const formattedTo = formatDisplayDate(leave.toDate).toLowerCase();
    const fromDayName = DAY_NAMES[parseIsoDate(leave.fromDate).getDay()].toLowerCase();
    const toDayName = DAY_NAMES[parseIsoDate(leave.toDate).getDay()].toLowerCase();
    return (
      leave.fromDate.toLowerCase().includes(trimmedSearch) ||
      leave.toDate.toLowerCase().includes(trimmedSearch) ||
      formattedFrom.includes(trimmedSearch) ||
      formattedTo.includes(trimmedSearch) ||
      fromDayName.includes(trimmedSearch) ||
      toDayName.includes(trimmedSearch) ||
      leave.reason.toLowerCase().includes(trimmedSearch)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        {embedded ? (
          <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Common Leave</h2>
        ) : (
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Common Leave</h1>
        )}
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Add, edit, or remove common leave date ranges (public holidays or non-training days) skipped across all schools
          and trainers during scheduling.
        </p>
      </div>

      {/* Add Common Leave Form */}
      <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#11161E]">
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
          <label className="flex w-44 flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            <span>From date</span>
            <input
              type="date"
              value={newFromDate}
              onChange={(e) => handleNewFromChange(e.target.value)}
              aria-label="Common leave from date"
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm tabular-nums text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400 dark:focus:bg-zinc-950"
            />
          </label>

          <label className="flex w-44 flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            <span>To date</span>
            <input
              type="date"
              value={newToDate}
              min={newFromDate || undefined}
              onChange={(e) => {
                setNewToDate(e.target.value);
                if (error) setError('');
              }}
              aria-label="Common leave to date"
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm tabular-nums text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400 dark:focus:bg-zinc-950"
            />
          </label>

          <label className="flex flex-1 min-w-[220px] flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            <span>Reason / occasion</span>
            <input
              type="text"
              value={newReason}
              onChange={(e) => {
                setNewReason(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Republic Day, Eid Holiday, Vacation Break"
              aria-label="Common leave reason"
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400 dark:focus:bg-zinc-950"
            />
          </label>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add leave</span>
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
            {error}
          </p>
        )}
      </section>

      {/* Common Leaves Table */}
      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search leave dates or reason..."
              aria-label="Search common leave"
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400 dark:focus:bg-zinc-950"
            />
          </div>
          <p className="font-mono text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
            {filtered.length} of {commonLeaves.length} leave entr{commonLeaves.length === 1 ? 'y' : 'ies'}
          </p>
        </div>

        {editError && (
          <p
            role="alert"
            className="border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {editError}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50/70 dark:bg-white/[0.02]">
              <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="w-12 px-5 py-2.5">#</th>
                <th className="px-4 py-2.5">From date</th>
                <th className="px-4 py-2.5">To date</th>
                <th className="px-4 py-2.5 text-right">Days</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5 text-right">Scheduled entries</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {filtered.map((leave, idx) => {
                const isEditing = editingId === leave.id;
                const scheduledOnRange = entries.filter(
                  (e) => e.status !== 'cancel' && leave.fromDate <= e.date && e.date <= leave.toDate
                ).length;
                const fromDayLabel = DAY_NAMES[parseIsoDate(leave.fromDate).getDay()];
                const toDayLabel = DAY_NAMES[parseIsoDate(leave.toDate).getDay()];
                const activeFrom = isEditing ? editFromDate : leave.fromDate;
                const activeTo = isEditing ? editToDate || editFromDate : leave.toDate;
                const dayCount =
                  activeFrom && activeTo && activeTo >= activeFrom ? diffDays(activeTo, activeFrom) + 1 : 0;
                const rangeLabel = formatLeaveRange(leave.fromDate, leave.toDate);

                return (
                  <tr
                    key={leave.id}
                    className={
                      isEditing
                        ? 'bg-teal-50/50 dark:bg-teal-950/25'
                        : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                    }
                  >
                    <td className="px-5 py-3 font-mono text-xs font-medium tabular-nums text-zinc-400 align-middle">
                      {idx + 1}
                    </td>

                    <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-zinc-100 align-middle whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="date"
                          value={editFromDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditFromDate(val);
                            if (val && (!editToDate || editToDate < val)) {
                              setEditToDate(val);
                            }
                            if (editError) setEditError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEdit(leave);
                            } else if (e.key === 'Escape') {
                              cancelEdit();
                            }
                          }}
                          aria-label={`Edit from date for ${rangeLabel}`}
                          className="rounded-md border border-teal-600 bg-white px-2.5 py-1.5 font-mono text-sm font-semibold tabular-nums text-zinc-900 focus:outline-none dark:border-teal-400 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      ) : (
                        <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                          <CalendarOff
                            className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                            aria-hidden="true"
                          />
                          <span>{formatDisplayDate(leave.fromDate)}</span>
                          <span className="font-sans text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            ({fromDayLabel})
                          </span>
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-zinc-100 align-middle whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="date"
                          value={editToDate}
                          min={editFromDate || undefined}
                          onChange={(e) => {
                            setEditToDate(e.target.value);
                            if (editError) setEditError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEdit(leave);
                            } else if (e.key === 'Escape') {
                              cancelEdit();
                            }
                          }}
                          aria-label={`Edit to date for ${rangeLabel}`}
                          className="rounded-md border border-teal-600 bg-white px-2.5 py-1.5 font-mono text-sm font-semibold tabular-nums text-zinc-900 focus:outline-none dark:border-teal-400 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <span>{formatDisplayDate(leave.toDate)}</span>
                          <span className="font-sans text-xs font-medium text-zinc-500 dark:text-zinc-400">
                            ({toDayLabel})
                          </span>
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300 align-middle whitespace-nowrap">
                      {dayCount > 0 ? `${dayCount} day${dayCount === 1 ? '' : 's'}` : '—'}
                    </td>

                    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-200 align-middle">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editReason}
                          onChange={(e) => {
                            setEditReason(e.target.value);
                            if (editError) setEditError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEdit(leave);
                            } else if (e.key === 'Escape') {
                              cancelEdit();
                            }
                          }}
                          placeholder="Reason / occasion"
                          aria-label={`Edit reason for ${rangeLabel}`}
                          className="w-full max-w-xs rounded-md border border-teal-600 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:outline-none dark:border-teal-400 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      ) : (
                        <span>{leave.reason || 'Common Leave'}</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right font-mono tabular-nums align-middle whitespace-nowrap">
                      {scheduledOnRange > 0 ? (
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {scheduledOnRange} scheduled
                        </span>
                      ) : (
                        <span className="text-zinc-500 dark:text-zinc-400">0</span>
                      )}
                    </td>

                    <td className="px-5 py-3 text-right whitespace-nowrap align-middle">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => saveEdit(leave)}
                            aria-label={`Save leave ${rangeLabel}`}
                            className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            aria-label={`Cancel editing leave ${rangeLabel}`}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(leave)}
                            aria-label={`Edit leave ${rangeLabel}`}
                            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveLeave(leave.id)}
                            aria-label={`Remove leave ${rangeLabel}`}
                            className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-rose-900/60 dark:bg-zinc-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    {commonLeaves.length === 0
                      ? 'No common leaves added yet. Select From date and To date above to exclude a period from scheduling.'
                      : 'No common leave periods match your search.'}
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
