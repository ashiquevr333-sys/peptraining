import type { ScheduleEntry, ScheduleState, School, Trainer } from '../types/scheduler';
import {
  computeApprovalOverview,
  getSchoolEntrySessionDetails,
  getSchoolTimeWindow,
  type AoApprovalStageStatus,
  type ClassApprovalRow,
  type SchoolSessionDetail,
  type TrainerApprovalStageStatus,
} from './approvals';
import { formatDisplayDate } from './dates';
import { isEntryPublished } from './scheduler';

export type { SchoolSessionDetail };
export { getSchoolEntrySessionDetails };

export interface SchoolTrainingDateItem {
  id: number;
  date: string;
  isPast: boolean;
  publishTime?: string;
}

export interface SchoolRejectionNote {
  entryId: number;
  stage: 'Trainer' | 'School';
  schoolName: string;
  date: string;
  subject: string;
  reason: string;
  time?: string;
}

export interface SchoolTrainerBatchSummary {
  trainerId: number;
  trainerName: string;
  totalClasses: number;
  trainerApprovedCount: number;
  trainerPendingCount: number;
  trainerRejectedCount: number;
  trainerUnapprovedCount: number;
  trainerStatus: TrainerApprovalStageStatus;
  trainerApprovedLastTime?: string;
  trainerRejectedLastTime?: string;
  schoolApprovedCount: number;
  schoolPendingCount: number;
  schoolRejectedCount: number;
  schoolWaitingForTrainerCount: number;
  schoolStatus: AoApprovalStageStatus;
  schoolApprovedLastTime?: string;
  schoolRejectedLastTime?: string;
  publishedCount: number;
  readyToPublishCount: number;
  publishPendingCount: number;
  dateRange: string;
  subjectsLabel: string;
  timeRange: string;
  sessionDetails: SchoolSessionDetail[];
  rejectionNotes: SchoolRejectionNote[];
  classes: ClassApprovalRow[];
}

export interface SchoolApprovalOverview {
  schoolId: number;
  schoolName: string;
  totalClasses: number;
  trainerApprovedCount: number;
  trainerUnapprovedCount: number;
  pendingSchoolReviewCount: number;
  schoolApprovedCount: number;
  schoolRejectedCount: number;
  publishedCount: number;
  publishPendingCount: number;
  anyTrainerApprovedClasses: boolean;
  trainerBatches: SchoolTrainerBatchSummary[];
}

