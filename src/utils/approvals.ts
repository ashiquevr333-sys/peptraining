import type {
  ApprovalItem,
  EntryApprovalDecision,
  HistoryEntry,
  ScheduleEntry,
  ScheduleState,
  School,
  Trainer,
} from '../types/scheduler';
import { formatDisplayDate, pad2 } from './dates';
import { getSchoolName, getTrainerName, isEntryPublished, isSchedulePublished } from './scheduler';

export type TrainerApprovalStageStatus = 'Approved' | 'Partial' | 'Rejected' | 'Pending';
export type AoApprovalStageStatus = 'Waiting' | 'Pending' | 'Partial' | 'Approved' | 'Rejected';

export function format12HourTime(hhmm: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return hhmm;
  const hour24 = Number(match[1]);
  const mins = match[2];
  if (!Number.isFinite(hour24) || hour24 < 0 || hour24 > 23) return hhmm;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${mins} ${period}`;
}

export function getSchoolTimeWindow(school?: School): string {
  if (!school || !school.ses.length) return '—';
  const starts = school.ses.map((q) => q.s).filter(Boolean).sort();
  const ends = school.ses.map((q) => q.e).filter(Boolean).sort();
  if (!starts.length || !ends.length) return '—';
  return `${format12HourTime(starts[0])} – ${format12HourTime(ends[ends.length - 1])}`;
}

export interface SchoolSessionDetail {
  entryId: number;
  subject: string;
  sessionNumber: number;
  label: string;
  classesLabel: string;
  timeRange: string;
  date: string;
  formattedDate: string;
}

export function getSchoolEntrySessionDetails(
  entry: ScheduleEntry,
  school?: School
): SchoolSessionDetail[] {
  const formattedDate = formatDisplayDate(entry.date);
  if (!school || !school.ses.length) {
    return [
      {
        entryId: entry.id,
        subject: entry.subject,
        sessionNumber: 1,
        label: 'Session 1',
        classesLabel: school?.cls.length ? school.cls.join(', ') : 'All classes',
        timeRange: '—',
        date: entry.date,
        formattedDate,
      },
    ];
  }

  const perDay = Math.max(1, school.ses.length);
  const count = Math.max(1, Math.min(entry.sessions || perDay, school.ses.length));
  const offset = (Math.max(1, entry.part || 1) - 1) * perDay;

  const details: SchoolSessionDetail[] = [];
  for (let i = 0; i < count; i++) {
    const ses = school.ses[i];
    const sessionNumber = offset + i + 1;
    const classesLabel =
      ses.c && ses.c.length > 0
        ? ses.c.join(', ')
        : school.cls.length > 0
          ? school.cls.join(', ')
          : 'All classes';
    const timeRange =
      ses.s && ses.e ? `${format12HourTime(ses.s)} – ${format12HourTime(ses.e)}` : '—';
    details.push({
      entryId: entry.id,
      subject: entry.subject,
      sessionNumber,
      label: `Session ${sessionNumber}`,
      classesLabel,
      timeRange,
      date: entry.date,
      formattedDate,
    });
  }
  return details;
}

export interface ClassApprovalRow {
  entry: ScheduleEntry;
  schoolName: string;
  trainerName: string;
  timeSlot: string;
  trDecision: EntryApprovalDecision;
  aoDecision: EntryApprovalDecision;
  aoReady: boolean;
  published: boolean;
  publishTime?: string;
}

export interface RejectionNote {
  entryId: number;
  stage: 'Trainer' | 'AO';
  schoolName: string;
  date: string;
  subject: string;
  reason: string;
  time?: string;
}

export interface TrainerApprovalSummary {
  trainerId: number;
  trainerName: string;
  approvalIndex: number;
  totalClasses: number;
  trainerApprovedCount: number;
  trainerPendingCount: number;
  trainerRejectedCount: number;
  trainerUnapprovedCount: number;
  trainerStatus: TrainerApprovalStageStatus;
  trainerLastTime?: string;
  trainerApprovedLastTime?: string;
  trainerRejectedLastTime?: string;
  aoApprovedCount: number;
  aoPendingCount: number;
  aoRejectedCount: number;
  aoWaitingForTrainerCount: number;
  aoStatus: AoApprovalStageStatus;
  aoLastTime?: string;
  aoApprovedLastTime?: string;
  aoRejectedLastTime?: string;
  publishedCount: number;
  readyToPublishCount: number;
  publishPendingCount: number;
  dateRange: string;
  fromIso: string;
  toIso: string;
  trainerApprovedIsoDate: string;
  aoApprovedIsoDate: string;
  subjectsLabel: string;
  timeRange: string;
  rejectionNotes: RejectionNote[];
  classes: ClassApprovalRow[];
}

export interface ApprovalOverviewSummary {
  totalTrainers: number;
  trainersFullyApproved: number;
  trainersPartial: number;
  trainersPending: number;
  trainersRejected: number;
  totalClasses: number;
  classesTrainerApproved: number;
  classesTrainerPending: number;
  classesTrainerRejected: number;
  classesTrainerUnapproved: number;
  classesAoApproved: number;
  classesAoPendingReview: number;
  classesAoRejected: number;
  publishedClassesCount: number;
  publishPendingCount: number;
  readyToPublishCount: number;
  canPublishAny: boolean;
  anyTrainerApprovedClasses: boolean;
  allClassesTrainerApproved: boolean;
  allClassesAoApproved: boolean;
  trainerSummaries: TrainerApprovalSummary[];
}

export interface SchoolApprovalCardSummary {
  key: string;
  schoolId: number;
  schoolName: string;
  route: string;
  trainerId: number;
  trainerName: string;
  subjectLabel: string;
  fromDate: string;
  toDate: string;
  fromIso: string;
  toIso: string;
  trainingDateRange: string;
  timeRange: string;
  sessionsLabel: string;
  classesLabel: string;
  sessionDetails: SchoolSessionDetail[];
  totalClasses: number;
  trainerApprovedCount: number;
  trainerRejectedCount: number;
  trainerApprovedLastTime?: string;
  trainerApprovedIsoDate: string;
  aoApprovedCount: number;
  aoPendingCount: number;
  aoRejectedCount: number;
  aoWaitingForTrainerCount: number;
  aoStatus: AoApprovalStageStatus;
  aoApprovedLastTime?: string;
  aoApprovedIsoDate: string;
  aoRejectedLastTime?: string;
  approvedStatusLabel: string;
  rejectedStatusLabel: string;
  publishedCount: number;
  readyToPublishCount: number;
  publishPendingCount: number;
  readyToPublishEntryIds: number[];
  rejectionNotes: RejectionNote[];
}

export type DateFilterMode = 'all' | 'training' | 'approved';
export type ApprovalNotificationActor = 'School' | 'Trainer';
export type NotificationPublishFilter = 'all' | 'ready' | 'published';

export interface ApprovalNotificationItem {
  id: string;
  actorType: ApprovalNotificationActor;
  actorName: string;
  trainerId: number;
  trainerName: string;
  schoolId?: number;
  schoolCardKey?: string;
  approvedCount: number;
  totalClasses: number;
  approvedAt: string;
  approvedIsoDate: string;
  sortMs: number;
  trainingFromIso: string;
  trainingToIso: string;
  trainingDateRange: string;
  subjectLabel: string;
  publishedCount: number;
  readyToPublishCount: number;
  readyToPublishEntryIds: number[];
}

export interface ApprovalNotificationDateGroup {
  dateIso: string;
  dateLabel: string;
  items: ApprovalNotificationItem[];
  readyItemsCount: number;
  readyClassesCount: number;
}

export function parseApprovalTimestampToIso(value?: string): { isoDate: string; sortMs: number } | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const hour = Number(isoMatch[4] ?? 0);
    const min = Number(isoMatch[5] ?? 0);
    const sec = Number(isoMatch[6] ?? 0);
    const sortMs = Date.UTC(year, month - 1, day, hour, min, sec);
    return {
      isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
      sortMs: Number.isFinite(sortMs) ? sortMs : 0,
    };
  }

  // Matches en-IN locale string: "4/12/2026, 4:53:43 pm" or "07/12/2026, 16:53:43"
  const inMatch =
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?/i.exec(trimmed);
  if (inMatch) {
    const day = Number(inMatch[1]);
    const month = Number(inMatch[2]);
    const year = Number(inMatch[3]);
    let hour = Number(inMatch[4] ?? 0);
    const min = Number(inMatch[5] ?? 0);
    const sec = Number(inMatch[6] ?? 0);
    const meridiem = inMatch[7]?.toLowerCase();
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const sortMs = Date.UTC(year, month - 1, day, hour, min, sec);
      return {
        isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
        sortMs: Number.isFinite(sortMs) ? sortMs : 0,
      };
    }
  }

  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    return {
      isoDate: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`,
      sortMs: parsed,
    };
  }

  return null;
}

