import { useState } from 'react';
import { Copy, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { CLASS_GROUPS } from '../data/seed';
import type { School } from '../types/scheduler';
import { DAY_NAMES, formatDisplayDate, TRAINING_WEEKDAYS } from '../utils/dates';
import { getUniqueRoutes } from '../utils/scheduler';

interface SchoolsViewProps {
  schools: School[];
  onSaveSchool: (updated: School) => void;
  onCopyToAll: (source: School) => void;
  embedded?: boolean;
}

export function SchoolsView({ schools, onSaveSchool, onCopyToAll, embedded = false }: SchoolsViewProps) {
  const [search, setSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState('');
  const [editing, setEditing] = useState<School | null>(null);
  const [classGroup, setClassGroup] = useState<'LZQ' | 'MZQ' | 'UZQ' | 'All classes'>('LZQ');
  const [divisionsInput, setDivisionsInput] = useState('');

  const routes = getUniqueRoutes(schools);
  const allRoutesWithNext = [...routes, `Route ${routes.length + 1}`];

  const filtered = schools.filter((s) => {
    const matchesSearch = !search.trim() || s.name.toLowerCase().includes(search.toLowerCase());
    const matchesRoute = !routeFilter || s.route === routeFilter;
    return matchesSearch && matchesRoute;
  });

  const startEdit = (school: School) => {
    setEditing({
      ...school,
      days: [...school.days],
      cls: [...school.cls],
      ses: school.ses.map((q) => ({ ...q, c: [...q.c] })),
    });
    setDivisionsInput('');
  };

  const toggleDay = (day: number) => {
    if (!editing) return;
    const days = editing.days.includes(day)
      ? editing.days.filter((d) => d !== day)
      : [...editing.days, day].sort((a, b) => a - b);
    setEditing({ ...editing, days });
  };

  const handleAddDivision = () => {
    if (!editing) return;
    const divs = divisionsInput
      .split(/[,\s]+/)
      .map((z) => z.trim().toUpperCase())
      .filter(Boolean);
    const targetGroups = classGroup === 'All classes' ? [...CLASS_GROUPS] : [classGroup];

    let nextCls = [...editing.cls];
    const nextSes = editing.ses.map((q) => ({ ...q, c: [...q.c] }));

    targetGroups.forEach((grp) => {
      if (divs.length > 0) {
        const newLabels = divs.map((d) => `${grp}-${d}`);
        nextCls = nextCls.filter((c) => c !== grp);
        nextSes.forEach((q) => {
          if (q.c.includes(grp)) {
            q.c = [...q.c.filter((c) => c !== grp), ...newLabels];
          }
        });
        newLabels.forEach((lbl) => {
          if (!nextCls.includes(lbl)) nextCls.push(lbl);
        });
      } else if (!nextCls.includes(grp)) {
        nextCls.push(grp);
      }
    });

    const groupOrder = (c: string) => CLASS_GROUPS.indexOf(c.slice(0, 3) as (typeof CLASS_GROUPS)[number]);
    nextCls.sort((a, b) => groupOrder(a) - groupOrder(b) || a.localeCompare(b));

    setEditing({ ...editing, cls: nextCls, ses: nextSes });
    setDivisionsInput('');
  };

  const removeClass = (clsName: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      cls: editing.cls.filter((c) => c !== clsName),
      ses: editing.ses.map((q) => ({ ...q, c: q.c.filter((c) => c !== clsName) })),
    });
  };

  const toggleSessionClass = (sessionIdx: number, clsName: string) => {
    if (!editing) return;
    const nextSes = editing.ses.map((q) => ({ ...q, c: [...q.c] }));
    const target = nextSes[sessionIdx];
    if (target.c.includes(clsName)) {
      target.c = target.c.filter((c) => c !== clsName);
    } else {
      nextSes.forEach((q) => {
        q.c = q.c.filter((c) => c !== clsName);
      });
      target.c.push(clsName);
    }
    setEditing({ ...editing, ses: nextSes });
  };

  const addSession = () => {
    if (!editing) return;
    setEditing({
      ...editing,
      ses: [...editing.ses, { s: '11:30', e: '12:30', c: [] }],
    });
  };

  const removeSession = (idx: number) => {
    if (!editing) return;
    setEditing({
      ...editing,
      ses: editing.ses.filter((_, i) => i !== idx),
    });
  };

  const updateSessionTime = (idx: number, field: 's' | 'e', value: string) => {
    if (!editing) return;
    const nextSes = editing.ses.map((q, i) => (i === idx ? { ...q, [field]: value } : q));
    setEditing({ ...editing, ses: nextSes });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {embedded ? (
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">School settings</h2>
          ) : (
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">School settings</h1>
          )}
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure training weekdays, revisit intervals, classes, and morning/afternoon sessions per preschool.
          </p>
        </div>
        <p className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
          {filtered.length} of {schools.length} schools shown · {routes.length} routes
        </p>
      </div>

      {/* Editor drawer / panel when editing a school */}
      {editing && (
        <section
          aria-label={`Edit ${editing.name}`}
          className="rounded-xl border border-indigo-300 bg-white p-5 sm:p-6 shadow-sm dark:border-indigo-700 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Editing school</p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{editing.name}</h2>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Route</span>
                <select
                  value={editing.route}
                  onChange={(e) => setEditing({ ...editing, route: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {allRoutesWithNext.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close school editor"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Core schedule parameters */}
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Training days</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {TRAINING_WEEKDAYS.map((day) => {
                  const active = editing.days.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {DAY_NAMES[day]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <span>Next training after (days)</span>
                <input
                  type="number"
                  min={1}
                  value={editing.interval}
                  onChange={(e) => setEditing({ ...editing, interval: Math.max(1, Number(e.target.value) || 1) })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <span>Total sessions needed</span>
                <input
                  type="number"
                  min={1}
                  value={editing.total || editing.ses.length}
                  onChange={(e) => setEditing({ ...editing, total: Math.max(1, Number(e.target.value) || 1) })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <span className="text-[11px] font-normal text-slate-500">
                  {editing.ses.length} / day ={' '}
                  {Math.ceil((editing.total || editing.ses.length) / Math.max(1, editing.ses.length))} day(s) per visit
                </span>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <span>Last training date</span>
                <input
                  type="date"
                  value={editing.last || ''}
                  onChange={(e) => setEditing({ ...editing, last: e.target.value || null })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </div>
          </div>

          {/* Classes & Divisions */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Classes & divisions ({editing.cls.length})
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {editing.cls.length ? (
                editing.cls.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => removeClass(c)}
                    title={`Remove ${c}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                  >
                    <span>{c}</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))
              ) : (
                <span className="text-xs text-slate-500">None yet</span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Class</span>
                <select
                  value={classGroup}
                  onChange={(e) => setClassGroup(e.target.value as typeof classGroup)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="LZQ">LZQ</option>
                  <option value="MZQ">MZQ</option>
                  <option value="UZQ">UZQ</option>
                  <option value="All classes">All classes</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Division(s)</span>
                <input
                  type="text"
                  value={divisionsInput}
                  onChange={(e) => setDivisionsInput(e.target.value)}
                  placeholder="A or A, B, C"
                  className="w-36 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <button
                type="button"
                onClick={handleAddDivision}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add division</span>
              </button>
            </div>
          </div>

          {/* Sessions per day */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sessions per day ({editing.ses.length})
              </h3>
              <button
                type="button"
                onClick={addSession}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add session</span>
              </button>
            </div>

            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {editing.ses.map((q, i) => (
                <div key={i} className="py-4 first:pt-2 last:pb-2">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-wrap items-end gap-4">
                      <div className="w-24">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">Session {i + 1}</p>
                        <p className="text-xs text-slate-500">{i === 0 ? 'Morning' : i === 1 ? 'Afternoon' : 'Extra'}</p>
                      </div>

                      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                        <span>Start</span>
                        <input
                          type="time"
                          value={q.s}
                          onChange={(e) => updateSessionTime(i, 's', e.target.value)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                        <span>End</span>
                        <input
                          type="time"
                          value={q.e}
                          onChange={(e) => updateSessionTime(i, 'e', e.target.value)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeSession(i)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <p className="text-xs text-slate-500">Classes and divisions in this session (tap to assign):</p>
                    {editing.cls.length === 0 ? (
                      <p className="text-xs text-slate-400">Add classes above first.</p>
                    ) : (
                      CLASS_GROUPS.map((grp) => {
                        const list = editing.cls.filter((c) => c.slice(0, 3) === grp);
                        if (!list.length) return null;
                        return (
                          <div key={grp} className="flex flex-wrap items-center gap-1.5">
                            <span className="w-10 text-xs font-bold text-slate-700 dark:text-slate-300">{grp}</span>
                            {list.map((c) => {
                              const active = q.c.includes(c);
                              return (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => toggleSessionClass(i, c)}
                                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                    active
                                      ? 'border-indigo-600 bg-indigo-600 text-white'
                                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  {c === grp ? 'All' : c.slice(4)}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer actions */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onCopyToAll(editing);
                setEditing(null);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy classes and sessions to all schools</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSchool(editing);
                  setEditing(null);
                }}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Save school
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar + Schools Table */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search school name..."
              aria-label="Search school name"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:bg-slate-900"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Route</span>
              <select
                value={routeFilter}
                onChange={(e) => setRouteFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">All routes</option>
                {routes.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3">School</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Training days</th>
                <th className="px-4 py-3 text-right">Interval</th>
                <th className="px-4 py-3">Sessions / day</th>
                <th className="px-4 py-3">Last training</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Classes: {s.cls.join(', ') || 'None'} · Needed: {s.total || s.ses.length}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap dark:text-slate-300">{s.route}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                    {s.days.map((d) => DAY_NAMES[d]).join(', ') || 'None'}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                    {s.interval}d
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {s.ses.map((q, idx) => (
                      <div key={idx} className="tabular-nums whitespace-nowrap">
                        S{idx + 1}: {q.s}–{q.e} ({q.c.join(', ') || 'none'})
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">
                    {s.last ? formatDisplayDate(s.last) : '—'}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(s)}
                      aria-label={`Edit ${s.name}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    No schools match your search criteria.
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
