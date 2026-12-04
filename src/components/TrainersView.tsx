import { useState } from 'react';
import { Edit3 } from 'lucide-react';
import { SUBJECTS } from '../data/seed';
import type { PayType, School, SubjectCode, Trainer } from '../types/scheduler';
import { DAY_NAMES, formatInr, TRAINING_WEEKDAYS } from '../utils/dates';
import { getUniqueRoutes } from '../utils/scheduler';

interface TrainersViewProps {
  trainers: Trainer[];
  schools: School[];
  onSaveTrainer: (updated: Trainer) => void;
  embedded?: boolean;
}

export function TrainersView({ trainers, schools, onSaveTrainer, embedded = false }: TrainersViewProps) {
  const [editing, setEditing] = useState<Trainer | null>(null);
  const routes = getUniqueRoutes(schools);

  const startEdit = (t: Trainer) => {
    setEditing({
      ...t,
      subjects: [...t.subjects],
      rts: [...t.rts],
      avd: [...t.avd],
    });
  };

  const toggleSubject = (subj: SubjectCode) => {
    if (!editing) return;
    const subjects = editing.subjects.includes(subj)
      ? editing.subjects.filter((s) => s !== subj)
      : [...editing.subjects, subj];
    setEditing({ ...editing, subjects });
  };

  const toggleRoute = (route: string) => {
    if (!editing) return;
    const rts = editing.rts.includes(route)
      ? editing.rts.filter((r) => r !== route)
      : [...editing.rts, route];
    setEditing({ ...editing, rts });
  };

  const toggleDay = (day: number) => {
    if (!editing) return;
    const avd = editing.avd.includes(day)
      ? editing.avd.filter((d) => d !== day)
      : [...editing.avd, day].sort((a, b) => a - b);
    setEditing({ ...editing, avd });
  };

  return (
    <div className="space-y-6">
      <div>
        {embedded ? (
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Trainer settings</h2>
        ) : (
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Trainer settings</h1>
        )}
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage subjects taught, route assignments, weekday availability, school revisit gaps, and compensation rates.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3.5">Trainer</th>
                <th className="px-4 py-3.5">Subjects</th>
                <th className="px-4 py-3.5">Routes</th>
                <th className="px-4 py-3.5">Available days</th>
                <th className="px-4 py-3.5 text-right">Revisit gap</th>
                <th className="px-4 py-3.5">Pay</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {trainers.map((t) => {
                const isEditing = editing?.id === t.id;
                const row = isEditing ? editing : t;

                return (
                  <tr
                    key={t.id}
                    className={
                      isEditing
                        ? 'bg-indigo-50/40 dark:bg-indigo-950/20'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }
                  >
                    <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap align-top dark:text-white">
                      {t.name}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      {isEditing ? (
                        <div className="flex flex-wrap gap-1.5 max-w-[220px]">
                          {SUBJECTS.map((subj) => {
                            const active = row.subjects.includes(subj);
                            return (
                              <button
                                key={subj}
                                type="button"
                                onClick={() => toggleSubject(subj)}
                                className={`rounded-md border px-2 py-1 text-xs font-semibold transition-colors ${
                                  active
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {subj}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-slate-700 dark:text-slate-300">
                          {row.subjects.length ? row.subjects.join(' · ') : <span className="text-slate-400">None</span>}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      {isEditing ? (
                        <div className="flex flex-wrap gap-1.5 max-w-[260px]">
                          {routes.map((r) => {
                            const active = row.rts.includes(r);
                            return (
                              <button
                                key={r}
                                type="button"
                                onClick={() => toggleRoute(r)}
                                className={`rounded-md border px-2 py-1 text-xs font-semibold transition-colors ${
                                  active
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {r}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-slate-700 dark:text-slate-300">
                          {row.rts.length ? row.rts.join(', ') : <span className="text-slate-500">All routes</span>}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      {isEditing ? (
                        <div className="flex flex-wrap gap-1.5 max-w-[220px]">
                          {TRAINING_WEEKDAYS.map((d) => {
                            const active = row.avd.includes(d);
                            return (
                              <button
                                key={d}
                                type="button"
                                onClick={() => toggleDay(d)}
                                className={`rounded-md border px-2 py-1 text-xs font-semibold transition-colors ${
                                  active
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {DAY_NAMES[d]}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-slate-700 dark:text-slate-300">
                          {row.avd.length ? (
                            row.avd.map((d) => DAY_NAMES[d]).join(', ')
                          ) : (
                            <span className="text-slate-500">Any day</span>
                          )}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right tabular-nums align-top">
                      {isEditing ? (
                        <input
                          type="number"
                          min={1}
                          aria-label={`Revisit gap days for ${t.name}`}
                          value={row.gap}
                          onChange={(e) => setEditing({ ...row, gap: Math.max(1, Number(e.target.value) || 1) })}
                          className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      ) : (
                        <span className="text-slate-700 dark:text-slate-300">{row.gap} days</span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      {isEditing ? (
                        <div className="flex flex-col gap-2">
                          <select
                            aria-label={`Pay type for ${t.name}`}
                            value={row.pt}
                            onChange={(e) => setEditing({ ...row, pt: e.target.value as PayType })}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          >
                            <option value="session">Per session</option>
                            <option value="salary">Salary staff</option>
                          </select>
                          <label className="flex flex-col gap-1 text-[11px] text-slate-500">
                            <span>{row.pt === 'salary' ? 'Monthly salary (₹)' : 'Rate per session (₹)'}</span>
                            <input
                              type="number"
                              min={0}
                              value={row.amt}
                              onChange={(e) => setEditing({ ...row, amt: Math.max(0, Number(e.target.value) || 0) })}
                              className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            />
                          </label>
                        </div>
                      ) : (
                        <div className="whitespace-nowrap">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {row.pt === 'salary' ? 'Salary staff' : 'Per session'}
                          </p>
                          <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {row.amt ? `${formatInr(row.amt)} / ${row.pt === 'salary' ? 'month' : 'session'}` : 'Rate not set'}
                          </p>
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-right whitespace-nowrap align-top">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSaveTrainer(row);
                              setEditing(null);
                            }}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(t)}
                          aria-label={`Edit ${t.name}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