export function computeSchoolApprovalOverview(params: {
  schoolId: number;
  sched: ScheduleState;
  schools: School[];
  trainers: Trainer[];
}): SchoolApprovalOverview {
  const { schoolId, sched, schools, trainers } = params;
  const school = schools.find((s) => s.id === schoolId);
  const schoolName = school?.name ?? 'School';
  const overview = computeApprovalOverview(sched, schools, trainers);

  const trainerBatches: SchoolTrainerBatchSummary[] = [];

  for (const tSummary of overview.trainerSummaries) {
    const classes = tSummary.classes.filter((c) => c.entry.school === schoolId);
    if (classes.length === 0) continue;

    const trainerApprovedCount = classes.filter((c) => c.trDecision.st === 'Approved').length;
    const trainerRejectedCount = classes.filter((c) => c.trDecision.st === 'Rejected').length;
    const trainerPendingCount = classes.filter((c) => c.trDecision.st === 'Pending').length;
    const trainerUnapprovedCount = classes.length - trainerApprovedCount;

    let trainerStatus: TrainerApprovalStageStatus = 'Pending';
    if (trainerApprovedCount === classes.length) trainerStatus = 'Approved';
    else if (trainerRejectedCount > 0) trainerStatus = 'Rejected';
    else if (trainerApprovedCount > 0) trainerStatus = 'Partial';

    const schoolApprovedCount = classes.filter((c) => c.aoReady && c.aoDecision.st === 'Approved').length;
    const schoolRejectedCount = classes.filter((c) => c.aoReady && c.aoDecision.st === 'Rejected').length;
    const schoolPendingCount = classes.filter((c) => c.aoReady && c.aoDecision.st === 'Pending').length;
    const schoolWaitingForTrainerCount = classes.filter((c) => !c.aoReady).length;

    let schoolStatus: AoApprovalStageStatus = 'Waiting';
    if (trainerApprovedCount === 0) {
      schoolStatus = 'Waiting';
    } else if (schoolApprovedCount === classes.length) {
      schoolStatus = 'Approved';
    } else if (schoolRejectedCount > 0 && schoolPendingCount === 0) {
      schoolStatus = 'Rejected';
    } else if (schoolApprovedCount > 0 && schoolPendingCount > 0) {
      schoolStatus = 'Partial';
    } else if (schoolPendingCount > 0) {
      schoolStatus = 'Pending';
    } else if (schoolRejectedCount > 0) {
      schoolStatus = 'Rejected';
    }

    const publishedCount = classes.filter((c) => c.published).length;
    const readyToPublishCount = classes.filter(
      (c) => !c.published && c.aoReady && c.aoDecision.st === 'Approved'
    ).length;
    const publishPendingCount = classes.length - publishedCount;

    const sortedDates = [...new Set(classes.map((c) => c.entry.date))].sort();
    const dateRange =
      sortedDates.length === 1
        ? formatDisplayDate(sortedDates[0])
        : `${formatDisplayDate(sortedDates[0])} – ${formatDisplayDate(sortedDates[sortedDates.length - 1])}`;
    const subjectsLabel = [...new Set(classes.map((c) => c.entry.subject))].join(', ') || '—';
    const timeRange = getSchoolTimeWindow(school);

    const trainerApprovedLastTime = classes
      .filter((c) => c.trDecision.st === 'Approved' && c.trDecision.time)
      .map((c) => c.trDecision.time)
      .pop();
    const trainerRejectedLastTime = classes
      .filter((c) => c.trDecision.st === 'Rejected' && c.trDecision.time)
      .map((c) => c.trDecision.time)
      .pop();
    const schoolApprovedLastTime = classes
      .filter((c) => c.aoReady && c.aoDecision.st === 'Approved' && c.aoDecision.time)
      .map((c) => c.aoDecision.time)
      .pop();
    const schoolRejectedLastTime = classes
      .filter((c) => c.aoReady && c.aoDecision.st === 'Rejected' && c.aoDecision.time)
      .map((c) => c.aoDecision.time)
      .pop();

    const rejectionNotes: SchoolRejectionNote[] = [];
    for (const c of classes) {
      if (c.trDecision.st === 'Rejected') {
        rejectionNotes.push({
          entryId: c.entry.id,
          stage: 'Trainer',
          schoolName: c.schoolName,
          date: c.entry.date,
          subject: c.entry.subject,
          reason: c.trDecision.rem || 'No reason provided',
          time: c.trDecision.time,
        });
      }
      if (c.aoReady && c.aoDecision.st === 'Rejected') {
        rejectionNotes.push({
          entryId: c.entry.id,
          stage: 'School',
          schoolName: c.schoolName,
          date: c.entry.date,
          subject: c.entry.subject,
          reason: c.aoDecision.rem || 'No reason provided',
          time: c.aoDecision.time,
        });
      }
    }

    const sessionDetails = [...classes]
      .sort((a, b) => a.entry.date.localeCompare(b.entry.date) || (a.entry.part ?? 1) - (b.entry.part ?? 1))
      .flatMap((c) => getSchoolEntrySessionDetails(c.entry, school));

    trainerBatches.push({
      trainerId: tSummary.trainerId,
      trainerName: tSummary.trainerName,
      totalClasses: classes.length,
      trainerApprovedCount,
      trainerPendingCount,
      trainerRejectedCount,
      trainerUnapprovedCount,
      trainerStatus,
      trainerApprovedLastTime,
      trainerRejectedLastTime,
      schoolApprovedCount,
      schoolPendingCount,
      schoolRejectedCount,
      schoolWaitingForTrainerCount,
      schoolStatus,
      schoolApprovedLastTime,
      schoolRejectedLastTime,
      publishedCount,
      readyToPublishCount,
      publishPendingCount,
      dateRange,
      subjectsLabel,
      timeRange,
      sessionDetails,
      rejectionNotes,
      classes,
    });
  }

  const totalClasses = trainerBatches.reduce((sum, b) => sum + b.totalClasses, 0);
  const trainerApprovedCount = trainerBatches.reduce((sum, b) => sum + b.trainerApprovedCount, 0);
  const pendingSchoolReviewCount = trainerBatches.reduce((sum, b) => sum + b.schoolPendingCount, 0);
  const schoolApprovedCount = trainerBatches.reduce((sum, b) => sum + b.schoolApprovedCount, 0);
  const schoolRejectedCount = trainerBatches.reduce((sum, b) => sum + b.schoolRejectedCount, 0);
  const publishedCount = trainerBatches.reduce((sum, b) => sum + b.publishedCount, 0);

  return {
    schoolId,
    schoolName,
    totalClasses,
    trainerApprovedCount,
    trainerUnapprovedCount: totalClasses - trainerApprovedCount,
    pendingSchoolReviewCount,
    schoolApprovedCount,
    schoolRejectedCount,
    publishedCount,
    publishPendingCount: totalClasses - publishedCount,
    anyTrainerApprovedClasses: trainerApprovedCount > 0,
    trainerBatches,
  };
}

export function getPublishedTrainingDatesForSchool(params: {
  schoolId: number;
  sched: ScheduleState;
  archived: ScheduleEntry[];
  today: string;
}): SchoolTrainingDateItem[] {
  const { schoolId, sched, archived, today } = params;
  const activeIds = new Set(sched.entries.map((e) => e.id));
  const combined = [...archived.filter((e) => !activeIds.has(e.id)), ...sched.entries];

  return combined
    .filter((entry) => {
      if (entry.school !== schoolId) return false;
      if (entry.status === 'cancel') return false;
      const inCurrentSched = activeIds.has(entry.id);
      if (inCurrentSched && !isEntryPublished(entry, sched)) return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => {
      const inCurrentSched = activeIds.has(entry.id);
      const publishTime =
        typeof entry.pub === 'string'
          ? entry.pub
          : inCurrentSched && typeof sched.pub === 'string'
            ? sched.pub
            : undefined;
      return {
        id: entry.id,
        date: entry.date,
        isPast: entry.date < today,
        publishTime,
      };
    });
}