export function matchesDateFilter(params: {
  dateFilter: string;
  dateFilterMode: DateFilterMode;
  fromIso: string;
  toIso: string;
  approvedIsoDates: string[];
}): boolean {
  const { dateFilter, dateFilterMode, fromIso, toIso, approvedIsoDates } = params;
  const target = dateFilter.trim();
  if (!target) return true;

  const matchesTraining = Boolean(fromIso && toIso && target >= fromIso && target <= toIso);
  const matchesApproved = approvedIsoDates.some((d) => d === target);

  if (dateFilterMode === 'training') return matchesTraining;
  if (dateFilterMode === 'approved') return matchesApproved;
  return matchesTraining || matchesApproved;
}

export function getEntryTrainerDecision(
  entry: ScheduleEntry,
  trainerApprovalItem?: ApprovalItem,
  hasExplicitPerEntryTr = false
): EntryApprovalDecision {
  if (entry.trAppr) {
    return entry.trAppr;
  }
  if (!hasExplicitPerEntryTr && trainerApprovalItem && (trainerApprovalItem.st === 'Approved' || trainerApprovalItem.st === 'Rejected')) {
    return {
      st: trainerApprovalItem.st,
      rem: trainerApprovalItem.rem,
      time: trainerApprovalItem.time,
    };
  }
  return { st: 'Pending' };
}

export function getEntryAoDecision(
  entry: ScheduleEntry,
  aoApprovalItem?: ApprovalItem,
  trainerApprovalItem?: ApprovalItem,
  hasExplicitPerEntryTr = false,
  hasExplicitPerEntryAo = false
): EntryApprovalDecision {
  const trDecision = getEntryTrainerDecision(entry, trainerApprovalItem, hasExplicitPerEntryTr);
  if (trDecision.st !== 'Approved') {
    if (entry.aoAppr?.st === 'Rejected') {
      return entry.aoAppr;
    }
    return { st: 'Pending' };
  }
  if (entry.aoAppr) {
    return entry.aoAppr;
  }
  if (!hasExplicitPerEntryAo && aoApprovalItem && (aoApprovalItem.st === 'Approved' || aoApprovalItem.st === 'Rejected')) {
    return {
      st: aoApprovalItem.st,
      rem: aoApprovalItem.rem,
      time: aoApprovalItem.time,
    };
  }
  return { st: 'Pending' };
}

