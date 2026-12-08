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
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to school settings</span>
          </button>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Editing preschool configuration
          </p>
        </div>

        <section
          aria-label={`Edit ${editing.name}`}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Edit school</p>
              <h2 className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">{editing.name}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Training mode</span>
                <div
                  role="group"
                  aria-label="Training mode"
                  className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    aria-pressed={(editing.mode ?? 'offline') === 'offline'}
                    onClick={() => setEditing({ ...editing, mode: 'offline' })}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      (editing.mode ?? 'offline') === 'offline'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    Offline
                  </button>
                  <button
                    type="button"
                    aria-pressed={editing.mode === 'online'}
                    onClick={() => setEditing({ ...editing, mode: 'online' })}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      editing.mode === 'online'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    Online
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>Cluster Name</span>
                <select
                  value={editing.route}
                  onChange={(e) => setEditing({ ...editing, route: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7 xl:grid-cols-4">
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

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <span>School portal PIN</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={editing.pin ?? ''}
                  placeholder="Default: 1234"
                  onChange={(e) => setEditing({ ...editing, pin: e.target.value.trim() || undefined })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </div>
          </div>

          {/* Classes & Divisions */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Classes &amp; divisions ({editing.cls.length})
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
                closeEdit();
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy classes and sessions to all schools</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={closeEdit}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSchool(editing);
                  closeEdit();
                }}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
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
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">School settings</h2>
          ) : (
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">School settings</h1>
          )}
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-400 hover:text-indigo-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download sample (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => downloadSchoolsExportExcel(schools)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-400 hover:text-indigo-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Excel</span>
          </button>
          {onImportSchools && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap"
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
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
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
          className="rounded-xl border border-indigo-300 bg-white p-5 shadow-sm dark:border-indigo-700 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Bulk Excel import preview</p>
              <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">{importFileName}</h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                {importSummary.validCount} valid row(s): {importSummary.updateCount} updating existing,{' '}
                {importSummary.createCount} new
                {importSummary.errorCount > 0 ? ` · ${importSummary.errorCount} skipped (errors)` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>Mode</span>
                <select
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="mt-4 max-h-72 overflow-x-auto overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800/80">
                <tr className="border-b border-slate-200 font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-300">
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
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {importSummary.rows.map((r) => (
                  <tr key={r.rowNumber} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 tabular-nums text-slate-500">{r.rowNumber}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                          r.action === 'error'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : r.action === 'update'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {r.action === 'error' ? 'Error' : r.action === 'update' ? 'Update' : 'Add new'}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">{r.rawName}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {r.school?.route ?? '—'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.school ? (
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 font-semibold ${
                            r.school.mode === 'online'
                              ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {r.school.mode === 'online' ? 'Online' : 'Offline'}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {r.school ? r.school.days.map((d) => DAY_NAMES[d]).join(', ') : '—'}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                      {r.school ? `${r.school.interval}d` : '—'}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                      {r.school ? r.school.ses.length : '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                      {r.errors.length > 0 ? (
                        <span className="text-rose-600 dark:text-rose-400">{r.errors.join('; ')}</span>
                      ) : r.warnings.length > 0 ? (
                        <span className="text-amber-600 dark:text-amber-400">{r.warnings.join('; ')}</span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">Ready</span>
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
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={importSummary.validCount === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Apply import ({importSummary.validCount})</span>
            </button>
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

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Mode</span>
              <select
                aria-label="Filter by training mode"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value as '' | TrainingMode)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">All modes</option>
                <option value="offline">Offline</option>
                <option value="online">Online</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              <span>Cluster Name</span>
              <select
                value={routeFilter}
                onChange={(e) => setRouteFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">All clusters</option>
                {schoolClusters.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
              {filtered.length} of {schools.length}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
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
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((s) => {
                const isOnline = s.mode === 'online';
                return (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pl-5 pr-2.5 max-w-[235px]">
                      <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Classes: {s.cls.join(', ') || 'None'} · Needed: {s.total || s.ses.length}
                      </p>
                    </td>
                    <td className="px-2.5 py-3 max-w-[180px] text-xs font-medium text-slate-700 dark:text-slate-300">
                      {s.route}
                    </td>
                    <td className="px-2.5 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${
                          isOnline
                            ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                            : 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </td>
                    <td className="px-2.5 py-3 max-w-[140px] text-xs text-slate-600 dark:text-slate-300">
                      {s.days.map((d) => DAY_NAMES[d]).join(', ') || 'None'}
                    </td>
                    <td className="px-2.5 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                      {s.interval}d
                    </td>
                    <td className="px-2.5 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {s.ses.map((q, idx) => (
                        <div key={idx} className="tabular-nums whitespace-nowrap">
                          S{idx + 1}: {q.s}–{q.e} ({q.c.join(', ') || 'none'})
                        </div>
                      ))}
                    </td>
                    <td className="px-2.5 py-3 tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {s.last ? formatDisplayDate(s.last) : '—'}
                    </td>
                    <td className="py-3 pl-2.5 pr-4 text-right whitespace-nowrap">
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
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm text-slate-500">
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
