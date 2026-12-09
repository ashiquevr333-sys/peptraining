import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { ReportFilters, ReportKind, ScheduleEntry, School, SubjectCode, TabId, Trainer } from '../types/scheduler';
import { DAY_NAMES, formatDisplayDate, formatInr, formatMonthYear, parseIsoDate } from '../utils/dates';
import {
  buildReportRows,
  computeMonthlyReport,
  formatCsvRows,
  getEntryStatusLabel,
  getSchoolName,
  isEntryCompleted,
  matchesReportFilters,
} from '../utils/scheduler';
import { MultiSelectDropdown } from './MultiSelectDropdown';
import { StatusBadge } from './StatusBadge';

interface ReportsViewProps {
  schools: School[];
  trainers: Trainer[];
  subjects: SubjectCode[];
  allEntries: ScheduleEntry[];
  today: string;
  onNavigate: (tab: TabId) => void;
  onToast: (msg: string) => void;
}

const EMPTY_REPORT_FILTERS: ReportFilters = { s: [], t: [], j: [], f: '', e: '' };

const REPORT_TITLES: Record<ReportKind, string> = {
  date: 'Date-wise: who was where',
  school: 'School-wise',
  trainer: 'Trainer-wise',
  subject: 'Subject-wise: covered and remaining',
};