export function computeApprovalOverview(
  sched: ScheduleState,
  schools: School[],
  trainers: Trainer[]
): ApprovalOverviewSummary {
  const apprMap = new Map(sched.appr.map((item, idx) => [item.k, { item, idx }]));
  const aoAppr = apprMap.get('ao')?.item;

  const trainerIds: number[] = [];
  const seen = new Set<number>();

  // Preserve trainer order from sched.appr first, then any entries missing from appr
  for (const item of sched.appr) {
    if (item.k.startsWith('t')) {
      const id = Number(item.k.slice(1));
      if (Number.isFinite(id) && !seen.has(id)) {
        seen.add(id);
        trainerIds.push(id);
      }
    }
  }
  for (const entry of sched.entries) {
    if (!seen.has(entry.trainer)) {
      seen.add(entry.trainer);
      trainerIds.push(entry.trainer);
    }
  }

  const trainerSummaries: TrainerApprovalSummary[] = trainerIds
    .map((trainerId) => {
      const trainerEntries = sched.entries
        .filter((e) => e.trainer === trainerId)
        .sort((a, b) => a.date.localeCompare(b.date));
      const trRecord = apprMap.get(`t${trainerId}`);
      const trApprItem = trRecord?.item;
      const trainerName =
        getTrainerName(trainers, trainerId) ||
        trApprItem?.label.replace(/^Trainer approval:\s*/i, '') ||
        `Trainer #${trainerId}`;

      const hasExplicitTr = trainerEntries.some((e) => Boolean(e.trAppr));
      const hasExplicitAo = trainerEntries.some((e) => Boolean(e.aoAppr));

      const schoolById = new Map(schools.map((s) => [s.id, s]));
      const classes: ClassApprovalRow[] = trainerEntries.map((entry) => {
        const school = schoolById.get(entry.school);
        const schoolName = school?.name || getSchoolName(schools, entry.school) || `School #${entry.school}`;
        const timeSlot = getSchoolTimeWindow(school);
        const trDecision = getEntryTrainerDecision(entry, trApprItem, hasExplicitTr);
        const aoDecision = getEntryAoDecision(entry, aoAppr, trApprItem, hasExplicitTr, hasExplicitAo);
        const published = isEntryPublished(entry, sched);
        return {
          entry,
          schoolName,
          trainerName,
          timeSlot,
          trDecision,
          aoDecision,
          aoReady: trDecision.st === 'Approved',
          published,
          publishTime: entry.pub ?? (published ? (sched.pub ?? undefined) : undefined),
        };
      });

      const totalClasses = classes.length;
      const trainerApprovedCount = classes.filter((c) => c.trDecision.st === 'Approved').length;
      const trainerPendingCount = classes.filter((c) => c.trDecision.st === 'Pending').length;
      const trainerRejectedCount = classes.filter((c) => c.trDecision.st === 'Rejected').length;
      const trainerUnapprovedCount = totalClasses - trainerApprovedCount;

      let trainerStatus: TrainerApprovalStageStatus = 'Pending';
      if (trainerRejectedCount > 0) {
        trainerStatus = 'Rejected';
      } else if (totalClasses > 0 && trainerApprovedCount === totalClasses) {
        trainerStatus = 'Approved';
      } else if (trainerApprovedCount > 0) {
        trainerStatus = 'Partial';
      }

      const aoApprovedCount = classes.filter((c) => c.trDecision.st === 'Approved' && c.aoDecision.st === 'Approved').length;
      const aoPendingCount = classes.filter((c) => c.trDecision.st === 'Approved' && c.aoDecision.st === 'Pending').length;
      const aoRejectedCount = classes.filter((c) => c.aoDecision.st === 'Rejected').length;
      const aoWaitingForTrainerCount = classes.filter((c) => c.trDecision.st !== 'Approved').length;
      const publishedCount = classes.filter((c) => c.published).length;
      const readyToPublishCount = classes.filter(
        (c) => !c.published && c.trDecision.st === 'Approved' && c.aoDecision.st === 'Approved'
      ).length;
      const publishPendingCount = totalClasses - publishedCount;

      let aoStatus: AoApprovalStageStatus = 'Waiting';
      if (aoRejectedCount > 0) {
        aoStatus = 'Rejected';
      } else if (trainerApprovedCount === 0) {
        aoStatus = 'Waiting';
      } else if (totalClasses > 0 && aoApprovedCount === totalClasses) {
        aoStatus = 'Approved';
      } else if (aoApprovedCount > 0) {
        aoStatus = 'Partial';
      } else {
        aoStatus = 'Pending';
      }

      const rejectionNotes: RejectionNote[] = [];
      for (const row of classes) {
        if (row.trDecision.st === 'Rejected') {
          rejectionNotes.push({
            entryId: row.entry.id,
            stage: 'Trainer',
            schoolName: row.schoolName,
            date: row.entry.date,
            subject: row.entry.subject,
            reason: row.trDecision.rem || 'No reason provided',
            time: row.trDecision.time,
          });
        }
        if (row.aoDecision.st === 'Rejected') {
          rejectionNotes.push({
            entryId: row.entry.id,
            stage: 'AO',
            schoolName: row.schoolName,
            date: row.entry.date,
            subject: row.entry.subject,
            reason: row.aoDecision.rem || 'No reason provided',
            time: row.aoDecision.time,
          });
        }
      }

      const trainerTimes = classes.map((c) => c.trDecision.time).filter((t): t is string => Boolean(t));
      const trainerApprovedTimes = classes
        .filter((c) => c.trDecision.st === 'Approved' && c.trDecision.time)
        .map((c) => c.trDecision.time as string);
      const trainerRejectedTimes = classes
        .filter((c) => c.trDecision.st === 'Rejected' && c.trDecision.time)
        .map((c) => c.trDecision.time as string);
      const aoTimes = classes.map((c) => c.aoDecision.time).filter((t): t is string => Boolean(t));
      const aoApprovedTimes = classes
        .filter((c) => c.trDecision.st === 'Approved' && c.aoDecision.st === 'Approved' && c.aoDecision.time)
        .map((c) => c.aoDecision.time as string);
      const aoRejectedTimes = classes
        .filter((c) => c.aoDecision.st === 'Rejected' && c.aoDecision.time)
        .map((c) => c.aoDecision.time as string);

      const sortedDates = classes.map((c) => c.entry.date).filter(Boolean).sort();
      const dateRange =
        sortedDates.length === 0
          ? '—'
          : sortedDates[0] === sortedDates[sortedDates.length - 1]
            ? formatDisplayDate(sortedDates[0])
            : `${formatDisplayDate(sortedDates[0])} – ${formatDisplayDate(sortedDates[sortedDates.length - 1])}`;

      const uniqueSubjects = [...new Set(classes.map((c) => c.entry.subject).filter(Boolean))];
      const subjectsLabel = uniqueSubjects.length > 0 ? uniqueSubjects.join(', ') : '—';

      const allStarts: string[] = [];
      const allEnds: string[] = [];
      for (const c of classes) {
        const sch = schoolById.get(c.entry.school);
        if (!sch) continue;
        for (const ses of sch.ses) {
          if (ses.s) allStarts.push(ses.s);
          if (ses.e) allEnds.push(ses.e);
        }
      }
      allStarts.sort();
      allEnds.sort();
      const timeRange =
        allStarts.length > 0 && allEnds.length > 0
          ? `${format12HourTime(allStarts[0])} – ${format12HourTime(allEnds[allEnds.length - 1])}`
          : '—';

      const trainerApprovedLastTime =
        trainerApprovedTimes[trainerApprovedTimes.length - 1] ??
        (trainerApprovedCount > 0 && trApprItem?.st === 'Approved' ? trApprItem.time : undefined);
      const aoApprovedLastTime =
        aoApprovedTimes[aoApprovedTimes.length - 1] ??
        (aoApprovedCount > 0 && aoAppr?.st === 'Approved' ? aoAppr.time : undefined);

      return {
        trainerId,
        trainerName,
        approvalIndex: trRecord?.idx ?? -1,
        totalClasses,
        trainerApprovedCount,
        trainerPendingCount,
        trainerRejectedCount,
        trainerUnapprovedCount,
        trainerStatus,
        trainerLastTime:
          trainerTimes[trainerTimes.length - 1] ??
          (trainerApprovedCount + trainerRejectedCount > 0 ? trApprItem?.time : undefined),
        trainerApprovedLastTime,
        trainerRejectedLastTime:
          trainerRejectedTimes[trainerRejectedTimes.length - 1] ??
          (trainerRejectedCount > 0 && trApprItem?.st === 'Rejected' ? trApprItem.time : undefined),
        aoApprovedCount,
        aoPendingCount,
        aoRejectedCount,
        aoWaitingForTrainerCount,
        aoStatus,
        aoLastTime:
          aoTimes[aoTimes.length - 1] ?? (aoApprovedCount + aoRejectedCount > 0 ? aoAppr?.time : undefined),
        aoApprovedLastTime,
        aoRejectedLastTime:
          aoRejectedTimes[aoRejectedTimes.length - 1] ??
          (aoRejectedCount > 0 && aoAppr?.st === 'Rejected' ? aoAppr.time : undefined),
        publishedCount,
        readyToPublishCount,
        publishPendingCount,
        dateRange,
        fromIso: sortedDates[0] ?? '',
        toIso: sortedDates[sortedDates.length - 1] ?? sortedDates[0] ?? '',
        trainerApprovedIsoDate: parseApprovalTimestampToIso(trainerApprovedLastTime)?.isoDate ?? '',
        aoApprovedIsoDate: parseApprovalTimestampToIso(aoApprovedLastTime)?.isoDate ?? '',
        subjectsLabel,
        timeRange,
        rejectionNotes,
        classes,
      };
    })
    .filter((summary) => summary.totalClasses > 0 || summary.approvalIndex >= 0);

  const totalTrainers = trainerSummaries.length;
  const trainersFullyApproved = trainerSummaries.filter((t) => t.trainerStatus === 'Approved').length;
  const trainersPartial = trainerSummaries.filter((t) => t.trainerStatus === 'Partial').length;
  const trainersPending = trainerSummaries.filter((t) => t.trainerStatus === 'Pending').length;
  const trainersRejected = trainerSummaries.filter((t) => t.trainerStatus === 'Rejected').length;

  const totalClasses = trainerSummaries.reduce((sum, t) => sum + t.totalClasses, 0);
  const classesTrainerApproved = trainerSummaries.reduce((sum, t) => sum + t.trainerApprovedCount, 0);
  const classesTrainerPending = trainerSummaries.reduce((sum, t) => sum + t.trainerPendingCount, 0);
  const classesTrainerRejected = trainerSummaries.reduce((sum, t) => sum + t.trainerRejectedCount, 0);
  const classesTrainerUnapproved = totalClasses - classesTrainerApproved;
  const classesAoApproved = trainerSummaries.reduce((sum, t) => sum + t.aoApprovedCount, 0);
  const classesAoPendingReview = trainerSummaries.reduce((sum, t) => sum + t.aoPendingCount, 0);
  const classesAoRejected = trainerSummaries.reduce((sum, t) => sum + t.aoRejectedCount, 0);
  const publishedClassesCount = trainerSummaries.reduce((sum, t) => sum + t.publishedCount, 0);
  const publishPendingCount = totalClasses - publishedClassesCount;
  const readyToPublishCount = trainerSummaries.reduce((sum, t) => sum + t.readyToPublishCount, 0);

  return {
    totalTrainers,
    trainersFullyApproved,
    trainersPartial,
    trainersPending,
    trainersRejected,
    totalClasses,
    classesTrainerApproved,
    classesTrainerPending,
    classesTrainerRejected,
    classesTrainerUnapproved,
    classesAoApproved,
    classesAoPendingReview,
    classesAoRejected,
    publishedClassesCount,
    publishPendingCount,
    readyToPublishCount,
    canPublishAny: readyToPublishCount > 0,
    anyTrainerApprovedClasses: classesTrainerApproved > 0,
    allClassesTrainerApproved: totalClasses > 0 && classesTrainerApproved === totalClasses,
    allClassesAoApproved: totalClasses > 0 && classesAoApproved === totalClasses,
    trainerSummaries,
  };
}

