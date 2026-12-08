import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSchools, createInitialTrainers } from '../data/seed';
import {
  buildApprovals,
  computeMonthlyReport,
  generateSchedule,
  getOverallApprovalStatus,
  isSchedulePublished,
  validateEntryPlacement,
} from './scheduler';

test('validateEntryPlacement enforces school day, trainer availability, cluster, double-booking, and week exclusivity', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();

  // school 1 -> 'Kozhikode - East (Koduvally)'; school 2 -> 'Kozhikode - City'
  const clusterA = schools[0].route;
  const clusterB = schools[1].route;
  assert.notEqual(clusterA, clusterB);

  // Disable Saturday (6) on school 1
  schools[0].days = [1, 2, 3, 4, 5];
  // Restrict trainer 1 to clusterB only, and unavailable on Monday (1)
  trainers[0].rts = [clusterB];
  trainers[0].avd = [2, 3, 4, 5, 6];

  const baseEntry = {
    id: 1,
    vid: 'v1',
    school: 1,
    route: clusterA,
    date: '2026-12-07', // Monday
    trainer: 2,
  };

  // Saturday (2026-12-12) fails school training day check
  const errSat = validateEntryPlacement(baseEntry, '2026-12-12', 2, null, [], schools, trainers, []);
  assert.match(errSat ?? '', /does not train on Sat/);

  // Trainer 1 fails clusterA restriction
  const errRoute = validateEntryPlacement(baseEntry, '2026-12-08', 1, null, [], schools, trainers, []);
  assert.ok((errRoute ?? '').includes(`is not set up for ${clusterA}`));

  // Trainer 1 on clusterB on Monday fails availability check
  const clusterBEntry = { ...baseEntry, school: 2, route: clusterB };
  const errAvd = validateEntryPlacement(clusterBEntry, '2026-12-07', 1, null, [], schools, trainers, []);
  assert.match(errAvd ?? '', /not available on Mons/);

  // Double-booking trainer 2 on same date
  const existing = [
    {
      id: 99,
      vid: 'v99',
      part: 1,
      parts: 1,
      school: 3, // also clusterA ('Kozhikode - East (Koduvally)')
      route: clusterA,
      subject: 'P1' as const,
      sessions: 2,
      date: '2026-12-08',
      trainer: 2,
    },
  ];
  const errDouble = validateEntryPlacement(baseEntry, '2026-12-08', 2, null, existing, schools, trainers, []);
  assert.match(errDouble ?? '', /already has a school/);

  // Different trainer on same cluster in same week
  const errWeek = validateEntryPlacement(baseEntry, '2026-12-09', 3, null, existing, schools, trainers, []);
  assert.match(errWeek ?? '', /already has another trainer that week/);
});

test('validateEntryPlacement enforces revisit gap against published history and school interval', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  schools[0].last = '2026-11-25';
  schools[0].interval = 30;

  const entry = {
    id: 1,
    vid: 'v1',
    school: 1,
    route: schools[0].route,
    date: '2026-12-08',
    trainer: 1,
  };

  const errInterval = validateEntryPlacement(entry, '2026-12-08', 1, null, [], schools, trainers, []);
  assert.match(errInterval ?? '', /next training is allowed after 30 days/);

  schools[0].last = null;
  const history = [{ school: 1, trainer: 1, date: '2026-10-01', subject: 'P1' as const }];
  const errGap = validateEntryPlacement(entry, '2026-12-08', 1, null, [], schools, trainers, history);
  assert.match(errGap ?? '', /Revisit is allowed only after 100 days/);
});

