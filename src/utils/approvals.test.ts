import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSchools, createInitialTrainers } from '../data/seed';
import type { ScheduleEntry, ScheduleState } from '../types/scheduler';
import {
  applyEntryApprovals,
  canPublishSchedule,
  computeApprovalNotifications,
  computeApprovalOverview,
  computeSchoolApprovalCards,
  filterApprovalNotifications,
  groupNotificationsByDate,
  matchesDateFilter,
  parseApprovalTimestampToIso,
  publishSchedule,
} from './approvals';
import { isSchedulePublished } from './scheduler';

function makeEntries(trainerId: number, count: number, startId = 1): ScheduleEntry[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: startId + idx,
    vid: `v${startId + idx}`,
    part: 1,
    parts: 1,
    school: (idx % 10) + 1,
    route: 'Kozhikode - City',
    subject: 'P1',
    sessions: 2,
    date: `2026-06-${String(idx + 1).padStart(2, '0')}`,
    trainer: trainerId,
  }));
}

test('computeApprovalOverview reports per-trainer 10-class approved, pending, and rejected counts with reasons', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  const t1Entries = makeEntries(1, 10, 1);
  const t2Entries = makeEntries(2, 4, 100);

  let sched: ScheduleState = {
    entries: [...t1Entries, ...t2Entries],
    appr: [
      { k: 't1', label: 'Trainer approval: Usman Saqafi', st: 'Pending' },
      { k: 't2', label: 'Trainer approval: Sadik', st: 'Pending' },
      { k: 'ao', label: 'AO approval', st: 'Pending' },
      { k: 'fin', label: 'Final approval', st: 'Pending' },
    ],
    fw: { tr: '4/12/2026, 1:49:30 pm' },
  };

  // Trainer 1 approves 7 classes, rejects 1 with reason, leaves 2 pending
  let res = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: t1Entries.slice(0, 7).map((e) => e.id),
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:00:00 pm',
  });
  assert.equal(res.error, undefined);
  sched = res.nextSched;

  res = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[7].id],
    stage: 'tr',
    decision: 'Rejected',
    remarks: 'School exam clash on this date',
    timestamp: '4/12/2026, 2:05:00 pm',
  });
  assert.equal(res.error, undefined);
  sched = res.nextSched;

  const overview = computeApprovalOverview(sched, schools, trainers);
  assert.equal(overview.totalTrainers, 2);
  assert.equal(overview.totalClasses, 14);
  assert.equal(overview.anyTrainerApprovedClasses, true);

  const t1 = overview.trainerSummaries.find((t) => t.trainerId === 1)!;
  assert.equal(t1.totalClasses, 10);
  assert.equal(t1.trainerApprovedCount, 7);
  assert.equal(t1.trainerRejectedCount, 1);
  assert.equal(t1.trainerPendingCount, 2);
  assert.equal(t1.trainerUnapprovedCount, 3);
  assert.equal(t1.trainerStatus, 'Rejected');
  assert.equal(t1.aoStatus, 'Pending');
  assert.equal(t1.aoPendingCount, 7);
  assert.equal(t1.aoWaitingForTrainerCount, 3);
  assert.equal(t1.dateRange, '01/06/2026 – 10/06/2026');
  assert.equal(t1.subjectsLabel, 'P1');
  assert.equal(t1.timeRange, '9:00 AM – 4:00 PM');
  assert.equal(t1.classes[0].timeSlot, '9:00 AM – 4:00 PM');
  assert.equal(t1.trainerApprovedLastTime, '4/12/2026, 2:00:00 pm');
  assert.equal(t1.trainerRejectedLastTime, '4/12/2026, 2:05:00 pm');
  assert.equal(t1.rejectionNotes.length, 1);
  assert.equal(t1.rejectionNotes[0].reason, 'School exam clash on this date');

  const t2 = overview.trainerSummaries.find((t) => t.trainerId === 2)!;
  assert.equal(t2.trainerStatus, 'Pending');
  assert.equal(t2.aoStatus, 'Waiting');
  assert.equal(t2.trainerApprovedCount, 0);
});

