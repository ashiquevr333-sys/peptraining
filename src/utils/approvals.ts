import type {
  ApprovalItem,
  EntryApprovalDecision,
  HistoryEntry,
  ScheduleEntry,
  ScheduleState,
  School,
  Trainer,
} from '../types/scheduler';
import { getSchoolName, getTrainerName, isSchedulePublished } from './scheduler';

export type TrainerApprovalStageStatus = 'Approved' | 'Partial' | 'Rejected' | 'Pending';
export type AoApprovalStageStatus = 'Waiting' | 'Pending' | 'Partial' | 'Approved' | 'Rejected';

export interface ClassApprovalRow {
  entry: ScheduleEntry;
  schoolName: string;
  trainerName: string;
  trDecision: EntryApprovalDecision;
  aoDecision: EntryApprovalDecision;
  aoReady: boolean;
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
  aoApprovedCount: number;
  aoPendingCount: number;
  aoRejectedCount: number;
  aoWaitingForTrainerCount: number;
  aoStatus: AoApprovalStageStatus;
  aoLastTime?: string;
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
  anyTrainerApprovedClasses: boolean;
  allClassesTrainerApproved: boolean;
  allClassesAoApproved: boolean;
  trainerSummaries: TrainerApprovalSummary[];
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

      const classes: ClassApprovalRow[] = trainerEntries.map((entry) => {
        const schoolName = getSchoolName(schools, entry.school) || `School #${entry.school}`;
        const trDecision = getEntryTrainerDecision(entry, trApprItem, hasExplicitTr);
        const aoDecision = getEntryAoDecision(entry, aoAppr, trApprItem, hasExplicitTr, hasExplicitAo);
        return {
          entry,
          schoolName,
          trainerName,
          trDecision,
          aoDecision,
          aoReady: trDecision.st === 'Approved',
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
      const aoTimes = classes.map((c) => c.aoDecision.time).filter((t): t is string => Boolean(t));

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
        aoApprovedCount,
        aoPendingCount,
        aoRejectedCount,
        aoWaitingForTrainerCount,
        aoStatus,
        aoLastTime:
          aoTimes[aoTimes.length - 1] ?? (aoApprovedCount + aoRejectedCount > 0 ? aoAppr?.time : undefined),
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
    anyTrainerApprovedClasses: classesTrainerApproved > 0,
    allClassesTrainerApproved: totalClasses > 0 && classesTrainerApproved === totalClasses,
    allClassesAoApproved: totalClasses > 0 && classesAoApproved === totalClasses,
    trainerSummaries,
  };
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

  let aoItem: ApprovalItem;
  if (allAoApproved) {
    aoItem = {
      k: 'ao',
      label: prevAo?.label || 'AO approval',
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
      label: prevAo?.label || 'AO approval',
      st: 'Rejected',
      rem: aoReasons.join(' | ') || prevAo?.rem,
      time: aoLatestTime,
    };
  } else {
    aoItem = {
      k: 'ao',
      label: prevAo?.label || 'AO approval',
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
          ? 'No trainer-approved pending classes available for AO review.'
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
    if (!entry.trAppr && !entry.aoAppr) return entry;
    const copy = { ...entry };
    delete copy.trAppr;
    delete copy.aoAppr;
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
  return overview.allClassesTrainerApproved && overview.allClassesAoApproved;
}

export function publishSchedule(params: {
  sched: ScheduleState;
  schools: School[];
  trainers: Trainer[];
  timestamp: string;
}): { nextSched: ScheduleState; newHistoryEntries: HistoryEntry[]; error?: string } {
  const { sched, schools, trainers, timestamp } = params;
  if (!sched.entries.length) {
    return { nextSched: sched, newHistoryEntries: [], error: 'Create a training schedule first.' };
  }
  if (isSchedulePublished(sched)) {
    return { nextSched: sched, newHistoryEntries: [], error: 'Schedule is already published.' };
  }
  const overview = computeApprovalOverview(sched, schools, trainers);
  if (!overview.allClassesTrainerApproved || !overview.allClassesAoApproved) {
    return {
      nextSched: sched,
      newHistoryEntries: [],
      error: 'Both Trainer and AO approvals are required before publishing.',
    };
  }

  const nextAppr = syncApprovalItemsFromEntries(sched.entries, sched.appr, trainers, schools).map((item) =>
    item.k === 'fin' ? { ...item, st: 'Approved' as const, time: timestamp } : item
  );

  const newHistoryEntries: HistoryEntry[] = sched.entries
    .filter((e) => e.status !== 'cancel')
    .map((e) => ({
      school: e.school,
      trainer: e.trainer,
      date: e.date,
      subject: e.subject,
    }));

  return {
    nextSched: {
      ...sched,
      appr: nextAppr,
      pub: timestamp,
    },
    newHistoryEntries,
  };
}
