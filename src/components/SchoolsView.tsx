import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CLASS_GROUPS } from '../data/seed';
import type { School, TrainingMode } from '../types/scheduler';
import { DAY_NAMES, formatDisplayDate, TRAINING_WEEKDAYS } from '../utils/dates';
import { getAllClusters, getUniqueRoutes } from '../utils/scheduler';
import {
  applySchoolImport,
  downloadSampleSchoolsExcel,
  downloadSchoolsExportExcel,
  readSchoolsExcelFile,
  type SchoolImportSummary,
} from '../utils/schoolExcel';

interface SchoolsViewProps {
  schools: School[];
  clusters: string[];
  onSaveSchool: (updated: School) => void;
  onCopyToAll: (source: School) => void;
  onImportSchools?: (nextSchools: School[], message: string) => void;
  embedded?: boolean;
}

export function SchoolsView({
  schools,
  clusters,
  onSaveSchool,
  onCopyToAll,
  onImportSchools,
  embedded = false,
}: SchoolsViewProps) {
  const [search, setSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState('');
  const [modeFilter, setModeFilter] = useState<'' | TrainingMode>('');
  const [editing, setEditing] = useState<School | null>(null);
  const [classGroup, setClassGroup] = useState<'LZQ' | 'MZQ' | 'UZQ' | 'All classes'>('LZQ');
  const [divisionsInput, setDivisionsInput] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importSummary, setImportSummary] = useState<SchoolImportSummary | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');

  const schoolClusters = getUniqueRoutes(schools);
  const allClusterOptions = getAllClusters(clusters, schools);

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const summary = await readSchoolsExcelFile(file, schools);
      setImportSummary(summary);
      setImportFileName(file.name);
      setEditing(null);
    } catch (err) {
      setImportSummary(null);
      setImportError(err instanceof Error ? err.message : 'Unable to read the selected Excel file.');
    }
  };

  const handleConfirmImport = () => {
    if (!importSummary || !onImportSchools) return;
    if (importSummary.validCount === 0) {
      setImportError('No valid rows found to import.');
      return;
    }
    const nextSchools = applySchoolImport(schools, importSummary, importMode);
    const label =
      importMode === 'replace'
        ? `Replaced schools with ${nextSchools.length} imported entries`
        : `Imported schools (${importSummary.updateCount} updated, ${importSummary.createCount} added)`;
    onImportSchools(nextSchools, label);
    setImportSummary(null);
    setImportFileName('');
    setImportError('');
  };

  const filtered = schools.filter((s) => {
    const matchesSearch = !search.trim() || s.name.toLowerCase().includes(search.toLowerCase());
    const matchesRoute = !routeFilter || s.route === routeFilter;
    const schoolMode: TrainingMode = s.mode === 'online' ? 'online' : 'offline';
    const matchesMode = !modeFilter || schoolMode === modeFilter;
    return matchesSearch && matchesRoute && matchesMode;
  });

  const startEdit = (school: School) => {
    setEditing({
      ...school,
      mode: school.mode === 'online' ? 'online' : 'offline',
      days: [...school.days],
      cls: [...school.cls],
      ses: school.ses.map((q) => ({ ...q, c: [...q.c] })),
    });
    setDivisionsInput('');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const closeEdit = () => {
    setEditing(null);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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

  if (editing) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={closeEdit}
            className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to school settings</span>
          </button>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Editing preschool configuration
          </p>
        </div>

        <section
          aria-label={`Edit ${editing.name}`}
          className="rounded-lg border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#11161E]"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
            <div>
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">Edit school</p>
              <h2 className="mt-0.5 text-xl font-bold text-zinc-900 dark:text-zinc-50">{editing.name}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <span>Training mode</span>
                <div
                  role="group"
                  aria-label="Training mode"
                  className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-zinc-900"
                >
                  <button
                    type="button"
                    aria-pressed={(editing.mode ?? 'offline') === 'offline'}
                    onClick={() => setEditing({ ...editing, mode: 'offline' })}
                    className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      (editing.mode ?? 'offline') === 'offline'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    Offline
                  </button>
                  <button
                    type="button"
                    aria-pressed={editing.mode === 'online'}
                    onClick={() => setEditing({ ...editing, mode: 'online' })}
                    className={`rounded px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      editing.mode === 'online'
                        ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    Online
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <span>Cluster Name</span>
                <select
                  value={editing.route}
                  onChange={(e) => setEditing({ ...editing, route: e.target.value })}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm font-medium text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
                >
                  {allClusterOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Core schedule parameters */}
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">Training days</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {TRAINING_WEEKDAYS.map((day) => {
                  const active = editing.days.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-zinc-950'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-teal-400'
                      }`}
                    >
                      {DAY_NAMES[day]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7 xl:grid-cols-4">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                <span>Next training after (days)</span>
                <input
                  type="number"
                  min={1}
                  value={editing.interval}
                  onChange={(e) => setEditing({ ...editing, interval: Math.max(1, Number(e.target.value) || 1) })}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm font-medium text-zinc-900 tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                <span>Total sessions needed</span>
                <input
                  type="number"
                  min={1}
                  value={editing.total || editing.ses.length}
                  onChange={(e) => setEditing({ ...editing, total: Math.max(1, Number(e.target.value) || 1) })}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm font-medium text-zinc-900 tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
                />
                <span className="font-mono text-xs font-normal text-zinc-500 tabular-nums dark:text-zinc-400">
                  {editing.ses.length} / day ={' '}
                  {Math.ceil((editing.total || editing.ses.length) / Math.max(1, editing.ses.length))} day(s) per visit
                </span>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                <span>Last training date</span>
                <input
                  type="date"
                  value={editing.last || ''}
                  onChange={(e) => setEditing({ ...editing, last: e.target.value || null })}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm font-medium text-zinc-900 tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                <span>School portal PIN</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={editing.pin ?? ''}
                  placeholder="Default: 1234"
                  onChange={(e) => setEditing({ ...editing, pin: e.target.value.trim() || undefined })}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm font-medium text-zinc-900 tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
                />
              </label>
            </div>
          </div>

          {/* Classes & Divisions */}
          <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
              Classes &amp; divisions (<span className="font-mono tabular-nums">{editing.cls.length}</span>)
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {editing.cls.length ? (
                editing.cls.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => removeClass(c)}
                    title={`Remove ${c}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-teal-900/60 dark:bg-teal-950/50 dark:text-teal-300 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                  >
                    <span>{c}</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))
              ) : (
                <span className="text-xs text-zinc-500">None yet</span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <span>Class</span>
                <select
                  value={classGroup}
                  onChange={(e) => setClassGroup(e.target.value as typeof classGroup)}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <option value="LZQ">LZQ</option>
                  <option value="MZQ">MZQ</option>
                  <option value="UZQ">UZQ</option>
                  <option value="All classes">All classes</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <span>Division(s)</span>
                <input
                  type="text"
                  value={divisionsInput}
                  onChange={(e) => setDivisionsInput(e.target.value)}
                  placeholder="A or A, B, C"
                  className="w-36 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </label>

              <button
                type="button"
                onClick={handleAddDivision}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add division</span>
              </button>
            </div>
          </div>

          {/* Sessions per day */}
          <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Sessions per day (<span className="font-mono tabular-nums">{editing.ses.length}</span>)
              </h3>
              <button
                type="button"
                onClick={addSession}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add session</span>
              </button>
            </div>

            <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
              {editing.ses.map((q, i) => (
                <div key={i} className="py-4 first:pt-2 last:pb-2">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-wrap items-end gap-4">
                      <div className="w-24">
                        <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Session {i + 1}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {i === 0 ? 'Morning' : i === 1 ? 'Afternoon' : 'Extra'}
                        </p>
                      </div>

                      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                        <span>Start</span>
                        <input
                          type="time"
                          value={q.s}
                          onChange={(e) => updateSessionTime(i, 's', e.target.value)}
                          className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-sm tabular-nums text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                        <span>End</span>
                        <input
                          type="time"
                          value={q.e}
                          onChange={(e) => updateSessionTime(i, 'e', e.target.value)}
                          className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-sm tabular-nums text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeSession(i)}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-rose-900/60 dark:bg-zinc-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Classes and divisions in this session (tap to assign):
                    </p>
                    {editing.cls.length === 0 ? (
                      <p className="text-xs text-zinc-400">Add classes above first.</p>
                    ) : (
                      CLASS_GROUPS.map((grp) => {
                        const list = editing.cls.filter((c) => c.slice(0, 3) === grp);
                        if (!list.length) return null;
                        return (
                          <div key={grp} className="flex flex-wrap items-center gap-1.5">
                            <span className="w-10 text-xs font-bold text-zinc-700 dark:text-zinc-300">{grp}</span>
                            {list.map((c) => {
                              const active = q.c.includes(c);
                              return (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => toggleSessionClass(i, c)}
                                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                    active
                                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-zinc-950'
                                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-teal-400'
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
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                onCopyToAll(editing);
                closeEdit();
              }}
              className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy classes and sessions to all schools</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={closeEdit}
                className="rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSchool(editing);
                  closeEdit();
                }}
                className="rounded-md bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
              >
                Save school
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {embedded ? (
            <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">School settings</h2>
          ) : (
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">School settings</h1>
          )}
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Configure training weekdays, revisit intervals, classes, and morning/afternoon sessions per preschool.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileSelected}
            aria-label="Upload school settings Excel file"
            className="sr-only"
          />
          <button
            type="button"
            onClick={downloadSampleSchoolsExcel}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download sample (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => downloadSchoolsExportExcel(schools)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Excel</span>
          </button>
          {onImportSchools && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import Excel</span>
            </button>
          )}
        </div>
      </div>

      {importError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{importError}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportError('')}
            aria-label="Dismiss import error"
            className="rounded-md p-1 text-rose-600 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {importSummary && (
        <section
          aria-label="Excel import preview"
          className="rounded-lg border border-teal-500/60 bg-white p-5 dark:border-teal-500/50 dark:bg-[#11161E]"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
            <div>
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">Bulk Excel import preview</p>
              <h3 className="mt-0.5 text-base font-bold text-zinc-900 dark:text-zinc-50">{importFileName}</h3>
              <p className="mt-1 font-mono text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                {importSummary.validCount} valid row(s): {importSummary.updateCount} updating existing,{' '}
                {importSummary.createCount} new
                {importSummary.errorCount > 0 ? ` · ${importSummary.errorCount} skipped (errors)` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                <span>Mode</span>
                <select
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <option value="merge">Merge (update matching &amp; add new)</option>
                  <option value="replace">Replace all schools with file</option>
                </select>
              </label>

              <button
                type="button"
                onClick={() => {
                  setImportSummary(null);
                  setImportFileName('');
                }}
                aria-label="Cancel Excel import"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="mt-4 max-h-72 overflow-x-auto overflow-y-auto rounded-md border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900">
                <tr className="border-b border-zinc-200 font-semibold text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
                  <th className="px-3 py-2.5">Row</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">School name</th>
                  <th className="px-3 py-2.5">Cluster Name</th>
                  <th className="px-3 py-2.5">Mode</th>
                  <th className="px-3 py-2.5">Days</th>
                  <th className="px-3 py-2.5">Interval</th>
                  <th className="px-3 py-2.5">Sessions</th>
                  <th className="px-3 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {importSummary.rows.map((r) => (
                  <tr key={r.rowNumber} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-2 font-mono tabular-nums text-zinc-500">{r.rowNumber}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          r.action === 'error'
                            ? 'text-rose-700 dark:text-rose-400'
                            : r.action === 'update'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {r.action === 'error' ? 'Error' : r.action === 'update' ? 'Update' : 'Add new'}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-semibold text-zinc-900 dark:text-zinc-100">{r.rawName}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                      {r.school?.route ?? '—'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.school ? (
                        <span
                          className={`font-semibold ${
                            r.school.mode === 'online'
                              ? 'text-teal-700 dark:text-teal-400'
                              : 'text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {r.school.mode === 'online' ? 'Online' : 'Offline'}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-zinc-600 dark:text-zinc-300">
                      {r.school ? r.school.days.map((d) => DAY_NAMES[d]).join(', ') : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                      {r.school ? `${r.school.interval}d` : '—'}
                    </td>
                    <td className="px-3 py-2 font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                      {r.school ? r.school.ses.length : '—'}
                    </td>
                    <td className="px-3 py-2 text-zinc-600 dark:text-zinc-400">
                      {r.errors.length > 0 ? (
                        <span className="text-rose-700 dark:text-rose-400">{r.errors.join('; ')}</span>
                      ) : r.warnings.length > 0 ? (
                        <span className="text-amber-700 dark:text-amber-400">{r.warnings.join('; ')}</span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400">Ready</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setImportSummary(null);
                setImportFileName('');
              }}
              className="rounded-md border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={importSummary.validCount === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Apply import ({importSummary.validCount})</span>
            </button>
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar + Schools Table */}
      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search school name..."
              aria-label="Search school name"
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400 dark:focus:bg-zinc-950"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <span>Mode</span>
              <select
                aria-label="Filter by training mode"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value as '' | TrainingMode)}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">All modes</option>
                <option value="offline">Offline</option>
                <option value="online">Online</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <span>Cluster Name</span>
              <select
                value={routeFilter}
                onChange={(e) => setRouteFilter(e.target.value)}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">All clusters</option>
                {schoolClusters.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <p className="font-mono text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
              {filtered.length} of {schools.length}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50/70 dark:bg-white/[0.02]">
              <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="py-3 pl-5 pr-2.5">School</th>
                <th className="px-2.5 py-3">Cluster Name</th>
                <th className="px-2.5 py-3">Mode</th>
                <th className="px-2.5 py-3">Training days</th>
                <th className="px-2.5 py-3 text-right">Interval</th>
                <th className="px-2.5 py-3">Sessions / day</th>
                <th className="px-2.5 py-3">Last training</th>
                <th className="py-3 pl-2.5 pr-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {filtered.map((s) => {
                const isOnline = s.mode === 'online';
                return (
                  <tr key={s.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                    <td className="py-3 pl-5 pr-2.5 max-w-[235px]">
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100">{s.name}</p>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        Classes: {s.cls.join(', ') || 'None'} · Needed:{' '}
                        <span className="font-mono tabular-nums">{s.total || s.ses.length}</span>
                      </p>
                    </td>
                    <td className="px-2.5 py-3 max-w-[180px] text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      {s.route}
                    </td>
                    <td className="px-2.5 py-3 whitespace-nowrap text-xs font-semibold">
                      <span
                        className={
                          isOnline ? 'text-teal-700 dark:text-teal-400' : 'text-zinc-600 dark:text-zinc-400'
                        }
                      >
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </td>
                    <td className="px-2.5 py-3 max-w-[140px] text-xs text-zinc-600 dark:text-zinc-300">
                      {s.days.map((d) => DAY_NAMES[d]).join(', ') || 'None'}
                    </td>
                    <td className="px-2.5 py-3 text-right font-mono tabular-nums text-zinc-700 whitespace-nowrap dark:text-zinc-300">
                      {s.interval}d
                    </td>
                    <td className="px-2.5 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                      {s.ses.map((q, idx) => (
                        <div key={idx} className="font-mono tabular-nums whitespace-nowrap">
                          S{idx + 1}: {q.s}–{q.e} ({q.c.join(', ') || 'none'})
                        </div>
                      ))}
                    </td>
                    <td className="px-2.5 py-3 font-mono tabular-nums text-zinc-600 whitespace-nowrap dark:text-zinc-300">
                      {s.last ? formatDisplayDate(s.last) : '—'}
                    </td>
                    <td className="py-3 pl-2.5 pr-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(s)}
                        aria-label={`Edit ${s.name}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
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