test('AO can approve a trainer who approved while another trainer is still pending, and legacy approved items hydrate cleanly', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  const t1Entries = makeEntries(1, 3, 1);
  const t2Entries = makeEntries(2, 2, 50);

  // Legacy schedule where t1 was marked Approved on sched.appr without per-entry trAppr
  let sched: ScheduleState = {
    entries: [...t1Entries, ...t2Entries],
    appr: [
      { k: 't1', label: 'Trainer approval: Usman Saqafi', st: 'Approved', time: '4/12/2026, 2:58:31 pm' },
      { k: 't2', label: 'Trainer approval: Sadik', st: 'Pending' },
      { k: 'ao', label: 'AO approval', st: 'Pending' },
      { k: 'fin', label: 'Final approval', st: 'Pending' },
    ],
    fw: { tr: '4/12/2026, 1:49:30 pm', ao: '4/12/2026, 3:00:00 pm' },
  };

  let overview = computeApprovalOverview(sched, schools, trainers);
  let t1 = overview.trainerSummaries.find((t) => t.trainerId === 1)!;
  assert.equal(t1.trainerStatus, 'Approved');
  assert.equal(t1.trainerApprovedCount, 3);
  assert.equal(t1.aoStatus, 'Pending');
  assert.equal(t1.aoPendingCount, 3);

  // Rejecting without remarks fails
  const badReject = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: t2Entries.map((e) => e.id),
    stage: 'tr',
    decision: 'Rejected',
    remarks: '   ',
    timestamp: '4/12/2026, 3:05:00 pm',
  });
  assert.ok(badReject.error);

  // AO approves t1's 3 classes while t2 is still Pending
  const aoApproveT1 = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: t1Entries.map((e) => e.id),
    stage: 'ao',
    decision: 'Approved',
    remarks: 'Verified by AO',
    timestamp: '4/12/2026, 3:10:00 pm',
  });
  assert.equal(aoApproveT1.error, undefined);
  sched = aoApproveT1.nextSched;

  overview = computeApprovalOverview(sched, schools, trainers);
  t1 = overview.trainerSummaries.find((t) => t.trainerId === 1)!;
  const t2 = overview.trainerSummaries.find((t) => t.trainerId === 2)!;
  assert.equal(t1.aoStatus, 'Approved');
  assert.equal(t1.aoApprovedCount, 3);
  assert.equal(t1.aoLastTime, '4/12/2026, 3:10:00 pm');
  assert.equal(t1.aoApprovedLastTime, '4/12/2026, 3:10:00 pm');
  assert.equal(t1.aoRejectedLastTime, undefined);
  assert.equal(t2.trainerStatus, 'Pending');
  assert.equal(t2.aoStatus, 'Waiting');
  assert.equal(t2.aoLastTime, undefined);
  assert.equal(t2.aoApprovedLastTime, undefined);
  assert.equal(t2.aoRejectedLastTime, undefined);

  // Overall AO item stays Pending until t2's classes are also Trainer + AO approved
  assert.equal(sched.appr.find((a) => a.k === 'ao')?.st, 'Pending');
});

