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
    const nextSubjects = editing.subjects.includes(subj)
      ? editing.subjects.filter((s) => s !== subj)
      : [...editing.subjects, subj];
    setEditing({ ...editing, subjects: nextSubjects });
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
            className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to trainer settings</span>
          </button>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Editing trainer configuration
          </p>
        </div>

        <section
          aria-label={`Edit ${editing.name}`}
          className="rounded-lg border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#11161E]"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
            <div>
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">Edit trainer</p>
              <h2 className="mt-0.5 text-xl font-bold text-zinc-900 dark:text-zinc-50">{editing.name}</h2>
            </div>
            <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {editing.subjects.length} subject(s) ·{' '}
              {editing.rts.length ? `${editing.rts.length} cluster(s)` : 'All clusters'} ·{' '}
              {editing.avd.length ? `${editing.avd.length} weekday(s)` : 'Any day'}
            </p>
          </div>

          {/* Subjects & Availability */}
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  Subjects taught (<span className="font-mono tabular-nums">{editing.subjects.length}</span> of{' '}
                  <span className="font-mono tabular-nums">{subjects.length}</span>)
                </span>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, subjects: [...subjects] })}
                    className="text-teal-700 hover:underline dark:text-teal-400"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, subjects: [] })}
                    className="text-zinc-500 hover:underline dark:text-zinc-400"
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
                      className={`rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-zinc-950'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-teal-400'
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
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  Available weekdays ({editing.avd.length ? `${editing.avd.length} selected` : 'Any day'})
                </span>
                {editing.avd.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, avd: [] })}
                    className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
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
                      className={`rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                Leave all weekdays unselected to allow scheduling on any training day (Mon–Sat).
              </p>
            </div>
          </div>

          {/* Revisit gap & Pay */}
          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-zinc-200 pt-5 sm:grid-cols-3 dark:border-zinc-800">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              <span>School revisit gap (days)</span>
              <input
                type="number"
                min={1}
                aria-label={`Revisit gap days for ${editing.name}`}
                value={editing.gap}
                onChange={(e) => setEditing({ ...editing, gap: Math.max(1, Number(e.target.value) || 1) })}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm font-medium text-zinc-900 tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
              />
              <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                Minimum days before the same trainer revisits the same preschool.
              </span>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              <span>Pay type</span>
              <select
                aria-label={`Pay type for ${editing.name}`}
                value={editing.pt}
                onChange={(e) => setEditing({ ...editing, pt: e.target.value as PayType })}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
              >
                <option value="session">Per session</option>
                <option value="salary">Salary staff</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              <span>{editing.pt === 'salary' ? 'Monthly salary (₹)' : 'Rate per session (₹)'}</span>
              <input
                type="number"
                min={0}
                aria-label={editing.pt === 'salary' ? 'Monthly salary' : 'Rate per session'}
                value={editing.amt}
                onChange={(e) => setEditing({ ...editing, amt: Math.max(0, Number(e.target.value) || 0) })}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm font-medium text-zinc-900 tabular-nums focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
              />
            </label>
          </div>

          {/* Cluster Name Coverage */}
          <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  Cluster Name coverage ({editing.rts.length ? `${editing.rts.length} selected` : 'All clusters allowed'})
                </h3>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Leave empty to allow all clusters, or pick specific clusters for this trainer.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={clusterSearch}
                    onChange={(e) => setClusterSearch(e.target.value)}
                    placeholder="Filter cluster names..."
                    aria-label="Filter cluster names"
                    className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400"
                  />
                </div>
                {editing.rts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, rts: [] })}
                    className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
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
                    className={`rounded-md border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-zinc-950'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-teal-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-teal-400'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
              {filteredClusters.length === 0 && (
                <p className="col-span-full py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No clusters match "{clusterSearch}".
                </p>
              )}
            </div>
          </div>

          {/* Footer actions */}
          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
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
                onSaveTrainer(editing);
                closeEdit();
              }}
              className="rounded-md bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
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
            <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Trainer settings</h2>
          ) : (
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Trainer settings</h1>
          )}
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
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
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download sample (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => downloadTrainersExportExcel(trainers)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Excel</span>
          </button>
          {onImportTrainers && (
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
                  <th className="px-3 py-2.5">Trainer name</th>
                  <th className="px-3 py-2.5">Subjects</th>
                  <th className="px-3 py-2.5">Cluster Name</th>
                  <th className="px-3 py-2.5">Available days</th>
                  <th className="px-3 py-2.5">Pay</th>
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
                    <td className="px-3 py-2 whitespace-nowrap text-zinc-600 dark:text-zinc-300">
                      {r.trainer ? r.trainer.subjects.join(', ') : '—'}
                    </td>
                    <td className="px-3 py-2 text-zinc-700 dark:text-zinc-300">
                      {r.trainer ? (r.trainer.rts.length ? r.trainer.rts.join('; ') : 'All clusters') : '—'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-zinc-600 dark:text-zinc-300">
                      {r.trainer ? (r.trainer.avd.length ? r.trainer.avd.map((d) => DAY_NAMES[d]).join(', ') : 'Any day') : '—'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                      {r.trainer ? `${r.trainer.pt === 'salary' ? 'Salary' : 'Per session'} · ${formatInr(r.trainer.amt)}` : '—'}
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

      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50/70 dark:bg-white/[0.02]">
              <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="px-5 py-3">Trainer</th>
                <th className="px-4 py-3">Subjects</th>
                <th className="px-4 py-3">Cluster Name</th>
                <th className="px-4 py-3">Available days</th>
                <th className="px-4 py-3 text-right">Revisit gap</th>
                <th className="px-4 py-3">Pay</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {trainers.map((t) => (
                <tr key={t.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                  <td className="px-5 py-3.5 font-semibold text-zinc-900 whitespace-nowrap align-top dark:text-zinc-100">
                    {t.name}
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <span className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
                      {t.subjects.length ? t.subjects.join(' · ') : <span className="font-sans text-zinc-400">None</span>}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 max-w-[240px] align-top">
                    <span className="text-zinc-700 dark:text-zinc-300">
                      {t.rts.length ? t.rts.join('; ') : <span className="text-zinc-500 dark:text-zinc-400">All clusters</span>}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <span className="text-zinc-700 dark:text-zinc-300">
                      {t.avd.length ? (
                        t.avd.map((d) => DAY_NAMES[d]).join(', ')
                      ) : (
                        <span className="text-zinc-500 dark:text-zinc-400">Any day</span>
                      )}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 text-right font-mono tabular-nums whitespace-nowrap align-top">
                    <span className="text-zinc-700 dark:text-zinc-300">{t.gap} days</span>
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <div className="whitespace-nowrap">
                      <p className="font-medium text-zinc-800 dark:text-zinc-200">
                        {t.pt === 'salary' ? 'Salary staff' : 'Per session'}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                        {t.amt ? `${formatInr(t.amt)} / ${t.pt === 'salary' ? 'month' : 'session'}` : 'Rate not set'}
                      </p>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap align-top">
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      aria-label={`Edit ${t.name}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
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
