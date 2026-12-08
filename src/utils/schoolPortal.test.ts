import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSchools, createInitialTrainers } from '../data/seed';
import type { ScheduleEntry, ScheduleState } from '../types/scheduler';
import { applyEntryApprovals } from './approvals';
import { computeSchoolApprovalOverview, getPublishedTrainingDatesForSchool } from './schoolPortal';

test('getPublishedTrainingDatesForSchool returns only published non-cancelled dates for the target school', () => {
  const entries: ScheduleEntry[] = [
    {
      id: 1,
      vid: 'v1',
      part: 1,
      parts: 1,
      school: 10,
      route: 'Kozhikode - City',
      subject: 'P1',
      sessions: 2,
      date: '2026-12-18',
      trainer: 1,
      pub: '7/12/2026, 10:00:00 am',
    },
    {
      id: 2,
      vid: 'v2',
      part: 1,
      parts: 1,
      school: 10,
      route: 'Kozhikode - City',
      subject: 'P2',
      sessions: 2,
      date: '2026-12-12',
      trainer: 2,
      pub: '7/12/2026, 10:00:00 am',
    },
    {
      id: 3,
      vid: 'v3',
      part: 1,
      parts: 1,
      school: 10,
      route: 'Kozhikode - City',
      subject: 'P3',
      sessions: 2,
      date: '2026-12-20',
      trainer: 1,
    },
    {
      id: 4,
      vid: 'v4',
      part: 1,
      parts: 1,
      school: 10,
      route: 'Kozhikode - City',
      subject: 'P4',
      sessions: 2,
      date: '2026-12-22',
      trainer: 1,
      status: 'cancel',
      pub: '7/12/2026, 10:00:00 am',
    },
    {
      id: 5,
      vid: 'v5',
      part: 1,
      parts: 1,
      school: 99,
      route: 'Kozhikode - North',
      subject: 'P1',
      sessions: 2,
      date: '2026-12-16',
      trainer: 1,
      pub: '7/12/2026, 10:00:00 am',
    },
  ];

  const sched: ScheduleState = {
    entries,
    appr: [],
    pub: null,
  };

  const archived: ScheduleEntry[] = [
    {
      id: 100,
      vid: 'v100',
      part: 1,
      parts: 1,
      school: 10,
      route: 'Kozhikode - City',
      subject: 'P1',
      sessions: 2,
      date: '2026-12-01',
      trainer: 1,
      pub: '1/12/2026, 9:00:00 am',
    },
  ];

  const result = getPublishedTrainingDatesForSchool({
    schoolId: 10,
    sched,
    archived,
    today: '2026-12-15',
  });

  assert.deepEqual(result, [
    { id: 100, date: '2026-12-01', isPast: true, publishTime: '1/12/2026, 9:00:00 am' },
    { id: 2, date: '2026-12-12', isPast: true, publishTime: '7/12/2026, 10:00:00 am' },
    { id: 1, date: '2026-12-18', isPast: false, publishTime: '7/12/2026, 10:00:00 am' },
  ]);
});

test('computeSchoolApprovalOverview scopes trainer-verified classes, school approval actions, and dates strictly to target school', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  const targetSchool = schools[0];
  const otherSchool = schools[1];

  const entries: ScheduleEntry[] = [
    {
      id: 1,
      vid: 'v1',
      part: 1,
      parts: 1,
      school: targetSchool.id,
      route: targetSchool.route,
      subject: 'P1',
      sessions: 2,
      date: '2026-12-10',
      trainer: trainers[0].id,
    },
    {
      id: 2,
      vid: 'v2',
      part: 1,
      parts: 1,
      school: otherSchool.id,
      route: otherSchool.route,
      subject: 'P1',
      sessions: 2,
      date: '2026-12-11',
      trainer: trainers[0].id,
    },
    {
      id: 3,
      vid: 'v3',
      part: 1,
      parts: 1,
      school: targetSchool.id,
      route: targetSchool.route,
      subject: 'P2',
      sessions: 2,
      date: '2026-12-15',
      trainer: trainers[1].id,
    },
  ];

  let sched: ScheduleState = {
    entries,
    appr: [
      { k: `t${trainers[0].id}`, label: `Trainer approval: ${trainers[0].name}`, st: 'Pending' },
      { k: `t${trainers[1].id}`, label: `Trainer approval: ${trainers[1].name}`, st: 'Pending' },
      { k: 'ao', label: 'School approval', st: 'Pending' },
      { k: 'fin', label: 'Final approval', st: 'Pending' },
    ],
    fw: { tr: '6/12/2026, 10:00:00 am' },
  };

  // Trainer 1 approves entry 1 & 2; Trainer 2 stays pending
  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [1, 2],
    stage: 'tr',
    decision: 'Approved',
    remarks: '',
    timestamp: '6/12/2026, 11:00:00 am',
  }).nextSched;

  // Before school decides on entry 1
  const before = computeSchoolApprovalOverview({
    schoolId: targetSchool.id,
    sched,
    schools,
    trainers,
  });

  assert.equal(before.schoolId, targetSchool.id);
  assert.equal(before.totalClasses, 2);
  assert.equal(before.trainerApprovedCount, 1);
  assert.equal(before.pendingSchoolReviewCount, 1);
  assert.equal(before.schoolApprovedCount, 0);
  assert.equal(before.trainerBatches.length, 2);
  assert.equal(before.trainerBatches[0].classes.length, 1);
  assert.equal(before.trainerBatches[0].classes[0].entry.school, targetSchool.id);
  assert.equal(before.trainerBatches[0].schoolStatus, 'Pending');
  assert.equal(before.trainerBatches[1].schoolStatus, 'Waiting');

  // School approves entry 1
  sched = applyEntryApprovals({
    sched,
    trainers,
    schools,
    entryIds: [1],
    stage: 'ao',
    decision: 'Approved',
    remarks: '',
    timestamp: '6/12/2026, 12:00:00 pm',
  }).nextSched;

  const after = computeSchoolApprovalOverview({
    schoolId: targetSchool.id,
    sched,
    schools,
    trainers,
  });

  assert.equal(after.pendingSchoolReviewCount, 0);
  assert.equal(after.schoolApprovedCount, 1);
  assert.equal(after.trainerBatches[0].schoolStatus, 'Approved');
  assert.equal(after.trainerBatches[0].schoolApprovedLastTime, '6/12/2026, 12:00:00 pm');
  assert.equal(after.trainerBatches[0].readyToPublishCount, 1);
  assert.deepEqual(after.trainerBatches[0].sessionDetails, [
    {
      entryId: 1,
      subject: 'P1',
      sessionNumber: 1,
      label: 'Session 1',
      classesLabel: 'LZQ, MZQ',
      timeRange: '9:00 AM – 12:30 PM',
      date: '2026-12-10',
      formattedDate: '10/12/2026',
    },
    {
      entryId: 1,
      subject: 'P1',
      sessionNumber: 2,
      label: 'Session 2',
      classesLabel: 'UZQ',
      timeRange: '1:30 PM – 4:00 PM',
      date: '2026-12-10',
      formattedDate: '10/12/2026',
    },
  ]);
});