test('approved items cannot be rejected and rejected items cannot be approved', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  const t1Entries = makeEntries(1, 3, 1);

  let sched: ScheduleState = {
    entries: t1Entries,
    appr: [
      { k: 't1', label: 'Trainer approval: Usman Saqafi', st: 'Pending' },
      { k: 'ao', label: 'AO approval', st: 'Pending' },
      { k: 'fin', label: 'Final approval', st: 'Pending' },
    ],
    fw: { tr: '4/12/2026, 1:49:30 pm', ao: '4/12/2026, 2:00:00 pm' },
  };

  // Trainer approves entry 1, rejects entry 2
  let res = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[0].id],
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:01:00 pm',
  });
  assert.equal(res.error, undefined);
  sched = res.nextSched;

  res = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[1].id],
    stage: 'tr',
    decision: 'Rejected',
    remarks: 'Conflict',
    timestamp: '4/12/2026, 2:02:00 pm',
  });
  assert.equal(res.error, undefined);
  sched = res.nextSched;

  // Trying to reject already-approved entry 1 fails
  const rejectApproved = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[0].id],
    stage: 'tr',
    decision: 'Rejected',
    remarks: 'Changed mind',
    timestamp: '4/12/2026, 2:03:00 pm',
  });
  assert.equal(rejectApproved.error, 'Approved items cannot be rejected.');

  // Trying to approve already-rejected entry 2 fails
  const approveRejected = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[1].id],
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:04:00 pm',
  });
  assert.equal(approveRejected.error, 'Rejected items cannot be approved.');

  // Batch approving all entries only approves the remaining pending entry 3
  const batchPending = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: t1Entries.map((e) => e.id),
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:05:00 pm',
  });
  assert.equal(batchPending.error, undefined);
  sched = batchPending.nextSched;

  const overview = computeApprovalOverview(sched, schools, trainers);
  assert.equal(overview.trainerSummaries[0].trainerApprovedCount, 2);
  assert.equal(overview.trainerSummaries[0].trainerRejectedCount, 1);
  assert.equal(overview.trainerSummaries[0].trainerPendingCount, 0);

  // AO rejects entry 1; afterwards AO cannot approve entry 1
  const aoReject1 = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[0].id],
    stage: 'ao',
    decision: 'Rejected',
    remarks: 'AO reschedule needed',
    timestamp: '4/12/2026, 2:10:00 pm',
  });
  assert.equal(aoReject1.error, undefined);
  sched = aoReject1.nextSched;

  const aoApproveRejected = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[0].id],
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:11:00 pm',
  });
  assert.equal(aoApproveRejected.error, 'Rejected items cannot be approved.');

  // AO approves entry 3; afterwards AO cannot reject entry 3
  const aoApprove3 = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[2].id],
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:12:00 pm',
  });
  assert.equal(aoApprove3.error, undefined);
  sched = aoApprove3.nextSched;

  const aoRejectApproved = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [t1Entries[2].id],
    stage: 'ao',
    decision: 'Rejected',
    remarks: 'Too late',
    timestamp: '4/12/2026, 2:13:00 pm',
  });
  assert.equal(aoRejectApproved.error, 'Approved items cannot be rejected.');

  const finalOverview = computeApprovalOverview(sched, schools, trainers);
  assert.equal(finalOverview.trainerSummaries[0].aoApprovedLastTime, '4/12/2026, 2:12:00 pm');
  assert.equal(finalOverview.trainerSummaries[0].aoRejectedLastTime, '4/12/2026, 2:10:00 pm');
});

test('AO-approved classes can be published progressively as approvals are received without waiting for all trainers', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  const t1Entries = makeEntries(1, 2, 1);
  const t2Entries = makeEntries(2, 2, 50);
  t2Entries[1].status = 'cancel';

  let sched: ScheduleState = {
    entries: [...t1Entries, ...t2Entries],
    appr: [
      { k: 't1', label: 'Trainer approval: Usman Saqafi', st: 'Pending' },
      { k: 't2', label: 'Trainer approval: Sadik', st: 'Pending' },
      { k: 'ao', label: 'AO approval', st: 'Pending' },
      { k: 'fin', label: 'Final approval', st: 'Pending' },
    ],
    fw: { tr: '4/12/2026, 1:49:30 pm', ao: '4/12/2026, 2:00:00 pm' },
  };

  // Before trainer approvals: cannot publish
  assert.equal(canPublishSchedule(sched, schools, trainers), false);
  assert.ok(publishSchedule({ sched, schools, trainers, timestamp: '4/12/2026, 2:30:00 pm' }).error);

  // After trainers approve, before AO approves: still cannot publish
  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [...t1Entries, ...t2Entries].map((e) => e.id),
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:10:00 pm',
  }).nextSched;
  assert.equal(canPublishSchedule(sched, schools, trainers), false);

  // Partial AO approval (only t1's 2 classes): ready to publish immediately while t2 stays pending
  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: t1Entries.map((e) => e.id),
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:15:00 pm',
  }).nextSched;
  assert.equal(canPublishSchedule(sched, schools, trainers), true);

  let overview = computeApprovalOverview(sched, schools, trainers);
  assert.equal(overview.publishedClassesCount, 0);
  assert.equal(overview.publishPendingCount, 4);
  assert.equal(overview.readyToPublishCount, 2);

  // Publish batch 1 (only t1's 2 AO-approved classes)
  const pubBatch1 = publishSchedule({
    sched,
    schools,
    trainers,
    timestamp: '4/12/2026, 2:18:00 pm',
  });
  assert.equal(pubBatch1.error, undefined);
  assert.equal(pubBatch1.publishedNowCount, 2);
  assert.equal(pubBatch1.newHistoryEntries.length, 2);
  assert.equal(isSchedulePublished(pubBatch1.nextSched), false);
  assert.equal(pubBatch1.nextSched.pub, null);
  sched = pubBatch1.nextSched;

  overview = computeApprovalOverview(sched, schools, trainers);
  assert.equal(overview.publishedClassesCount, 2);
  assert.equal(overview.publishPendingCount, 2);
  assert.equal(overview.readyToPublishCount, 0);
  assert.equal(canPublishSchedule(sched, schools, trainers), false);

  // Attempting to publish again before new AO approvals fails cleanly without duplicating history
  assert.ok(publishSchedule({ sched, schools, trainers, timestamp: '4/12/2026, 2:19:00 pm' }).error);

  // Remaining AO approval (t2): batch 2 becomes publishable immediately
  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: t2Entries.map((e) => e.id),
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:20:00 pm',
  }).nextSched;
  assert.equal(canPublishSchedule(sched, schools, trainers), true);

  const pubBatch2 = publishSchedule({
    sched,
    schools,
    trainers,
    timestamp: '4/12/2026, 2:25:00 pm',
  });
  assert.equal(pubBatch2.error, undefined);
  assert.equal(pubBatch2.publishedNowCount, 2);
  assert.equal(pubBatch2.newHistoryEntries.length, 1); // cancelled entry excluded and batch 1 not duplicated
  assert.equal(pubBatch2.nextSched.pub, '4/12/2026, 2:25:00 pm');
  assert.equal(isSchedulePublished(pubBatch2.nextSched), true);
  assert.equal(pubBatch2.nextSched.appr.find((a) => a.k === 'fin')?.st, 'Approved');

  overview = computeApprovalOverview(pubBatch2.nextSched, schools, trainers);
  assert.equal(overview.publishedClassesCount, 4);
  assert.equal(overview.publishPendingCount, 0);
  assert.equal(overview.readyToPublishCount, 0);

  // Double publish once all classes are published is rejected cleanly
  assert.equal(canPublishSchedule(pubBatch2.nextSched, schools, trainers), false);
  assert.ok(publishSchedule({ sched: pubBatch2.nextSched, schools, trainers, timestamp: '4/12/2026, 2:26:00 pm' }).error);
});

