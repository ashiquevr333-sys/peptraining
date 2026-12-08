import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  LogIn,
  Search,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import type { ScheduleState, School, TabId, Trainer } from '../types/scheduler';
import {
  computeApprovalOverview,
  computeSchoolApprovalCards,
  matchesDateFilter,
  type AoApprovalStageStatus,
  type ClassApprovalRow,
  type SchoolApprovalCardSummary,
  type TrainerApprovalStageStatus,
  type TrainerApprovalSummary,
} from '../utils/approvals';
import { formatDisplayDate } from '../utils/dates';
import { getOverallApprovalStatus, isSchedulePublished } from '../utils/scheduler';
import { StatusBadge } from './StatusBadge';

interface ApprovalViewProps {
  sched: ScheduleState;
  schools: School[];
  trainers: Trainer[];
  onForward: (stage: 'tr' | 'ao' | 'pub') => void;
  onPublishEntries?: (entryIds: number[]) => void;
  onNavigate: (tab: TabId) => void;
}

type TrainerFilter = 'all' | 'approved' | 'unapproved' | 'rejected';
type SchoolFilter = 'all' | 'approved' | 'pending' | 'rejected';
type ClassFilter = 'all' | 'approved' | 'unapproved' | 'rejected';
type ApprovalSheetTab = 'trainer' | 'school';

function TrainerStageBadge({ summary }: { summary: TrainerApprovalSummary }) {
  const status: TrainerApprovalStageStatus = summary.trainerStatus;
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Approved ({summary.trainerApprovedCount}/{summary.totalClasses})
        </span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Rejected ({summary.trainerRejectedCount}/{summary.totalClasses})
        </span>
      </span>
    );
  }
  if (status === 'Partial') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
        <span>
          Partial ({summary.trainerApprovedCount}/{summary.totalClasses})
        </span>
      </span>
    );
  }
  return <StatusBadge status="Pending" />;
}

function AoStageBadge({
  summary,
}: {
  summary: Pick<
    TrainerApprovalSummary,
    'aoStatus' | 'aoApprovedCount' | 'aoPendingCount' | 'totalClasses' | 'aoRejectedCount' | 'trainerApprovedCount'
  >;
}) {
  const status: AoApprovalStageStatus = summary.aoStatus;
  if (status === 'Waiting') {
    return (
      <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        School: Waiting
      </span>
    );
  }
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          School: Approved ({summary.aoApprovedCount}/{summary.totalClasses})
        </span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>School: Rejected ({summary.aoRejectedCount})</span>
      </span>
    );
  }
  if (status === 'Partial') {
    return (
      <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
        School: {summary.aoApprovedCount}/{summary.trainerApprovedCount} approved
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300">
      School: Pending ({summary.aoPendingCount})
    </span>
  );
}