function triggerCsvDownload(filename: string, csvBody: string, onDone: () => void) {
  const blob = new Blob([`\ufeff${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  onDone();
}

export function ReportsView({ schools, trainers, subjects, allEntries, today, onNavigate, onToast }: ReportsViewProps) {
  const [filters, setFilters] = useState<ReportFilters>(EMPTY_REPORT_FILTERS);
  const months = [...new Set(allEntries.map((e) => e.date.slice(0, 7)))].sort();
  const [mrMonth, setMrMonth] = useState<string>(() => {
    const cur = today.slice(0, 7);
    return months.includes(cur) ? cur : (months[0] ?? '');
  });
  const [mrTrainerId, setMrTrainerId] = useState<string>('');

  if (!allEntries.length) {
    return (
      <section className="rounded-lg border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#11161E]">
        <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">Reports</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Generate a training schedule first. Attendance, completion, and payment reports are built from it.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="mt-5 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
        >
          Go to Create Schedule
        </button>
      </section>
    );
  }

  const activeMonth = months.includes(mrMonth) ? mrMonth : (months[0] ?? '');
  const filteredEntries = allEntries.filter((e) => matchesReportFilters(e, filters));
  const activeEntries = filteredEntries.filter((e) => e.status !== 'cancel');
  const completedCount = activeEntries.filter((e) => isEntryCompleted(e, today)).length;
  const cancelledCount = filteredEntries.length - activeEntries.length;
  const filteredSchools = schools.filter((s) => !filters.s.length || filters.s.includes(String(s.id)));
  const coveredSchoolsCount = new Set(activeEntries.map((e) => e.school)).size;
  const hasFilters = Object.values(filters).some((v) => v.length > 0);

  const monthlyData = computeMonthlyReport(allEntries, trainers, activeMonth, mrTrainerId, today);
  const selectedTrainer = mrTrainerId ? trainers.find((t) => t.id === Number(mrTrainerId)) : undefined;
  const trainerMonthDetails = selectedTrainer
    ? allEntries
        .filter((e) => e.trainer === selectedTrainer.id && e.date.slice(0, 7) === activeMonth)
        .sort((a, b) => a.date.localeCompare(b.date) || a.school - b.school)
    : [];

  const downloadReport = (kind: ReportKind | 'all') => {
    const kinds: ReportKind[] = kind === 'all' ? ['date', 'school', 'trainer', 'subject'] : [kind];
    const csv = kinds
      .map((k) => {
        const table = buildReportRows(k, allEntries, schools, trainers, filters, today, subjects);
        return (kind === 'all' ? `${REPORT_TITLES[k]}\n` : '') + formatCsvRows(table);
      })
      .join('\n\n');
    triggerCsvDownload(`ZeeQue_PEP_${kind}_report_${today}.csv`, csv, () => onToast('Report CSV downloaded'));
  };

  const downloadMonthlyReport = () => {
    const rows: (string | number)[][] = [
      ['Month', activeMonth],
      ['Trainer', 'Pay type', 'Rate / salary', 'Trainings done', 'Sessions done', 'Upcoming sessions', 'Cancelled', 'Amount (INR)'],
      ...monthlyData.rows.map((r) => [
        r.trainer.name,
        r.trainer.pt === 'salary' ? 'Salary staff' : 'Per session',
        r.trainer.amt || 0,
        r.doneCount,
        r.doneSessions,
        r.upcomingSessions,
        r.cancelledCount,
        r.amount,
      ]),
      ['Total', '', '', '', monthlyData.totalSessions, '', '', monthlyData.totalAmount],
    ];

    if (selectedTrainer) {
      rows.push([]);
      rows.push([`Work details: ${selectedTrainer.name}`]);
      rows.push(['Date', 'Day', 'School', 'Cluster Name', 'Subject', 'Sessions', 'Status', 'Amount (INR)']);
      trainerMonthDetails.forEach((e) => {
        const pay =
          selectedTrainer.pt === 'salary' || e.status === 'cancel' || !isEntryCompleted(e, today)
            ? ''
            : e.sessions * (Number(selectedTrainer.amt) || 0);
        rows.push([
          formatDisplayDate(e.date),
          DAY_NAMES[parseIsoDate(e.date).getDay()],
          getSchoolName(schools, e.school),
          e.route,
          e.subject,
          e.sessions,
          getEntryStatusLabel(e, today),
          pay,
        ]);
      });
    }

    const namePart = selectedTrainer ? `${selectedTrainer.name.replace(/\s+/g, '_')}_` : '';
    triggerCsvDownload(`ZeeQue_trainer_monthly_${namePart}${activeMonth}.csv`, formatCsvRows(rows), () =>
      onToast('Monthly payment report downloaded')
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Global Filters */}
      <section className="rounded-lg border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Reports &amp; analytics</h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Export date-wise, school-wise, trainer-wise, subject coverage, and monthly payment statements.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => downloadReport('all')}
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download all (CSV)</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        <div className="no-print mt-4 flex flex-wrap items-end gap-3">
          <MultiSelectDropdown
            label="Trainer"
            allLabel="All trainers"
            options={trainers.map((t) => ({ value: String(t.id), label: t.name }))}
            selected={filters.t}
            onChange={(t) => setFilters((prev) => ({ ...prev, t }))}
          />
          <MultiSelectDropdown
            label="School"
            allLabel="All schools"
            options={schools.map((s) => ({ value: String(s.id), label: s.name }))}
            selected={filters.s}
            onChange={(s) => setFilters((prev) => ({ ...prev, s }))}
          />
          <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <span>From date</span>
            <input
              type="date"
              value={filters.f}
              onChange={(e) => setFilters((prev) => ({ ...prev, f: e.target.value }))}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm tabular-nums text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <span>To date</span>
            <input
              type="date"
              value={filters.e}
              onChange={(e) => setFilters((prev) => ({ ...prev, e: e.target.value }))}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm tabular-nums text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </label>
          <MultiSelectDropdown
            label="Subject"
            allLabel="All subjects"
            options={subjects.map((j) => ({ value: j, label: j }))}
            selected={filters.j}
            onChange={(j) => setFilters((prev) => ({ ...prev, j }))}
          />
          {hasFilters && (
            <button
              type="button"
              onClick={() => setFilters(EMPTY_REPORT_FILTERS)}
              className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-zinc-200 pt-4 sm:grid-cols-4 sm:gap-0 sm:divide-x divide-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          <div className="sm:px-4 sm:first:pl-0">
            <p className="font-mono text-2xl font-extrabold tabular-nums text-zinc-900 dark:text-zinc-50">
              {activeEntries.length}
            </p>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Trainings scheduled</p>
          </div>
          <div className="sm:px-4">
            <p className="font-mono text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
              {completedCount}
            </p>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Completed</p>
          </div>
          <div className="sm:px-4">
            <p className="font-mono text-2xl font-extrabold tabular-nums text-rose-700 dark:text-rose-400">
              {cancelledCount}
            </p>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Cancelled</p>
          </div>
          <div className="sm:px-4 sm:last:pr-0">
            <p className="font-mono text-2xl font-extrabold tabular-nums text-zinc-900 dark:text-zinc-50">
              {coveredSchoolsCount} of {filteredSchools.length}
            </p>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Schools covered</p>
          </div>
        </div>
      </section>

      {/* Trainer Monthly Work & Payment Report */}
      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
              Trainer monthly work &amp; payment report
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Payouts are calculated from completed sessions (sessions × rate) or fixed monthly salary.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadMonthlyReport}
            className="no-print inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>

        <div className="no-print flex flex-wrap items-end gap-4 border-b border-zinc-100 px-5 py-3.5 dark:border-zinc-800/80">
          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <span>Month</span>
            <select
              value={activeMonth}
              onChange={(e) => setMrMonth(e.target.value)}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {formatMonthYear(m)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <span>Trainer</span>
            <select
              value={mrTrainerId}
              onChange={(e) => setMrTrainerId(e.target.value)}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              <option value="">All trainers</option>
              {trainers.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50/70 dark:bg-white/[0.02]">
              <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="px-5 py-2.5">Trainer</th>
                <th className="px-4 py-2.5">Pay type</th>
                <th className="px-4 py-2.5">Rate / salary</th>
                <th className="px-4 py-2.5 text-right">Trainings done</th>
                <th className="px-4 py-2.5 text-right">Sessions done</th>
                <th className="px-4 py-2.5 text-right">Upcoming</th>
                <th className="px-4 py-2.5 text-right">Cancelled</th>
                <th className="px-5 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {monthlyData.rows.map((r) => (
                <tr key={r.trainer.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                  <td className="px-5 py-2.5 font-semibold text-zinc-900 whitespace-nowrap dark:text-zinc-100">
                    {r.trainer.name}
                  </td>
                  <td className="px-4 py-2.5 text-zinc-600 whitespace-nowrap dark:text-zinc-300">
                    {r.trainer.pt === 'salary' ? 'Salary staff' : 'Per session'}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-zinc-600 whitespace-nowrap dark:text-zinc-300">
                    {r.trainer.amt
                      ? `${formatInr(r.trainer.amt)} / ${r.trainer.pt === 'salary' ? 'month' : 'session'}`
                      : 'Not set'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                    {r.doneCount}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                    {r.doneSessions}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                    {r.upcomingSessions}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                    {r.cancelledCount}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono font-bold tabular-nums text-zinc-900 whitespace-nowrap dark:text-zinc-100">
                    {formatInr(r.amount)}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-zinc-200 bg-zinc-50/80 font-bold text-zinc-900 dark:border-zinc-800 dark:bg-white/[0.03] dark:text-zinc-50">
                <td colSpan={4} className="px-5 py-3">
                  Total
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">{monthlyData.totalSessions}</td>
                <td colSpan={2} />
                <td className="px-5 py-3 text-right font-mono tabular-nums">{formatInr(monthlyData.totalAmount)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {selectedTrainer && (
          <div className="border-t border-zinc-200 px-5 py-4 dark:border-zinc-800">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
              Work details: {selectedTrainer.name} · <span className="font-mono">{formatMonthYear(activeMonth)}</span>
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50/70 dark:bg-white/[0.02]">
                  <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 px-3">Day</th>
                    <th className="py-2 px-3">School</th>
                    <th className="py-2 px-3">Cluster Name</th>
                    <th className="py-2 px-3">Subject</th>
                    <th className="py-2 px-3 text-right">Sessions</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {trainerMonthDetails.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-xs text-zinc-500">
                        No trainings this month.
                      </td>
                    </tr>
                  ) : (
                    trainerMonthDetails.map((e) => {
                      const status = getEntryStatusLabel(e, today);
                      const pay =
                        selectedTrainer.pt === 'salary' || e.status === 'cancel' || !isEntryCompleted(e, today)
                          ? '—'
                          : formatInr(e.sessions * (Number(selectedTrainer.amt) || 0));
                      return (
                        <tr key={e.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                          <td className="py-2.5 pr-4 font-mono tabular-nums whitespace-nowrap">
                            {formatDisplayDate(e.date)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{DAY_NAMES[parseIsoDate(e.date).getDay()]}</td>
                          <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-zinc-100">
                            {getSchoolName(schools, e.school)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-zinc-600 dark:text-zinc-300">{e.route}</td>
                          <td className="py-2.5 px-3">{e.subject}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">{e.sessions}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <StatusBadge status={status} />
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium">{pay}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 4 Breakdown Reports */}
      {(['date', 'school', 'trainer', 'subject'] as ReportKind[]).map((kind) => {
        const table = buildReportRows(kind, allEntries, schools, trainers, filters, today, subjects);
        const headers = table[0];
        const bodyRows = table.slice(1);
        return (
          <section key={kind} className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">{REPORT_TITLES[kind]}</h2>
              <button
                type="button"
                onClick={() => downloadReport(kind)}
                className="no-print inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download CSV</span>
              </button>
            </div>
            <div className="overflow-x-auto max-h-[380px]">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900">
                  <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    {headers.map((h, i) => (
                      <th key={i} className="px-4 py-2.5 first:px-5 last:px-5 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {bodyRows.length === 0 ? (
                    <tr>
                      <td colSpan={headers.length} className="px-5 py-8 text-center text-sm text-zinc-500">
                        Nothing in this filter range.
                      </td>
                    </tr>
                  ) : (
                    bodyRows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-zinc-50 dark:hover:bg-white/[0.03]">
                        {row.map((cell, cIdx) => {
                          const isStatusCell = cell === 'Completed' || cell === 'Cancelled' || cell === 'Upcoming';
                          const isNumeric = typeof cell === 'number';
                          const isLongRemaining = kind === 'subject' && cIdx === 3 && String(cell).length > 80;
                          return (
                            <td
                              key={cIdx}
                              title={isLongRemaining ? String(cell) : undefined}
                              className={`px-4 py-2.5 first:px-5 last:px-5 ${
                                cIdx === 0 ? 'font-medium text-zinc-900 dark:text-zinc-100' : 'text-zinc-700 dark:text-zinc-300'
                              } ${isNumeric ? 'font-mono tabular-nums' : ''} ${isLongRemaining ? 'max-w-md truncate' : ''}`}
                            >
                              {isStatusCell ? <StatusBadge status={cell} /> : cell}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