export function computeSchoolApprovalCards(
  sched: ScheduleState,
  schools: School[],
  trainers: Trainer[]
): SchoolApprovalCardSummary[] {
  const overview = computeApprovalOverview(sched, schools, trainers);
  const schoolById = new Map(schools.map((s) => [s.id, s]));
  const grouped = new Map<string, ClassApprovalRow[]>();

  for (const trainerSummary of overview.trainerSummaries) {
    for (const row of trainerSummary.classes) {
      const key = `${row.entry.school}-${row.entry.trainer}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.push(row);
      } else {
        grouped.set(key, [row]);
      }
    }
  }

  const cards: SchoolApprovalCardSummary[] = [];

  for (const [key, groupRows] of grouped.entries()) {
    const sortedRows = [...groupRows].sort(
      (a, b) => a.entry.date.localeCompare(b.entry.date) || (a.entry.part ?? 1) - (b.entry.part ?? 1)
    );
    const first = sortedRows[0];
    const school = schoolById.get(first.entry.school);
    const totalClasses = sortedRows.length;

    const sortedIsoDates = sortedRows.map((r) => r.entry.date).filter(Boolean).sort();
    const fromIso = sortedIsoDates[0] ?? '';
    const toIso = sortedIsoDates[sortedIsoDates.length - 1] ?? fromIso;
    const fromDate = fromIso ? formatDisplayDate(fromIso) : '—';
    const toDate = toIso ? formatDisplayDate(toIso) : '—';
    const trainingDateRange = fromIso && toIso ? `${fromDate} to ${toDate}` : '—';

    const sessionDetails = sortedRows.flatMap((r) => getSchoolEntrySessionDetails(r.entry, school));
    const sessionsLabel =
      sessionDetails.length > 0 ? [...new Set(sessionDetails.map((s) => s.label))].join(', ') : '—';
    const uniqueClassNames = [
      ...new Set(
        sessionDetails
          .flatMap((s) => s.classesLabel.split(','))
          .map((c) => c.trim())
          .filter(Boolean)
      ),
    ];
    const classesLabel =
      uniqueClassNames.length > 0
        ? uniqueClassNames.join(', ')
        : school?.cls.length
          ? school.cls.join(', ')
          : 'All classes';

    const subjectLabel = [...new Set(sortedRows.map((r) => r.entry.subject).filter(Boolean))].join(', ') || '—';
    const timeRange = getSchoolTimeWindow(school);

    const trainerApprovedCount = sortedRows.filter((r) => r.trDecision.st === 'Approved').length;
    const trainerRejectedCount = sortedRows.filter((r) => r.trDecision.st === 'Rejected').length;
    const trainerApprovedLastTime = sortedRows
      .filter((r) => r.trDecision.st === 'Approved' && r.trDecision.time)
      .map((r) => r.trDecision.time as string)
      .pop();

    const aoApprovedCount = sortedRows.filter((r) => r.aoReady && r.aoDecision.st === 'Approved').length;
    const aoPendingCount = sortedRows.filter((r) => r.aoReady && r.aoDecision.st === 'Pending').length;
    const aoRejectedCount = sortedRows.filter((r) => r.aoDecision.st === 'Rejected').length;
    const aoWaitingForTrainerCount = sortedRows.filter((r) => !r.aoReady).length;

    let aoStatus: AoApprovalStageStatus = 'Waiting';
    if (aoRejectedCount > 0) {
      aoStatus = 'Rejected';
    } else if (trainerApprovedCount === 0) {
      aoStatus = 'Waiting';
    } else if (totalClasses > 0 && aoApprovedCount === totalClasses) {
      aoStatus = 'Approved';
    } else if (aoApprovedCount > 0) {
      aoStatus = 'Partial';
    } else {
      aoStatus = 'Pending';
    }

    const aoApprovedLastTime = sortedRows
      .filter((r) => r.aoReady && r.aoDecision.st === 'Approved' && r.aoDecision.time)
      .map((r) => r.aoDecision.time as string)
      .pop();
    const aoRejectedLastTime = sortedRows
      .filter((r) => r.aoDecision.st === 'Rejected' && r.aoDecision.time)
      .map((r) => r.aoDecision.time as string)
      .pop();

    const approvedStatusLabel =
      aoStatus === 'Approved'
        ? `Approved (${aoApprovedCount}/${totalClasses})`
        : aoStatus === 'Partial'
          ? `Partial (${aoApprovedCount}/${totalClasses})`
          : aoStatus === 'Waiting'
            ? 'Waiting for trainer'
            : aoStatus === 'Rejected'
              ? aoApprovedCount > 0
                ? `Approved (${aoApprovedCount}/${totalClasses})`
                : `Not approved (0/${totalClasses})`
              : `Pending (${aoPendingCount})`;

    const rejectedStatusLabel =
      aoRejectedCount > 0
        ? `Rejected (${aoRejectedCount})`
        : trainerRejectedCount > 0
          ? `Trainer rejected (${trainerRejectedCount})`
          : 'No rejections (0)';

    const publishedCount = sortedRows.filter((r) => r.published).length;
    const readyToPublishEntryIds = sortedRows
      .filter((r) => !r.published && r.aoReady && r.aoDecision.st === 'Approved')
      .map((r) => r.entry.id);
    const readyToPublishCount = readyToPublishEntryIds.length;
    const publishPendingCount = totalClasses - publishedCount;

    const rejectionNotes: RejectionNote[] = [];
    for (const row of sortedRows) {
      if (row.trDecision.st === 'Rejected') {
        rejectionNotes.push({
          entryId: row.entry.id,
          stage: 'Trainer',
          schoolName: row.schoolName,
          date: row.entry.date,
          subject: row.entry.subject,
          reason: row.trDecision.rem || 'No reason provided',
          time: row.trDecision.time,
        });
      }
      if (row.aoDecision.st === 'Rejected') {
        rejectionNotes.push({
          entryId: row.entry.id,
          stage: 'AO',
          schoolName: row.schoolName,
          date: row.entry.date,
          subject: row.entry.subject,
          reason: row.aoDecision.rem || 'No reason provided',
          time: row.aoDecision.time,
        });
      }
    }

    cards.push({
      key,
      schoolId: first.entry.school,
      schoolName: first.schoolName,
      route: first.entry.route,
      trainerId: first.entry.trainer,
      trainerName: first.trainerName,
      subjectLabel,
      fromDate,
      toDate,
      fromIso,
      toIso,
      trainingDateRange,
      timeRange,
      sessionsLabel,
      classesLabel,
      sessionDetails,
      totalClasses,
      trainerApprovedCount,
      trainerRejectedCount,
      trainerApprovedLastTime,
      trainerApprovedIsoDate: parseApprovalTimestampToIso(trainerApprovedLastTime)?.isoDate ?? '',
      aoApprovedCount,
      aoPendingCount,
      aoRejectedCount,
      aoWaitingForTrainerCount,
      aoStatus,
      aoApprovedLastTime,
      aoApprovedIsoDate: parseApprovalTimestampToIso(aoApprovedLastTime)?.isoDate ?? '',
      aoRejectedLastTime,
      approvedStatusLabel,
      rejectedStatusLabel,
      publishedCount,
      readyToPublishCount,
      publishPendingCount,
      readyToPublishEntryIds,
      rejectionNotes,
    });
  }

  return cards.sort((a, b) => {
    const aFirst = a.sessionDetails[0]?.date ?? '';
    const bFirst = b.sessionDetails[0]?.date ?? '';
    return aFirst.localeCompare(bFirst) || a.schoolName.localeCompare(b.schoolName);
  });
}

export function computeApprovalNotifications(
  sched: ScheduleState,
  schools: School[],
  trainers: Trainer[]
): ApprovalNotificationItem[] {
  const overview = computeApprovalOverview(sched, schools, trainers);
  const schoolCards = computeSchoolApprovalCards(sched, schools, trainers);
  const notifications: ApprovalNotificationItem[] = [];

  for (const card of schoolCards) {
    if (card.aoApprovedCount <= 0) continue;
    const approvedAt = card.aoApprovedLastTime || sched.fw?.ao || 'Approved';
    const parsed = parseApprovalTimestampToIso(card.aoApprovedLastTime || sched.fw?.ao);
    notifications.push({
      id: `school-${card.key}`,
      actorType: 'School',
      actorName: card.schoolName,
      trainerId: card.trainerId,
      trainerName: card.trainerName,
      schoolId: card.schoolId,
      schoolCardKey: card.key,
      approvedCount: card.aoApprovedCount,
      totalClasses: card.totalClasses,
      approvedAt,
      approvedIsoDate: parsed?.isoDate ?? '',
      sortMs: parsed?.sortMs ?? 0,
      trainingFromIso: card.fromIso,
      trainingToIso: card.toIso,
      trainingDateRange: `${card.fromDate} – ${card.toDate}`,
      subjectLabel: card.subjectLabel,
      publishedCount: card.publishedCount,
      readyToPublishCount: card.readyToPublishCount,
      readyToPublishEntryIds: card.readyToPublishEntryIds,
    });
  }

  for (const summary of overview.trainerSummaries) {
    if (summary.trainerApprovedCount <= 0) continue;
    const approvedAt = summary.trainerApprovedLastTime || sched.fw?.tr || 'Approved';
    const parsed = parseApprovalTimestampToIso(summary.trainerApprovedLastTime || sched.fw?.tr);
    const readyToPublishEntryIds = summary.classes
      .filter((c) => !c.published && c.aoReady && c.aoDecision.st === 'Approved')
      .map((c) => c.entry.id);
    notifications.push({
      id: `trainer-${summary.trainerId}`,
      actorType: 'Trainer',
      actorName: summary.trainerName,
      trainerId: summary.trainerId,
      trainerName: summary.trainerName,
      approvedCount: summary.trainerApprovedCount,
      totalClasses: summary.totalClasses,
      approvedAt,
      approvedIsoDate: parsed?.isoDate ?? '',
      sortMs: parsed?.sortMs ?? 0,
      trainingFromIso: summary.fromIso,
      trainingToIso: summary.toIso,
      trainingDateRange: summary.dateRange,
      subjectLabel: summary.subjectsLabel,
      publishedCount: summary.publishedCount,
      readyToPublishCount: summary.readyToPublishCount,
      readyToPublishEntryIds,
    });
  }

  return notifications.sort((a, b) => {
    if (b.sortMs !== a.sortMs) return b.sortMs - a.sortMs;
    if (a.actorType !== b.actorType) return a.actorType === 'School' ? -1 : 1;
    return a.actorName.localeCompare(b.actorName);
  });
}

export function filterApprovalNotifications(
  items: ApprovalNotificationItem[],
  options: {
    dateFilter: string;
    dateFilterMode: DateFilterMode;
    actorFilter: 'all' | ApprovalNotificationActor;
    publishFilter?: NotificationPublishFilter;
  }
): ApprovalNotificationItem[] {
  const { dateFilter, dateFilterMode, actorFilter, publishFilter = 'all' } = options;
  return items.filter((item) => {
    if (actorFilter !== 'all' && item.actorType !== actorFilter) return false;
    if (publishFilter === 'ready' && item.readyToPublishCount <= 0) return false;
    if (publishFilter === 'published' && !(item.totalClasses > 0 && item.publishedCount === item.totalClasses)) {
      return false;
    }
    return matchesDateFilter({
      dateFilter,
      dateFilterMode,
      fromIso: item.trainingFromIso,
      toIso: item.trainingToIso,
      approvedIsoDates: item.approvedIsoDate ? [item.approvedIsoDate] : [],
    });
  });
}

export function groupNotificationsByDate(
  items: ApprovalNotificationItem[]
): ApprovalNotificationDateGroup[] {
  if (!items.length) return [];

  const buckets = new Map<string, ApprovalNotificationItem[]>();
  for (const item of items) {
    const key = item.approvedIsoDate || 'undated';
    const existing = buckets.get(key);
    if (existing) {
      existing.push(item);
    } else {
      buckets.set(key, [item]);
    }
  }

  const groups: ApprovalNotificationDateGroup[] = Array.from(buckets.entries()).map(
    ([dateIso, groupItems]) => {
      const sortedItems = [...groupItems].sort((a, b) => {
        if (b.sortMs !== a.sortMs) return b.sortMs - a.sortMs;
        return a.actorName.localeCompare(b.actorName);
      });
      const readyItemsCount = sortedItems.filter((item) => item.readyToPublishCount > 0).length;
      const readyClassesCount = sortedItems.reduce((sum, item) => sum + item.readyToPublishCount, 0);
      return {
        dateIso,
        dateLabel: dateIso === 'undated' ? 'Date not recorded' : formatDisplayDate(dateIso),
        items: sortedItems,
        readyItemsCount,
        readyClassesCount,
      };
    }
  );

  return groups.sort((a, b) => {
    if (a.dateIso === 'undated' && b.dateIso !== 'undated') return 1;
    if (b.dateIso === 'undated' && a.dateIso !== 'undated') return -1;
    return b.dateIso.localeCompare(a.dateIso);
  });
}

export function syncApprovalItemsFromEntries(
  entries: ScheduleEntry[],
  prevAppr: ApprovalItem[],
  trainers: Trainer[],
  schools: School[] = []
): ApprovalItem[] {
  if (!entries.length) return [];

  const prevMap = new Map(prevAppr.map((a) => [a.k, a]));
  const trainerIds = [...new Set(entries.map((e) => e.trainer))];

  const trainerItems: ApprovalItem[] = trainerIds.map((id) => {
    const k = `t${id}`;
    const prev = prevMap.get(k);
    const tEntries = entries.filter((e) => e.trainer === id);
    const hasExplicitTr = tEntries.some((e) => Boolean(e.trAppr));
    const decisions = tEntries.map((e) => getEntryTrainerDecision(e, prev, hasExplicitTr));
    const allApproved = tEntries.length > 0 && decisions.every((d) => d.st === 'Approved');
    const rejected = decisions.filter((d) => d.st === 'Rejected');
    const latestTime = decisions.map((d) => d.time).filter(Boolean).pop() ?? prev?.time;
    const label = prev?.label || `Trainer approval: ${getTrainerName(trainers, id)}`;

    if (allApproved) {
      const notes = decisions.map((d) => d.rem).filter(Boolean).join('; ');
      return {
        k,
        label,
        st: 'Approved',
        rem: notes || undefined,
        time: latestTime,
      };
    }
    if (rejected.length > 0) {
      const rejectReasons = tEntries
        .map((e, idx) => {
          const d = decisions[idx];
          if (d.st !== 'Rejected') return null;
          const schoolLabel = getSchoolName(schools, e.school);
          return schoolLabel ? `${schoolLabel}: ${d.rem || 'Rejected'}` : d.rem || 'Rejected';
        })
        .filter((r): r is string => Boolean(r));
      return {
        k,
        label,
        st: 'Rejected',
        rem: rejectReasons.join(' | ') || prev?.rem,
        time: latestTime,
      };
    }
    return {
      k,
      label,
      st: 'Pending',
      time: latestTime,
    };
  });

  const prevAo = prevMap.get('ao');
  const explicitTrTrainers = new Set(entries.filter((e) => Boolean(e.trAppr)).map((e) => e.trainer));
  const hasAnyExplicitAo = entries.some((e) => Boolean(e.aoAppr));
  const allEntryDecisions = entries.map((e) => {
    const trPrev = prevMap.get(`t${e.trainer}`);
    const hasExplicitTr = explicitTrTrainers.has(e.trainer);
    return {
      entry: e,
      tr: getEntryTrainerDecision(e, trPrev, hasExplicitTr),
      ao: getEntryAoDecision(e, prevAo, trPrev, hasExplicitTr, hasAnyExplicitAo),
    };
  });
  const allAoApproved =
    allEntryDecisions.length > 0 &&
    allEntryDecisions.every((d) => d.tr.st === 'Approved' && d.ao.st === 'Approved');
  const aoRejected = allEntryDecisions.filter((d) => d.ao.st === 'Rejected');
  const aoLatestTime = allEntryDecisions.map((d) => d.ao.time).filter(Boolean).pop() ?? prevAo?.time;

  const aoLabel = prevAo?.label && prevAo.label !== 'AO approval' ? prevAo.label : 'School approval';
  let aoItem: ApprovalItem;
  if (allAoApproved) {
    aoItem = {
      k: 'ao',
      label: aoLabel,
      st: 'Approved',
      rem: allEntryDecisions.map((d) => d.ao.rem).filter(Boolean).join('; ') || undefined,
      time: aoLatestTime,
    };
  } else if (aoRejected.length > 0) {
    const aoReasons = aoRejected.map((d) => {
      const schoolLabel = getSchoolName(schools, d.entry.school);
      return schoolLabel ? `${schoolLabel}: ${d.ao.rem || 'Rejected'}` : d.ao.rem || 'Rejected';
    });
    aoItem = {
      k: 'ao',
      label: aoLabel,
      st: 'Rejected',
      rem: aoReasons.join(' | ') || prevAo?.rem,
      time: aoLatestTime,
    };
  } else {
    aoItem = {
      k: 'ao',
      label: aoLabel,
      st: 'Pending',
      time: aoLatestTime,
    };
  }

  const prevFin = prevMap.get('fin');
  const finItem: ApprovalItem =
    allAoApproved && prevFin
      ? prevFin
      : {
          k: 'fin',
          label: prevFin?.label || 'Final approval',
          st: 'Pending',
        };

  return [...trainerItems, aoItem, finItem];
}

export function applyEntryApprovals(params: {
  sched: ScheduleState;
  trainers: Trainer[];
  schools: School[];
  entryIds: number[];
  stage: 'tr' | 'ao';
  decision: 'Approved' | 'Rejected';
  remarks: string;
  timestamp: string;
}): { nextSched: ScheduleState; error?: string } {
  const { sched, trainers, schools, entryIds, stage, decision, remarks, timestamp } = params;
  const trimmed = remarks.trim();

  if (decision === 'Rejected' && !trimmed) {
    return { nextSched: sched, error: 'Add a rejection reason to reject.' };
  }

  const targetSet = new Set(entryIds);
  const apprMap = new Map(sched.appr.map((a) => [a.k, a]));
  const prevAo = apprMap.get('ao');
  const explicitTrTrainers = new Set(sched.entries.filter((e) => Boolean(e.trAppr)).map((e) => e.trainer));
  const hasAnyExplicitAo = sched.entries.some((e) => Boolean(e.aoAppr));

  let updatedCount = 0;
  let blockedRejectedToApproved = false;
  let blockedApprovedToRejected = false;

  const nextEntries = sched.entries.map((entry) => {
    const prevTr = apprMap.get(`t${entry.trainer}`);
    const hasExplicitTr = explicitTrTrainers.has(entry.trainer);
    const currentTr = getEntryTrainerDecision(entry, prevTr, hasExplicitTr);
    const currentAo = getEntryAoDecision(entry, prevAo, prevTr, hasExplicitTr, hasAnyExplicitAo);

    if (!targetSet.has(entry.id)) {
      if (entry.trAppr || currentTr.st === 'Pending') return entry;
      return { ...entry, trAppr: currentTr };
    }

    if (stage === 'tr') {
      if (currentTr.st !== 'Pending') {
        if (currentTr.st === 'Rejected' && decision === 'Approved') blockedRejectedToApproved = true;
        if (currentTr.st === 'Approved' && decision === 'Rejected') blockedApprovedToRejected = true;
        return entry;
      }
      updatedCount++;
      const nextTr: EntryApprovalDecision = {
        st: decision,
        rem: trimmed || undefined,
        time: timestamp,
      };
      return {
        ...entry,
        trAppr: nextTr,
        aoAppr: decision === 'Rejected' ? { st: 'Pending' as const } : currentAo,
      };
    }

    if (currentTr.st !== 'Approved') {
      return entry;
    }
    if (currentAo.st !== 'Pending') {
      if (currentAo.st === 'Rejected' && decision === 'Approved') blockedRejectedToApproved = true;
      if (currentAo.st === 'Approved' && decision === 'Rejected') blockedApprovedToRejected = true;
      return entry;
    }

    updatedCount++;
    return {
      ...entry,
      trAppr: currentTr,
      aoAppr: {
        st: decision,
        rem: trimmed || undefined,
        time: timestamp,
      },
    };
  });

  if (updatedCount === 0) {
    if (blockedRejectedToApproved) {
      return { nextSched: sched, error: 'Rejected items cannot be approved.' };
    }
    if (blockedApprovedToRejected) {
      return { nextSched: sched, error: 'Approved items cannot be rejected.' };
    }
    return {
      nextSched: sched,
      error:
        stage === 'ao'
          ? 'No trainer-approved pending classes available for School review.'
          : 'No pending classes found to update.',
    };
  }

  const nextAppr = syncApprovalItemsFromEntries(nextEntries, sched.appr, trainers, schools);

  return {
    nextSched: {
      ...sched,
      entries: nextEntries,
      appr: nextAppr,
    },
  };
}

export function clearEntryApprovalDecisions(entries: ScheduleEntry[]): ScheduleEntry[] {
  return entries.map((entry) => {
    if (!entry.trAppr && !entry.aoAppr && !entry.pub) return entry;
    const copy = { ...entry };
    delete copy.trAppr;
    delete copy.aoAppr;
    delete copy.pub;
    return copy;
  });
}

export function canPublishSchedule(
  sched: ScheduleState,
  schools: School[],
  trainers: Trainer[]
): boolean {
  if (!sched.entries.length || isSchedulePublished(sched)) return false;
  const overview = computeApprovalOverview(sched, schools, trainers);
  return overview.readyToPublishCount > 0;
}

export function publishSchedule(params: {
  sched: ScheduleState;
  schools: School[];
  trainers: Trainer[];
  timestamp: string;
  entryIds?: number[];
}): { nextSched: ScheduleState; newHistoryEntries: HistoryEntry[]; publishedNowCount: number; error?: string } {
  const { sched, schools, trainers, timestamp, entryIds } = params;
  if (!sched.entries.length) {
    return { nextSched: sched, newHistoryEntries: [], publishedNowCount: 0, error: 'Create a training schedule first.' };
  }
  if (isSchedulePublished(sched)) {
    return { nextSched: sched, newHistoryEntries: [], publishedNowCount: 0, error: 'All classes are already published.' };
  }

  const overview = computeApprovalOverview(sched, schools, trainers);
  const targetSet = entryIds ? new Set(entryIds) : null;
  const eligibleRows = overview.trainerSummaries
    .flatMap((t) => t.classes)
    .filter(
      (row) =>
        !row.published &&
        row.trDecision.st === 'Approved' &&
        row.aoDecision.st === 'Approved' &&
        (!targetSet || targetSet.has(row.entry.id))
    );

  if (eligibleRows.length === 0) {
    return {
      nextSched: sched,
      newHistoryEntries: [],
      publishedNowCount: 0,
      error: 'No School-approved pending classes available to publish.',
    };
  }

  const eligibleMap = new Map(eligibleRows.map((row) => [row.entry.id, row]));
  const nextEntries = sched.entries.map((entry) => {
    const match = eligibleMap.get(entry.id);
    if (!match) return entry;
    return {
      ...entry,
      trAppr: entry.trAppr ?? match.trDecision,
      aoAppr: entry.aoAppr ?? match.aoDecision,
      pub: timestamp,
    };
  });

  const allEntriesNowPublished = nextEntries.every((e) => Boolean(e.pub));
  const nextAppr = syncApprovalItemsFromEntries(nextEntries, sched.appr, trainers, schools).map((item) =>
    item.k === 'fin' && allEntriesNowPublished ? { ...item, st: 'Approved' as const, time: timestamp } : item
  );

  const newHistoryEntries: HistoryEntry[] = eligibleRows
    .filter((row) => row.entry.status !== 'cancel')
    .map((row) => ({
      school: row.entry.school,
      trainer: row.entry.trainer,
      date: row.entry.date,
      subject: row.entry.subject,
    }));

  return {
    nextSched: {
      ...sched,
      entries: nextEntries,
      appr: nextAppr,
      pub: allEntriesNowPublished ? timestamp : null,
    },
    newHistoryEntries,
    publishedNowCount: eligibleRows.length,
  };
}