test('computeSchoolApprovalCards aggregates school name, trainer name, from-to dates, sessions, classes, time, and approval/rejection status', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  const school1 = schools[0];

  let sched: ScheduleState = {
    entries: [
      {
        id: 101,
        vid: 'v101',
        part: 1,
        parts: 2,
        school: school1.id,
        route: school1.route,
        subject: 'P1',
        sessions: 2,
        date: '2026-12-07',
        trainer: 1,
      },
      {
        id: 102,
        vid: 'v101',
        part: 2,
        parts: 2,
        school: school1.id,
        route: school1.route,
        subject: 'P1',
        sessions: 2,
        date: '2026-12-08',
        trainer: 1,
      },
      {
        id: 103,
        vid: 'v103',
        part: 1,
        parts: 1,
        school: schools[1].id,
        route: schools[1].route,
        subject: 'P2',
        sessions: 2,
        date: '2026-12-09',
        trainer: 2,
      },
    ],
    appr: [
      { k: 't1', label: 'Trainer approval: Usman Saqafi', st: 'Pending' },
      { k: 't2', label: 'Trainer approval: Sadik', st: 'Pending' },
      { k: 'ao', label: 'School approval', st: 'Pending' },
      { k: 'fin', label: 'Final approval', st: 'Pending' },
    ],
    fw: { tr: '4/12/2026, 1:49:30 pm', ao: '4/12/2026, 4:53:36 pm' },
  };

  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [101, 102, 103],
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:58:31 pm',
  }).nextSched;

  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [101, 102],
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 4:53:43 pm',
  }).nextSched;

  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [103],
    stage: 'ao',
    decision: 'Rejected',
    remarks: 'Annual day rehearsal on this date',
    timestamp: '4/12/2026, 5:10:00 pm',
  }).nextSched;

  const cards = computeSchoolApprovalCards(sched, schools, trainers);
  assert.equal(cards.length, 2);

  const card1 = cards.find((c) => c.schoolId === school1.id)!;
  assert.equal(card1.schoolName, school1.name);
  assert.equal(card1.trainerName, trainers[0].name);
  assert.equal(card1.fromDate, '07/12/2026');
  assert.equal(card1.toDate, '08/12/2026');
  assert.equal(card1.trainingDateRange, '07/12/2026 to 08/12/2026');
  assert.equal(card1.sessionsLabel, 'Session 1, Session 2, Session 3, Session 4');
  assert.ok(card1.classesLabel.length > 0);
  assert.equal(card1.timeRange, '9:00 AM – 4:00 PM');
  assert.equal(card1.aoStatus, 'Approved');
  assert.equal(card1.approvedStatusLabel, 'Approved (2/2)');
  assert.equal(card1.rejectedStatusLabel, 'No rejections (0)');
  assert.equal(card1.aoApprovedLastTime, '4/12/2026, 4:53:43 pm');
  assert.deepEqual(card1.readyToPublishEntryIds, [101, 102]);

  const card2 = cards.find((c) => c.schoolId === schools[1].id)!;
  assert.equal(card2.aoStatus, 'Rejected');
  assert.equal(card2.rejectedStatusLabel, 'Rejected (1)');
  assert.equal(card2.aoRejectedLastTime, '4/12/2026, 5:10:00 pm');
  assert.equal(card2.rejectionNotes[0].reason, 'Annual day rehearsal on this date');
  assert.deepEqual(card2.readyToPublishEntryIds, []);
});

