import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSchools, createInitialTrainers } from '../data/seed';
import type { ScheduleEntry, ScheduleState } from '../types/scheduler';
import { applyEntryApprovals, canPublishSchedule, computeApprovalOverview, publishSchedule } from './approvals';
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
  assert.equal(t2.trainerStatus, 'Pending');
  assert.equal(t2.aoStatus, 'Waiting');
  assert.equal(t2.aoLastTime, undefined);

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
});

test('schedule can be published immediately after trainer and AO approvals complete', () => {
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

  // After all trainers approve, but before AO approves: still cannot publish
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

  // Partial AO approval (only t1): still cannot publish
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
  assert.equal(canPublishSchedule(sched, schools, trainers), false);

  // Remaining AO approval (t2): now publish is immediately allowed even though fin was Pending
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

  const pubRes = publishSchedule({
    sched,
    schools,
    trainers,
    timestamp: '4/12/2026, 2:25:00 pm',
  });
  assert.equal(pubRes.error, undefined);
  assert.equal(pubRes.nextSched.pub, '4/12/2026, 2:25:00 pm');
  assert.equal(isSchedulePublished(pubRes.nextSched), true);
  assert.equal(pubRes.nextSched.appr.find((a) => a.k === 'fin')?.st, 'Approved');
  assert.equal(pubRes.newHistoryEntries.length, 3); // cancelled entry excluded from history

  // Double publish is rejected cleanly
  assert.equal(canPublishSchedule(pubRes.nextSched, schools, trainers), false);
  assert.ok(publishSchedule({ sched: pubRes.nextSched, schools, trainers, timestamp: '4/12/2026, 2:26:00 pm' }).error);
});
