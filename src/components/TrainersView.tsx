import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { PayType, School, SubjectCode, Trainer } from '../types/scheduler';
import { DAY_NAMES, formatInr, TRAINING_WEEKDAYS } from '../utils/dates';
import { getAllClusters } from '../utils/scheduler';
import {
  applyTrainerImport,
  downloadSampleTrainersExcel,
  downloadTrainersExportExcel,
  readTrainersExcelFile,
  type TrainerImportSummary,
} from '../utils/trainerExcel';

interface TrainersViewProps {
  trainers: Trainer[];
  schools: School[];
  clusters: string[];
  subjects: SubjectCode[];
  onSaveTrainer: (updated: Trainer) => void;
  onImportTrainers?: (nextTrainers: Trainer[], message: string) => void;
  embedded?: boolean;
}

export function TrainersView({
  trainers,
  schools,
  clusters,
  subjects,
  onSaveTrainer,
  onImportTrainers,
  embedded = false,
}: TrainersViewProps) {
  const [editing, setEditing] = useState<Trainer | null>(null);
  const [clusterSearch, setClusterSearch] = useState('');
  const availableClusters = getAllClusters(clusters, schools);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importSummary, setImportSummary] = useState<TrainerImportSummary | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importError, setImportError] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const summary = await readTrainersExcelFile(file, trainers, subjects);
      setImportSummary(summary);
      setImportFileName(file.name);
      setEditing(null);
    } catch (err) {
      setImportSummary(null);
      setImportError(err instanceof Error ? err.message : 'Unable to read the selected Excel file.');
    }
  };

  const handleConfirmImport = () => {
    if (!importSummary || !onImportTrainers) return;
    if (importSummary.validCount === 0) {
      setImportError('No valid rows found to import.');
      return;
    }
    const nextTrainers = applyTrainerImport(trainers, importSummary, importMode);
    const label =
      importMode === 'replace'
        ? `Replaced trainers with ${nextTrainers.length} imported entries`
        : `Imported trainers (${importSummary.updateCount} updated, ${importSummary.createCount} added)`;
    onImportTrainers(nextTrainers, label);
    setImportSummary(null);
    setImportFileName('');
    setImportError('');
  };

  const startEdit = (t: Trainer) => {
    setEditing({
      ...t,
      subjects: [...t.subjects],
      rts: [...t.rts],
      avd: [...t.avd],
    });
    setClusterSearch('');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const closeEdit = () => {
    setEditing(null);
    setClusterSearch('');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const toggleSubject = (subj: SubjectCode) => {
    if (!editing) return;
    const subjects = editing.subjects.includes(subj)
      ? editing.subjects.filter((s) => s !== subj)
      : [...editing.subjects, subj];
    setEditing({ ...editing, subjects });
  };

  const toggleCluster = (cluster: string) => {
    if (!editing) return;
    const rts = editing.rts.includes(cluster)
      ? editing.rts.filter((r) => r !== cluster)
      : [...editing.rts, cluster];
    setEditing({ ...editing, rts });
  };

  const toggleDay = (day: number) => {
    if (!editing) return;
    const avd = editing.avd.includes(day)
      ? editing.avd.filter((d) => d !== day)
      : [...editing.avd, day].sort((a, b) => a - b);
    setEditing({ ...editing, avd });
  };

  if (editing) {
    const filteredClusters = availableClusters.filter(
      (c) => !clusterSearch.trim() || c.toLowerCase().includes(clusterSearch.trim().toLowerCase())
    );

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={closeEdit}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to trainer settings</span>
          </button>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Editing trainer configuration
          </p>
        </div>

        <section
          aria-label={`Edit ${editing.name}`}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Edit trainer</p>
              <h2 className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">{editing.name}</h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {editing.subjects.length} subject(s) ·{' '}
              {editing.rts.length ? `${editing.rts.length} cluster(s)` : 'All clusters'} ·{' '}
              {editing.avd.length ? `${editing.avd.length} weekday(s)` : 'Any day'}
            </p>
          </div>

          {/* Subjects & Availability */}
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Subjects taught ({editing.subjects.length} of {subjects.length})
                </span>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, subjects: [...subjects] })}
                    className="text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, subjects: [] })}
                    className="text-slate-500 hover:underline dark:text-slate-400"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {subjects.map((subj) => {
                  const active = editing.subjects.includes(subj);
                  return (
                    <button
                      key={subj}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSubject(subj)}
                      className={`rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Available weekdays ({editing.avd.length ? `${editing.avd.length} selected` : 'Any day'})
                </span>
                {editing.avd.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, avd: [] })}
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Allow any day
                  </button>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {TRAINING_WEEKDAYS.map((day) => {
                  const active = editing.avd.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDay(day)}
                      className={`rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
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
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Leave all weekdays unselected to allow scheduling on any training day (Mon–Sat).
              </p>
            </div>
          </div>

          {/* Revisit gap & Pay */}
          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3 dark:border-slate-800">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>School revisit gap (days)</span>
              <input
                type="number"
                min={1}
                aria-label={`Revisit gap days for ${editing.name}`}
                value={editing.gap}
                onChange={(e) => setEditing({ ...editing, gap: Math.max(1, Number(e.target.value) || 1) })}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <span className="text-[11px] font-normal text-slate-500">
                Minimum days before the same trainer revisits the same preschool.
              </span>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>Pay type</span>
              <select
                aria-label={`Pay type for ${editing.name}`}
                value={editing.pt}
                onChange={(e) => setEditing({ ...editing, pt: e.target.value as PayType })}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="session">Per session</option>
                <option value="salary">Salary staff</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>{editing.pt === 'salary' ? 'Monthly salary (₹)' : 'Rate per session (₹)'}</span>
              <input
                type="number"
                min={0}
                aria-label={editing.pt === 'salary' ? 'Monthly salary' : 'Rate per session'}
                value={editing.amt}
                onChange={(e) => setEditing({ ...editing, amt: Math.max(0, Number(e.target.value) || 0) })}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>

          {/* Cluster Name Coverage */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cluster Name coverage ({editing.rts.length ? `${editing.rts.length} selected` : 'All clusters allowed'})
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Leave empty to allow all clusters, or pick specific clusters for this trainer.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={clusterSearch}
                    onChange={(e) => setClusterSearch(e.target.value)}
                    placeholder="Filter cluster names..."
                    aria-label="Filter cluster names"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                {editing.rts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, rts: [] })}
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Allow all clusters
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {filteredClusters.map((c) => {
                const active = editing.rts.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleCluster(c)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
              {filteredClusters.length === 0 && (
                <p className="col-span-full py-4 text-center text-xs text-slate-500">
                  No clusters match "{clusterSearch}".
                </p>
              )}
            </div>
          </div>

          {/* Footer actions */}
          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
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
                onSaveTrainer(editing);
                closeEdit();
              }}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Save trainer
            </button>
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
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Trainer settings</h2>
          ) : (
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Trainer settings</h1>
          )}
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage subjects taught, cluster assignments, weekday availability, school revisit gaps, and compensation rates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileSelected}
            aria-label="Upload trainer settings Excel file"
            className="sr-only"
          />
          <button
            type="button"
            onClick={downloadSampleTrainersExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-400 hover:text-indigo-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download sample (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => downloadTrainersExportExcel(trainers)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-400 hover:text-indigo-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Excel</span>
          </button>
          {onImportTrainers && (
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
            aria-label="Dismiss trainer import error"
            className="rounded-md p-1 text-rose-600 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {importSummary && (
        <section
          aria-label="Trainer Excel import preview"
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
                  <option value="replace">Replace all trainers with file</option>
                </select>
              </label>

              <button
                type="button"
                onClick={() => {
                  setImportSummary(null);
                  setImportFileName('');
                }}
                aria-label="Cancel trainer Excel import"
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
                  <th className="px-3 py-2.5">Trainer name</th>
                  <th className="px-3 py-2.5">Subjects</th>
                  <th className="px-3 py-2.5">Cluster Name</th>
                  <th className="px-3 py-2.5">Available days</th>
                  <th className="px-3 py-2.5">Pay</th>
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
                    <td className="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {r.trainer ? r.trainer.subjects.join(', ') : '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                      {r.trainer ? (r.trainer.rts.length ? r.trainer.rts.join('; ') : 'All clusters') : '—'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {r.trainer ? (r.trainer.avd.length ? r.trainer.avd.map((d) => DAY_NAMES[d]).join(', ') : 'Any day') : '—'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                      {r.trainer ? `${r.trainer.pt === 'salary' ? 'Salary' : 'Per session'} · ${formatInr(r.trainer.amt)}` : '—'}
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

      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-5 py-3.5">Trainer</th>
                <th className="px-4 py-3.5">Subjects</th>
                <th className="px-4 py-3.5">Cluster Name</th>
                <th className="px-4 py-3.5">Available days</th>
                <th className="px-4 py-3.5 text-right">Revisit gap</th>
                <th className="px-4 py-3.5">Pay</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {trainers.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-900 whitespace-nowrap align-top dark:text-white">
                    {t.name}
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <span className="text-slate-700 dark:text-slate-300">
                      {t.subjects.length ? t.subjects.join(' · ') : <span className="text-slate-400">None</span>}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 max-w-[240px] align-top">
                    <span className="text-slate-700 dark:text-slate-300">
                      {t.rts.length ? t.rts.join('; ') : <span className="text-slate-500">All clusters</span>}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <span className="text-slate-700 dark:text-slate-300">
                      {t.avd.length ? (
                        t.avd.map((d) => DAY_NAMES[d]).join(', ')
                      ) : (
                        <span className="text-slate-500">Any day</span>
                      )}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 text-right tabular-nums whitespace-nowrap align-top">
                    <span className="text-slate-700 dark:text-slate-300">{t.gap} days</span>
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <div className="whitespace-nowrap">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {t.pt === 'salary' ? 'Salary staff' : 'Per session'}
                      </p>
                      <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {t.amt ? `${formatInr(t.amt)} / ${t.pt === 'salary' ? 'month' : 'session'}` : 'Rate not set'}
                      </p>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap align-top">
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      aria-label={`Edit ${t.name}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