test('parseApprovalTimestampToIso, computeApprovalNotifications, and date filters work across training and approved dates', () => {
  const parsedPm = parseApprovalTimestampToIso('4/12/2026, 4:53:43 pm');
  assert.equal(parsedPm?.isoDate, '2026-12-04');

  const parsedAm = parseApprovalTimestampToIso('07/12/2026, 1:28:18 am');
  assert.equal(parsedAm?.isoDate, '2026-12-07');
  assert.ok((parsedAm?.sortMs ?? 0) > (parsedPm?.sortMs ?? 0));

  assert.equal(
    matchesDateFilter({
      dateFilter: '2026-12-08',
      dateFilterMode: 'training',
      fromIso: '2026-12-07',
      toIso: '2026-12-09',
      approvedIsoDates: ['2026-12-04'],
    }),
    true
  );
  assert.equal(
    matchesDateFilter({
      dateFilter: '2026-12-04',
      dateFilterMode: 'training',
      fromIso: '2026-12-07',
      toIso: '2026-12-09',
      approvedIsoDates: ['2026-12-04'],
    }),
    false
  );
  assert.equal(
    matchesDateFilter({
      dateFilter: '2026-12-04',
      dateFilterMode: 'approved',
      fromIso: '2026-12-07',
      toIso: '2026-12-09',
      approvedIsoDates: ['2026-12-04'],
    }),
    true
  );

  const schools = createInitialSchools();
  const trainers = createInitialTrainers();

  let sched: ScheduleState = {
    entries: [
      {
        id: 201,
        vid: 'v201',
        part: 1,
        parts: 1,
        school: schools[0].id,
        route: schools[0].route,
        subject: 'P1',
        sessions: 2,
        date: '2026-12-10',
        trainer: 1,
      },
      {
        id: 202,
        vid: 'v202',
        part: 1,
        parts: 1,
        school: schools[1].id,
        route: schools[1].route,
        subject: 'P2',
        sessions: 2,
        date: '2026-12-12',
        trainer: 2,
      },
    ],
    appr: [
      { k: 't1', label: 'Trainer approval: Usman Saqafi', st: 'Pending' },
      { k: 't2', label: 'Trainer approval: Sadik', st: 'Pending' },
      { k: 'ao', label: 'School approval', st: 'Pending' },
      { k: 'fin', label: 'Final approval', st: 'Pending' },
    ],
    fw: { tr: '4/12/2026, 1:00:00 pm', ao: '5/12/2026, 9:00:00 am' },
  };

  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [201],
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '5/12/2026, 10:15:00 am',
  }).nextSched;

  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [201],
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '7/12/2026, 2:00:00 pm',
  }).nextSched;

  const notifications = computeApprovalNotifications(sched, schools, trainers);
  assert.equal(notifications.length, 2);
  assert.equal(notifications[0].actorType, 'School');
  assert.equal(notifications[0].actorName, schools[0].name);
  assert.equal(notifications[0].approvedIsoDate, '2026-12-07');
  assert.equal(notifications[0].readyToPublishCount, 1);

  assert.equal(notifications[1].actorType, 'Trainer');
  assert.equal(notifications[1].approvedIsoDate, '2026-12-05');

  const onlyDec7Approved = filterApprovalNotifications(notifications, {
    dateFilter: '2026-12-07',
    dateFilterMode: 'approved',
    actorFilter: 'all',
  });
  assert.equal(onlyDec7Approved.length, 1);
  assert.equal(onlyDec7Approved[0].actorType, 'School');

  const onlyTrainingDec10 = filterApprovalNotifications(notifications, {
    dateFilter: '2026-12-10',
    dateFilterMode: 'training',
    actorFilter: 'all',
  });
  assert.equal(onlyTrainingDec10.length, 2);

  const onlyTrainerActor = filterApprovalNotifications(notifications, {
    dateFilter: '',
    dateFilterMode: 'all',
    actorFilter: 'Trainer',
  });
  assert.equal(onlyTrainerActor.length, 1);
  assert.equal(onlyTrainerActor[0].actorName, trainers[0].name);
});