test('generateSchedule places multi-day sessions and produces valid conflict-free entries', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  // Set school 1 to require 4 total sessions (2 sessions/day => 2 consecutive days)
  schools[0].total = 4;

  const cluster1 = 'Kozhikode - East (Koduvally)'; // 4 schools
  const cluster2 = 'Kozhikode - City'; // 5 schools
  const expectedEntries =
    schools.filter((s) => s.route === cluster1 || s.route === cluster2).length + 1; // +1 for school 1 extra day

  const res = generateSchedule({
    fromDate: '2026-12-07',
    toDate: '2026-12-26',
    subject: 'P1',
    selectedRoutes: [cluster1, cluster2],
    schools,
    trainers,
    history: [],
    currentSched: { entries: [], appr: [] },
    startUid: 1,
  });

  assert.equal(res.warns.length, 0);
  assert.equal(res.entries.length, expectedEntries);

  const school1Entries = res.entries.filter((e) => e.school === 1);
  assert.equal(school1Entries.length, 2);
  assert.equal(school1Entries[0].parts, 2);
  assert.equal(school1Entries[1].part, 2);

  // Every placed entry should pass validation against all other entries
  for (const e of res.entries) {
    const err = validateEntryPlacement(e, e.date, e.trainer, e.id, res.entries, schools, trainers, []);
    assert.equal(err, null, `Unexpected conflict on entry ${e.id}: ${err}`);
  }

  // Approvals built cleanly
  assert.equal(res.appr.some((a) => a.k === 'ao'), true);
  assert.equal(res.appr.some((a) => a.k === 'fin'), true);
});

test('approval status and monthly payment report compute correctly', () => {
  const trainers = createInitialTrainers();
  trainers[0].pt = 'session';
  trainers[0].amt = 1500;
  trainers[1].pt = 'salary';
  trainers[1].amt = 35000;

  const entries = [
    {
      id: 1,
      vid: 'v1',
      part: 1,
      parts: 1,
      school: 1,
      route: 'Kozhikode - East (Koduvally)',
      subject: 'P1' as const,
      sessions: 2,
      date: '2026-12-01',
      trainer: 1,
    },
    {
      id: 2,
      vid: 'v2',
      part: 1,
      parts: 1,
      school: 3,
      route: 'Kozhikode - East (Koduvally)',
      subject: 'P1' as const,
      sessions: 2,
      date: '2026-12-10',
      trainer: 1,
    },
    {
      id: 3,
      vid: 'v3',
      part: 1,
      parts: 1,
      school: 2,
      route: 'Kozhikode - City',
      subject: 'P1' as const,
      sessions: 2,
      date: '2026-12-02',
      trainer: 2,
      status: 'cancel' as const,
      reason: 'Holiday',
    },
  ];

  const appr = buildApprovals(entries, trainers).map((a) => ({ ...a, st: 'Approved' as const }));
  const sched = { entries, appr, pub: '03/12/2026' };
  assert.equal(isSchedulePublished(sched), true);
  assert.equal(getOverallApprovalStatus(sched), 'Published');

  const report = computeMonthlyReport(entries, trainers, '2026-12', '', '2026-12-03');
  assert.equal(report.rows[0].doneCount, 1);
  assert.equal(report.rows[0].doneSessions, 2);
  assert.equal(report.rows[0].upcomingSessions, 2);
  assert.equal(report.rows[0].amount, 3000);
  assert.equal(report.rows[1].cancelledCount, 1);
  assert.equal(report.rows[1].amount, 35000);
  assert.equal(report.totalAmount, 38000);
});

test('common leave date ranges are blocked in validateEntryPlacement and skipped in generateSchedule', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();
  const leaves = [{ id: 'lv1', fromDate: '2026-12-08', toDate: '2026-12-10', reason: 'Festival Break' }];

  const entry = {
    id: 1,
    vid: 'v1',
    school: 1,
    route: schools[0].route,
    date: '2026-12-07',
    trainer: 1,
  };

  for (const blockedDate of ['2026-12-08', '2026-12-09', '2026-12-10']) {
    const errLeave = validateEntryPlacement(entry, blockedDate, 1, null, [], schools, trainers, [], leaves);
    assert.match(errLeave ?? '', /Common Leave \(Festival Break\)/);
  }
  assert.equal(validateEntryPlacement(entry, '2026-12-11', 1, null, [], schools, trainers, [], leaves), null);

  const cluster1 = 'Kozhikode - East (Koduvally)';
  const res = generateSchedule({
    fromDate: '2026-12-07',
    toDate: '2026-12-19',
    subject: 'P1',
    selectedRoutes: [cluster1],
    schools,
    trainers,
    history: [],
    currentSched: { entries: [], appr: [] },
    startUid: 1,
    commonLeaves: leaves,
  });

  assert.equal(res.entries.length, schools.filter((s) => s.route === cluster1).length);
  assert.equal(
    res.entries.some((e) => e.date >= '2026-12-08' && e.date <= '2026-12-10'),
    false
  );
});

