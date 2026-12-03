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

test('validateEntryPlacement enforces school day, trainer availability, route, double-booking, and week exclusivity', () => {
  const schools = createInitialSchools();
  const trainers = createInitialTrainers();

  // Disable Saturday (6) on school 1
  schools[0].days = [1, 2, 3, 4, 5];
  // Restrict trainer 1 to Route 2 only, and unavailable on Monday (1)
  trainers[0].rts = ['Route 2'];
  trainers[0].avd = [2, 3, 4, 5, 6];

  const baseEntry = {
    id: 1,
    vid: 'v1',
    school: 1, // Route 1
    route: 'Route 1',
    date: '2026-12-07', // Monday
    trainer: 2,
  };

  // Saturday (2026-12-12) fails school training day check
  const errSat = validateEntryPlacement(baseEntry, '2026-12-12', 2, null, [], schools, trainers, []);
  assert.match(errSat ?? '', /does not train on Sat/);

  // Trainer 1 fails Route 1 restriction
  const errRoute = validateEntryPlacement(baseEntry, '2026-12-08', 1, null, [], schools, trainers, []);
  assert.match(errRoute ?? '', /is not set up for Route 1/);

  // Trainer 1 on Route 2 on Monday fails availability check
  const route2Entry = { ...baseEntry, school: 7, route: 'Route 2' };
  const errAvd = validateEntryPlacement(route2Entry, '2026-12-07', 1, null, [], schools, trainers, []);
  assert.match(errAvd ?? '', /not available on Mons/);

  // Double-booking trainer 2 on same date
  const existing = [
    {
      id: 99,
      vid: 'v99',
      part: 1,
      parts: 1,
      school: 2,
      route: 'Route 1',
      subject: 'P1' as const,
      sessions: 2,
      date: '2026-12-08',
      trainer: 2,
    },
  ];
  const errDouble = validateEntryPlacement(baseEntry, '2026-12-08', 2, null, existing, schools, trainers, []);
  assert.match(errDouble ?? '', /already has a school/);

  // Different trainer on same route in same week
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
    route: 'Route 1',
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

  const res = generateSchedule({
    fromDate: '2026-12-07',
    toDate: '2026-12-26',
    subject: 'P1',
    selectedRoutes: ['Route 1', 'Route 2'],
    schools,
    trainers,
    history: [],
    currentSched: { entries: [], appr: [] },
    startUid: 1,
  });

  assert.equal(res.warns.length, 0);
  // Route 1 has 6 schools (school 1 takes 2 days, others 1 day = 7 entries), Route 2 has 6 schools = 6 entries => 13
  assert.equal(res.entries.length, 13);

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
      route: 'Route 1',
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
      school: 2,
      route: 'Route 1',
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
      school: 7,
      route: 'Route 2',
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