test('groupNotificationsByDate divides approvals by date descending and filters ready vs published notifications', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();

  let sched: ScheduleState = {
    entries: [
      {
        id: 301,
        vid: 'v301',
        part: 1,
        parts: 1,
        school: schools[0].id,
        route: schools[0].route,
        subject: 'P1',
        sessions: 2,
        date: '2026-12-10',
        trainer: 1,
      },
      {
        id: 302,
        vid: 'v302',
        part: 1,
        parts: 1,
        school: schools[1].id,
        route: schools[1].route,
        subject: 'P2',
        sessions: 2,
        date: '2026-12-11',
        trainer: 2,
      },
      {
        id: 303,
        vid: 'v303',
        part: 1,
        parts: 1,
        school: schools[2].id,
        route: schools[2].route,
        subject: 'P3',
        sessions: 2,
        date: '2026-12-12',
        trainer: 1,
      },
    ],
    appr: [
      { k: 't1', label: 'Trainer approval: Usman Saqafi', st: 'Pending' },
      { k: 't2', label: 'Trainer approval: Sadik', st: 'Pending' },
      { k: 'ao', label: 'School approval', st: 'Pending' },
      { k: 'fin', label: 'Final approval', st: 'Pending' },
    ],
    fw: { tr: '4/12/2026, 1:00:00 pm', ao: '4/12/2026, 4:00:00 pm' },
  };

  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [301, 302, 303],
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 2:00:00 pm',
  }).nextSched;

  // School 1 approved on Dec 4 and published; School 2 approved on Dec 7 (ready); School 3 undated fallback or Dec 7
  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [301],
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '4/12/2026, 5:00:00 pm',
  }).nextSched;

  sched = publishSchedule({
    sched,
    schools,
    trainers,
    timestamp: '4/12/2026, 5:15:00 pm',
    entryIds: [301],
  }).nextSched;

  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [302],
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '7/12/2026, 9:30:00 am',
  }).nextSched;

  const allNotifs = computeApprovalNotifications(sched, schools, trainers);
  const schoolNotifs = filterApprovalNotifications(allNotifs, {
    dateFilter: '',
    dateFilterMode: 'all',
    actorFilter: 'School',
  });
  assert.equal(schoolNotifs.length, 2);

  const readySchools = filterApprovalNotifications(allNotifs, {
    dateFilter: '',
    dateFilterMode: 'all',
    actorFilter: 'School',
    publishFilter: 'ready',
  });
  assert.equal(readySchools.length, 1);
  assert.equal(readySchools[0].actorName, schools[1].name);

  const publishedSchools = filterApprovalNotifications(allNotifs, {
    dateFilter: '',
    dateFilterMode: 'all',
    actorFilter: 'School',
    publishFilter: 'published',
  });
  assert.equal(publishedSchools.length, 1);
  assert.equal(publishedSchools[0].actorName, schools[0].name);

  const schoolGroups = groupNotificationsByDate(schoolNotifs);
  assert.equal(schoolGroups.length, 2);
  assert.equal(schoolGroups[0].dateIso, '2026-12-07');
  assert.equal(schoolGroups[0].dateLabel, '07/12/2026');
  assert.equal(schoolGroups[0].readyItemsCount, 1);
  assert.equal(schoolGroups[0].readyClassesCount, 1);
  assert.equal(schoolGroups[1].dateIso, '2026-12-04');
  assert.equal(schoolGroups[1].dateLabel, '04/12/2026');
  assert.equal(schoolGroups[1].readyItemsCount, 0);
});