export function ApprovalView({
  sched,
  schools,
  trainers,
  onForward,
  onPublishEntries,
  onNavigate,
}: ApprovalViewProps) {
  const [activeSheet, setActiveSheet] = useState<ApprovalSheetTab>('trainer');
  const [trainerFilter, setTrainerFilter] = useState<TrainerFilter>('all');
  const [schoolFilter, setSchoolFilter] = useState<SchoolFilter>('all');
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolTrainerFilter, setSchoolTrainerFilter] = useState<number | 'all'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedTrainerId, setSelectedTrainerId] = useState<number | null>(null);
  const [selectedSchoolCardKey, setSelectedSchoolCardKey] = useState<string | null>(null);
  const [classFilterByTrainer, setClassFilterByTrainer] = useState<Record<number, ClassFilter>>({});

  const overview = useMemo(() => computeApprovalOverview(sched, schools, trainers), [sched, schools, trainers]);
  const schoolCards = useMemo(() => computeSchoolApprovalCards(sched, schools, trainers), [sched, schools, trainers]);

  if (!sched.appr.length && !sched.entries.length) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">Approval &amp; Publish status</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Generate a training schedule first, then Trainers and Schools approve via Portal Login before publishing.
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
  const aoItem = sched.appr.find((a) => a.k === 'ao');
  const published = isSchedulePublished(sched);
  const overall = getOverallApprovalStatus(sched);

  const filteredTrainers = overview.trainerSummaries.filter((t) => {
    if (trainerFilter === 'approved' && t.trainerStatus !== 'Approved') return false;
    if (trainerFilter === 'unapproved' && t.trainerStatus === 'Approved') return false;
    if (trainerFilter === 'rejected' && t.trainerRejectedCount === 0 && t.aoRejectedCount === 0) return false;
    return true;
  });

  const schoolCardsApprovedCount = schoolCards.filter((c) => c.aoStatus === 'Approved').length;
  const schoolCardsPendingCount = schoolCards.filter((c) => c.aoStatus !== 'Approved' && c.aoRejectedCount === 0).length;
  const schoolCardsRejectedCount = schoolCards.filter((c) => c.aoRejectedCount > 0).length;

  const trimmedSchoolSearch = schoolSearch.trim().toLowerCase();
  const filteredSchoolCards: SchoolApprovalCardSummary[] = schoolCards.filter((c) => {
    if (schoolFilter === 'approved' && c.aoStatus !== 'Approved') return false;
    if (schoolFilter === 'pending' && (c.aoStatus === 'Approved' || c.aoRejectedCount > 0)) return false;
    if (schoolFilter === 'rejected' && c.aoRejectedCount === 0) return false;
    if (schoolTrainerFilter !== 'all' && c.trainerId !== schoolTrainerFilter) return false;
    if (trimmedSchoolSearch) {
      const hay = `${c.schoolName} ${c.trainerName} ${c.route} ${c.subjectLabel} ${c.classesLabel}`.toLowerCase();
      if (!hay.includes(trimmedSchoolSearch)) return false;
    }
    return matchesDateFilter({
      dateFilter,
      dateFilterMode: 'all',
      fromIso: c.fromIso,
      toIso: c.toIso,
      approvedIsoDates: [c.aoApprovedIsoDate, c.trainerApprovedIsoDate].filter(Boolean),
    });
  });

  const selectedTrainerSummary =
    overview.trainerSummaries.find((t) => t.trainerId === selectedTrainerId) ?? null;

  const selectedSchoolCard =
    schoolCards.find((c) => c.key === selectedSchoolCardKey) ?? null;

  const handleOpenTrainerDetails = (trainerId: number) => {
    setSelectedSchoolCardKey(null);
    setSelectedTrainerId(trainerId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSchoolDetails = (cardKey: string) => {
    setSelectedTrainerId(null);
    setSelectedSchoolCardKey(cardKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filterClasses = (rows: ClassApprovalRow[], filter: ClassFilter) => {
    if (filter === 'approved') return rows.filter((r) => r.trDecision.st === 'Approved');
    if (filter === 'unapproved') return rows.filter((r) => r.trDecision.st !== 'Approved');
    if (filter === 'rejected') return rows.filter((r) => r.trDecision.st === 'Rejected' || r.aoDecision.st === 'Rejected');
    return rows;
  };

  if (selectedSchoolCard) {
    const schoolRejections = selectedSchoolCard.rejectionNotes.filter((n) => n.stage === 'AO');
    const trainerRejections = selectedSchoolCard.rejectionNotes.filter((n) => n.stage === 'Trainer');

    return (
      <div className="space-y-5" id="school-approval-details-page">
        {/* Top Back Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedSchoolCardKey(null)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to 2. School approval status</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {selectedSchoolCard.readyToPublishCount > 0 && onPublishEntries && (
              <button
                type="button"
                onClick={() => onPublishEntries(selectedSchoolCard.readyToPublishEntryIds)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Publish ({selectedSchoolCard.readyToPublishCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Portal Login</span>
            </button>
          </div>
        </div>

        {/* Dedicated School Header & Summary Card */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-5 sm:px-6 dark:border-slate-800">
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {selectedSchoolCard.schoolName}
              </h1>
              <p className="mt-1 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                {selectedSchoolCard.route} · Subject: {selectedSchoolCard.subjectLabel} · Trainer:{' '}
                {selectedSchoolCard.trainerName}
              </p>
            </div>
            <AoStageBadge summary={selectedSchoolCard} />
          </div>

          <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-5 sm:divide-y-0 sm:divide-x dark:divide-slate-800">
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total classes</p>
              <p className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums dark:text-white">
                {selectedSchoolCard.totalClasses}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">School approved</p>
              <p className="mt-0.5 text-lg font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                {selectedSchoolCard.aoApprovedCount}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending review</p>
              <p className="mt-0.5 text-lg font-bold text-amber-700 tabular-nums dark:text-amber-400">
                {selectedSchoolCard.aoPendingCount + selectedSchoolCard.aoWaitingForTrainerCount}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Rejected</p>
              <p className="mt-0.5 text-lg font-bold text-rose-700 tabular-nums dark:text-rose-400">
                {selectedSchoolCard.aoRejectedCount + selectedSchoolCard.trainerRejectedCount}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Published</p>
              <p className="mt-0.5 text-lg font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
                {selectedSchoolCard.publishedCount} / {selectedSchoolCard.totalClasses}
              </p>
            </div>
          </div>
        </section>

        {/* Full Details & Dates Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">School training &amp; approval details</h2>

          <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-xs sm:grid-cols-2">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">School Name</dt>
              <dd className="text-right font-semibold text-slate-900 dark:text-white">
                {selectedSchoolCard.schoolName}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Trainer Name</dt>
              <dd className="text-right font-semibold text-slate-900 dark:text-white">
                {selectedSchoolCard.trainerName}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Training Date (From – To)</dt>
              <dd className="text-right font-semibold text-slate-900 tabular-nums dark:text-white">
                {selectedSchoolCard.fromDate} – {selectedSchoolCard.toDate}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Session</dt>
              <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
                {selectedSchoolCard.sessionsLabel}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Class</dt>
              <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
                {selectedSchoolCard.classesLabel}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Time</dt>
              <dd className="text-right font-medium text-slate-800 tabular-nums dark:text-slate-200">
                {selectedSchoolCard.timeRange}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Schedule Sent Date</dt>
              <dd className="text-right font-medium text-slate-800 tabular-nums dark:text-slate-200">
                {fw.ao || fw.tr || 'Not sent'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Approved Date</dt>
              <dd
                className={`text-right tabular-nums ${
                  selectedSchoolCard.aoApprovedLastTime
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : 'font-medium text-slate-500 dark:text-slate-400'
                }`}
              >
                {selectedSchoolCard.aoApprovedLastTime || 'Pending'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Trainer Approved Date</dt>
              <dd className="text-right font-medium text-slate-800 tabular-nums dark:text-slate-200">
                {selectedSchoolCard.trainerApprovedLastTime || 'Pending'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Rejected Date</dt>
              <dd
                className={`text-right tabular-nums ${
                  selectedSchoolCard.aoRejectedLastTime
                    ? 'font-semibold text-rose-700 dark:text-rose-400'
                    : 'font-medium text-slate-500 dark:text-slate-400'
                }`}
              >
                {selectedSchoolCard.aoRejectedLastTime || '—'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Approved Status</dt>
              <dd
                className={`text-right font-semibold tabular-nums ${
                  selectedSchoolCard.aoStatus === 'Approved'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : selectedSchoolCard.aoStatus === 'Partial'
                      ? 'text-indigo-700 dark:text-indigo-300'
                      : selectedSchoolCard.aoStatus === 'Pending'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {selectedSchoolCard.approvedStatusLabel}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="font-medium text-slate-500 dark:text-slate-400">Rejected Status</dt>
              <dd
                className={`text-right font-semibold tabular-nums ${
                  selectedSchoolCard.aoRejectedCount > 0 || selectedSchoolCard.trainerRejectedCount > 0
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {selectedSchoolCard.rejectedStatusLabel}
              </dd>
            </div>
          </dl>
        </section>

        {/* Session-by-session Table */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Session-by-session schedule</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Session</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                  <th className="px-4 py-3 font-semibold">Training Date</th>
                  <th className="px-4 py-3 font-semibold">Subject</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {selectedSchoolCard.sessionDetails.map((ses) => (
                  <tr key={`${ses.entryId}-${ses.sessionNumber}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-semibold text-indigo-700 whitespace-nowrap dark:text-indigo-300">
                      {ses.label}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{ses.classesLabel}</td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-200">
                      {ses.timeRange}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums font-medium text-slate-900 dark:text-white">
                      {ses.formattedDate}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{ses.subject}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {(schoolRejections.length > 0 || trainerRejections.length > 0) && (
          <section className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200">
            <h2 className="font-bold">Rejection reasons</h2>
            <ul className="mt-2 space-y-1">
              {schoolRejections.map((note) => (
                <li key={`ao-${note.entryId}`} className="tabular-nums">
                  <span className="font-semibold">School rejected</span> ({formatDisplayDate(note.date)}) — &ldquo;
                  {note.reason}&rdquo;
                </li>
              ))}
              {trainerRejections.map((note) => (
                <li key={`tr-${note.entryId}`} className="tabular-nums">
                  <span className="font-semibold">Trainer rejected</span> ({formatDisplayDate(note.date)}) — &ldquo;
                  {note.reason}&rdquo;
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }

  if (selectedTrainerSummary) {
    const activeClassFilter = classFilterByTrainer[selectedTrainerSummary.trainerId] ?? 'all';
    const visibleClasses = filterClasses(selectedTrainerSummary.classes, activeClassFilter);
    const readyEntryIds = selectedTrainerSummary.classes
      .filter((c) => !c.published && c.aoReady && c.aoDecision.st === 'Approved')
      .map((c) => c.entry.id);

    return (
      <div className="space-y-5" id="class-by-class-details-page">
        {/* Top Back Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedTrainerId(null)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to 1. Trainer &amp; class approvals</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {readyEntryIds.length > 0 && onPublishEntries && (
              <button
                type="button"
                onClick={() => onPublishEntries(readyEntryIds)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Publish ({readyEntryIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Portal Login</span>
            </button>
          </div>
        </div>

        {/* Dedicated Trainer Header & KPI Summary Card */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-5 sm:px-6 dark:border-slate-800">
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Class-by-class details: {selectedTrainerSummary.trainerName}
              </h1>
              <p className="mt-1 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                Dates: {selectedTrainerSummary.dateRange} · Subjects: {selectedTrainerSummary.subjectsLabel} · Time:{' '}
                {selectedTrainerSummary.timeRange}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <TrainerStageBadge summary={selectedTrainerSummary} />
              <AoStageBadge summary={selectedTrainerSummary} />
            </div>
          </div>

          <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-5 sm:divide-y-0 sm:divide-x dark:divide-slate-800">
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total classes</p>
              <p className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums dark:text-white">
                {selectedTrainerSummary.totalClasses}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Trainer approved</p>
              <p className="mt-0.5 text-lg font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                {selectedTrainerSummary.trainerApprovedCount}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Trainer pending</p>
              <p className="mt-0.5 text-lg font-bold text-amber-700 tabular-nums dark:text-amber-400">
                {selectedTrainerSummary.trainerPendingCount}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Rejected</p>
              <p className="mt-0.5 text-lg font-bold text-rose-700 tabular-nums dark:text-rose-400">
                {selectedTrainerSummary.trainerRejectedCount + selectedTrainerSummary.aoRejectedCount}
              </p>
            </div>
            <div className="px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Published</p>
              <p className="mt-0.5 text-lg font-bold text-indigo-700 tabular-nums dark:text-indigo-400">
                {selectedTrainerSummary.publishedCount} / {selectedTrainerSummary.totalClasses}
              </p>
            </div>
          </div>
        </section>

        {/* Class-by-class Details Table Card */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Assigned classes breakdown</h2>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                Schedule Sent Date: {fw.tr || 'Not sent'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
              {(
                [
                  { id: 'all', label: `All (${selectedTrainerSummary.totalClasses})` },
                  { id: 'approved', label: `Approved (${selectedTrainerSummary.trainerApprovedCount})` },
                  { id: 'unapproved', label: `Not approved (${selectedTrainerSummary.trainerUnapprovedCount})` },
                  { id: 'rejected', label: `Rejected (${selectedTrainerSummary.trainerRejectedCount})` },
                ] as { id: ClassFilter; label: string }[]
              ).map((cf) => (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() =>
                    setClassFilterByTrainer((prev) => ({
                      ...prev,
                      [selectedTrainerSummary.trainerId]: cf.id,
                    }))
                  }
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                    activeClassFilter === cf.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {cf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Date, Subject &amp; Time</th>
                  <th className="px-4 py-3 font-semibold">School &amp; Cluster</th>
                  <th className="px-4 py-3 font-semibold">Trainer approval</th>
                  <th className="px-4 py-3 font-semibold">School approval</th>
                  <th className="px-4 py-3 font-semibold">Publish status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {visibleClasses.map((row) => (
                  <tr key={row.entry.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      <p className="font-semibold text-slate-900 dark:text-white">{formatDisplayDate(row.entry.date)}</p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {row.entry.subject} · {row.entry.sessions} sess · {row.timeSlot}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">{row.schoolName}</p>
                      <p className="text-slate-500 dark:text-slate-400">{row.entry.route}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.trDecision.st} />
                      {row.trDecision.time && (
                        <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
                        <span className="text-slate-400 dark:text-slate-500">Waiting for trainer</span>
                      ) : (
                        <>
                          <StatusBadge status={row.aoDecision.st} />
                          {row.aoDecision.time && (
                            <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
                        <div>
                          <StatusBadge status="Published" />
                          {row.publishTime && (
                            <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                              {row.publishTime}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          {row.aoDecision.st === 'Approved' ? 'Ready to publish' : 'Pending'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {visibleClasses.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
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

  return (
    <div className="space-y-6">
      {/* Header & Overview Box */}
      <section
        id="approval-publish-status-box"
        className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5 sm:px-6 lg:flex-nowrap dark:border-slate-800">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Approval &amp; Publish status
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {activeSheet === 'trainer'
                ? 'Track Trainer approvals and pending classes alongside overall publish progress.'
                : 'Review School approvals and publish School-approved classes progressively.'}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Portal Login</span>
            </button>
            <StatusBadge status={overall} />
          </div>
        </div>

        {activeSheet === 'trainer' ? (
          <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 sm:divide-x dark:divide-slate-800">
            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                1. Trainer approval status
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums dark:text-white">
                {overview.classesTrainerApproved} / {overview.totalClasses}{' '}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">approved</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {overview.classesTrainerPending} pending
                </span>
                {' for trainer approval'}
                {overview.classesTrainerRejected > 0 ? ` · ${overview.classesTrainerRejected} rejected` : ''}
                {' · '}
                {overview.trainersFullyApproved}/{overview.totalTrainers} trainers done (
                {overview.trainersPending + overview.trainersPartial} pending)
              </p>
            </div>

            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">2. Publish status</p>
              <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                {overview.publishedClassesCount} / {overview.totalClasses}{' '}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">published</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {overview.publishPendingCount} remaining
                </span>{' '}
                to publish
                {overview.readyToPublishCount > 0 ? ` · ${overview.readyToPublishCount} School-approved ready` : ''}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-y-0 sm:divide-x dark:divide-slate-800">
            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">1. School approval</p>
              <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums dark:text-white">
                {overview.classesAoApproved} / {overview.totalClasses}{' '}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">approved</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {schoolCardsApprovedCount}/{schoolCards.length} school batches approved
                {overview.classesAoRejected > 0 ? ` · ${overview.classesAoRejected} School rejected` : ''}
              </p>
            </div>

            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">2. Pending approval</p>
              <p className="mt-1 text-xl font-bold text-amber-700 tabular-nums dark:text-amber-400">
                {Math.max(0, overview.totalClasses - overview.classesAoApproved - overview.classesAoRejected)} /{' '}
                {overview.totalClasses}{' '}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">pending</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {overview.classesAoPendingReview} ready for School ·{' '}
                {Math.max(
                  0,
                  overview.totalClasses -
                    overview.classesAoApproved -
                    overview.classesAoRejected -
                    overview.classesAoPendingReview
                )}{' '}
                waiting trainer
              </p>
            </div>

            <div className="p-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">3. Publish status</p>
              <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                {overview.publishedClassesCount} / {overview.totalClasses}{' '}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">published</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {overview.publishPendingCount} remaining
                </span>{' '}
                to publish
                {overview.readyToPublishCount > 0 ? ` · ${overview.readyToPublishCount} School-approved ready` : ''}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Two-Sheet Switcher: 1. Trainer & class approvals | 2. School approval status */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Approval sheets"
          className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            id="approval-sheet-tab-trainer"
            aria-selected={activeSheet === 'trainer'}
            aria-controls="approval-sheet-panel-trainer"
            onClick={() => setActiveSheet('trainer')}
            className={`-mb-px inline-flex items-center gap-2 rounded-t-lg border border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeSheet === 'trainer'
                ? 'border-slate-200 border-b-indigo-600 bg-white text-indigo-700 dark:border-slate-800 dark:border-b-indigo-400 dark:bg-slate-900 dark:text-indigo-300'
                : 'border-transparent text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
            }`}
          >
            <span>1. Trainer &amp; class approvals</span>
            <span
              className={`text-xs font-medium tabular-nums ${
                activeSheet === 'trainer'
                  ? 'text-indigo-600 dark:text-indigo-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {overview.classesTrainerApproved}/{overview.totalClasses}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="approval-sheet-tab-school"
            aria-selected={activeSheet === 'school'}
            aria-controls="approval-sheet-panel-school"
            onClick={() => setActiveSheet('school')}
            className={`-mb-px inline-flex items-center gap-2 rounded-t-lg border border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeSheet === 'school'
                ? 'border-slate-200 border-b-indigo-600 bg-white text-indigo-700 dark:border-slate-800 dark:border-b-indigo-400 dark:bg-slate-900 dark:text-indigo-300'
                : 'border-transparent text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white'
            }`}
          >
            <span>2. School approval status</span>
            <span
              className={`text-xs font-medium tabular-nums ${
                activeSheet === 'school'
                  ? 'text-indigo-600 dark:text-indigo-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {overview.classesAoApproved}/{overview.totalClasses}
            </span>
          </button>
        </div>

        {/* Sheet 1: Trainer Boxes */}
        {activeSheet === 'trainer' && (
          <section
            role="tabpanel"
            id="approval-sheet-panel-trainer"
            aria-labelledby="approval-sheet-tab-trainer"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  1. Trainer &amp; class approvals
                </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Select a trainer box to inspect approved, pending, and rejected classes with reasons.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              {(
                [
                  { id: 'all', label: `All (${overview.totalTrainers})` },
                  { id: 'approved', label: `Approved (${overview.trainersFullyApproved})` },
                  {
                    id: 'unapproved',
                    label: `Not approved (${overview.totalTrainers - overview.trainersFullyApproved})`,
                  },
                  { id: 'rejected', label: `Rejected (${overview.trainersRejected})` },
                ] as { id: TrainerFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTrainerFilter(f.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    trainerFilter === f.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {fw.tr ? (
              <span className="text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                Forwarded {fw.tr}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onForward('tr')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Forward to trainers</span>
              </button>
            )}
          </div>
        </div>

        {/* Box Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTrainers.map((summary) => {
            const approvedPct = summary.totalClasses
              ? Math.round((summary.trainerApprovedCount / summary.totalClasses) * 100)
              : 0;
            const rejectedPct = summary.totalClasses
              ? Math.round((summary.trainerRejectedCount / summary.totalClasses) * 100)
              : 0;

            return (
              <article
                key={summary.trainerId}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-3">
                  {/* Box Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate dark:text-white">
                        {summary.trainerName}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {summary.totalClasses} assigned · {summary.publishedCount}/{summary.totalClasses} published
                      </p>
                    </div>
                    <TrainerStageBadge summary={summary} />
                  </div>

                  {/* AO status badge row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <AoStageBadge summary={summary} />
                  </div>

                  {/* Schedule sent & decision dates */}
                  <dl className="grid grid-cols-1 gap-1 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-950/40">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-medium text-slate-500 dark:text-slate-400">Schedule Sent Date</dt>
                      <dd className="font-medium text-slate-800 tabular-nums dark:text-slate-200">
                        {fw.tr || 'Not sent'}
                      </dd>
                    </div>
                    {summary.trainerApprovedLastTime && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="font-medium text-slate-500 dark:text-slate-400">Approved Date</dt>
                        <dd className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {summary.trainerApprovedLastTime}
                        </dd>
                      </div>
                    )}
                    {summary.trainerRejectedLastTime && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="font-medium text-slate-500 dark:text-slate-400">Rejected Date</dt>
                        <dd className="font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                          {summary.trainerRejectedLastTime}
                        </dd>
                      </div>
                    )}
                    {!summary.trainerApprovedLastTime && !summary.trainerRejectedLastTime && (
                      <div className="flex items-center justify-between gap-2">
                        <dt className="font-medium text-slate-500 dark:text-slate-400">Approved / Rejected Date</dt>
                        <dd className="font-medium text-slate-500 tabular-nums dark:text-slate-400">Pending</dd>
                      </div>
                    )}
                  </dl>

                  {/* 3-cell class breakdown strip */}
                  <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/70 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
                    <div className="px-2 py-2">
                      <p className="text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {summary.trainerApprovedCount}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Approved</p>
                    </div>
                    <div className="px-2 py-2">
                      <p className="text-sm font-bold text-amber-700 tabular-nums dark:text-amber-400">
                        {summary.trainerPendingCount}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Pending</p>
                    </div>
                    <div className="px-2 py-2">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          summary.trainerRejectedCount > 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {summary.trainerRejectedCount}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Rejected</p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 flex dark:bg-slate-800"
                    aria-hidden="true"
                  >
                    {approvedPct > 0 && <div className="bg-emerald-500" style={{ width: `${approvedPct}%` }} />}
                    {rejectedPct > 0 && <div className="bg-rose-500" style={{ width: `${rejectedPct}%` }} />}
                  </div>

                  {/* Rejection notes inside box */}
                  {summary.rejectionNotes.length > 0 && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200">
                      <p className="font-semibold">
                        Rejection reason{summary.rejectionNotes.length > 1 ? 's' : ''} ({summary.rejectionNotes.length}):
                      </p>
                      <ul className="mt-1 space-y-1">
                        {summary.rejectionNotes.map((note) => (
                          <li key={`${note.stage}-${note.entryId}`} className="tabular-nums leading-snug">
                            <span className="font-semibold">{note.stage}:</span> {note.schoolName} (
                            {formatDisplayDate(note.date)}) — &ldquo;{note.reason}&rdquo;
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Box Footer */}
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                    {summary.readyToPublishCount > 0
                      ? `${summary.readyToPublishCount} ready to publish`
                      : summary.trainerPendingCount === 0
                        ? 'All classes decided'
                        : `${summary.trainerPendingCount} pending trainer`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenTrainerDetails(summary.trainerId)}
                    aria-label={`Inspect classes for ${summary.trainerName}`}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 whitespace-nowrap dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                  >
                    <span>View classes ({summary.totalClasses})</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {filteredTrainers.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            No trainers match this approval filter.
          </div>
        )}
          </section>
        )}

        {/* Sheet 2: School-wise Approval Status Boxes */}
        {activeSheet === 'school' && (
          <section
            role="tabpanel"
            id="approval-sheet-panel-school"
            aria-labelledby="approval-sheet-tab-school"
            className="space-y-4"
          >
            {(fw.tr || overview.anyTrainerApprovedClasses || overview.classesAoApproved > 0) && aoItem ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      2. School approval status
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      School-wise training dates, sessions, classes, time windows, and School approval or rejection
                      details.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {fw.ao ? (
                      <span className="text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                        Forwarded {fw.ao}
                      </span>
                    ) : overview.anyTrainerApprovedClasses ? (
                      <button
                        type="button"
                        onClick={() => onForward('ao')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Forward to Schools ({overview.classesTrainerApproved} ready)</span>
                      </button>
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Waiting for at least one trainer to approve
                      </span>
                    )}

                    {!published && overview.readyToPublishCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onForward('pub')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Publish School approved ({overview.readyToPublishCount})</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Sheet 2 Filters: Search, Trainer dropdown, Date filter, and Status tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={schoolSearch}
                        onChange={(e) => setSchoolSearch(e.target.value)}
                        placeholder="Search school, trainer, class..."
                        aria-label="Search school approvals"
                        className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>

                    <select
                      value={schoolTrainerFilter}
                      onChange={(e) =>
                        setSchoolTrainerFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                      }
                      aria-label="Filter by trainer"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <option value="all">All trainers ({overview.totalTrainers})</option>
                      {overview.trainerSummaries.map((t) => (
                        <option key={t.trainerId} value={t.trainerId}>
                          {t.trainerName}
                        </option>
                      ))}
                    </select>

                    <div className="relative flex items-center">
                      <Calendar
                        className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="date"
                        value={dateFilter}
                        onChange={(e) => setDateFilter(e.target.value)}
                        aria-label="Filter school cards by date"
                        className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>

                    {dateFilter && (
                      <button
                        type="button"
                        onClick={() => setDateFilter('')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reset date</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
                    {(
                      [
                        { id: 'all', label: `All (${schoolCards.length})` },
                        { id: 'approved', label: `Approved (${schoolCardsApprovedCount})` },
                        { id: 'pending', label: `Pending (${schoolCardsPendingCount})` },
                        { id: 'rejected', label: `Rejected (${schoolCardsRejectedCount})` },
                      ] as { id: SchoolFilter; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSchoolFilter(f.id)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          schoolFilter === f.id
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* School Cards Grid (Front shows School header + 4 key summary fields; click to open full details page) */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredSchoolCards.map((card) => (
                    <article
                      key={`school-card-${card.key}`}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-800"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenSchoolDetails(card.key)}
                        aria-label={`View approval details for ${card.schoolName}`}
                        className="w-full space-y-3 text-left focus:outline-none"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900 leading-snug dark:text-white">
                              {card.schoolName}
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              {card.route} · {card.subjectLabel}
                            </p>
                          </div>
                          <AoStageBadge summary={card} />
                        </div>

                        <dl className="grid grid-cols-1 gap-1.5 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-950/40">
                          <div className="flex items-start justify-between gap-3">
                            <dt className="font-medium text-slate-500 shrink-0 dark:text-slate-400">
                              Training Date (From – To)
                            </dt>
                            <dd className="text-right font-semibold text-slate-900 tabular-nums dark:text-white">
                              {card.fromDate} – {card.toDate}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <dt className="font-medium text-slate-500 shrink-0 dark:text-slate-400">Trainer Name</dt>
                            <dd className="text-right font-semibold text-slate-900 dark:text-white">
                              {card.trainerName}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <dt className="font-medium text-slate-500 shrink-0 dark:text-slate-400">Approved Status</dt>
                            <dd
                              className={`text-right font-semibold tabular-nums ${
                                card.aoStatus === 'Approved'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : card.aoStatus === 'Partial'
                                    ? 'text-indigo-700 dark:text-indigo-300'
                                    : card.aoStatus === 'Pending'
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {card.approvedStatusLabel}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <dt className="font-medium text-slate-500 shrink-0 dark:text-slate-400">Rejected Status</dt>
                            <dd
                              className={`text-right font-semibold tabular-nums ${
                                card.aoRejectedCount > 0 || card.trainerRejectedCount > 0
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {card.rejectedStatusLabel}
                            </dd>
                          </div>
                        </dl>
                      </button>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
                        {card.readyToPublishCount > 0 && onPublishEntries ? (
                          <button
                            type="button"
                            onClick={() => onPublishEntries(card.readyToPublishEntryIds)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <Send className="h-3 w-3" aria-hidden="true" />
                            <span>Publish ({card.readyToPublishCount})</span>
                          </button>
                        ) : card.publishedCount === card.totalClasses && card.totalClasses > 0 ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Published ({card.publishedCount}/{card.totalClasses})
                          </span>
                        ) : (
                          <span>{card.publishPendingCount} pending publish</span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenSchoolDetails(card.key)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 whitespace-nowrap dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                        >
                          <span>View details</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                {filteredSchoolCards.length === 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    No schools match this approval filter or search query.
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">2. School approval status</h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  Forward the schedule to trainers first on Sheet 1. As trainers approve classes, School approval
                  progress and progressive publish controls appear here.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveSheet('trainer')}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Go to 1. Trainer &amp; class approvals
                  </button>
                  {!fw.tr && (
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
              </div>
            )}
          </section>
        )}
      </div>

      {published && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          All {overview.totalClasses} scheduled classes are published. This is now the official training schedule.
        </div>
      )}
    </div>
  );
}
