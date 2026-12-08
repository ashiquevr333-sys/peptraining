import type {
  ApprovalItem,
  CommonLeave,
  HistoryEntry,
  ReportFilters,
  ReportKind,
  ScheduleEntry,
  ScheduleFilters,
  ScheduleState,
  School,
  SubjectCode,
  Trainer,
} from '../types/scheduler';
import { addDays, DAY_NAMES, diffDays, formatDisplayDate, getWeekStartIso, parseIsoDate, toIsoDate } from './dates';
import { SUBJECTS } from '../data/seed';

export function getUniqueRoutes(schools: School[]): string[] {
  return [...new Set(schools.map((s) => s.route))].sort();
}

export function getAllClusters(clusters: string[], schools: School[]): string[] {
  const seen = new Set(clusters);
  const extras = [...new Set(schools.map((s) => s.route).filter((r) => Boolean(r) && !seen.has(r)))].sort();
  return [...clusters, ...extras];
}

export function getTrainerName(trainers: Trainer[], id: number): string {
  return trainers.find((t) => t.id === id)?.name ?? '';
}

export function getSchoolName(schools: School[], id: number): string {
  return schools.find((s) => s.id === id)?.name ?? '';
}

export function validateEntryPlacement(
  entry: Pick<ScheduleEntry, 'id' | 'vid' | 'school' | 'route' | 'date' | 'trainer'>,
  date: string,
  trainerId: number,
  skipId: number | null,
  entries: ScheduleEntry[],
  schools: School[],
  trainers: Trainer[],
  history: HistoryEntry[],
  commonLeaves: CommonLeave[] = []
): string | null {
  const school = schools.find((s) => s.id === entry.school);
  const trainer = trainers.find((t) => t.id === trainerId);
  if (!school) return 'Selected school not found';
  if (!trainer) return 'Selected trainer not found';

  const leaveMatch = commonLeaves.find((l) => l.fromDate <= date && date <= l.toDate);
  if (leaveMatch) {
    return `${formatDisplayDate(date)} is a Common Leave${leaveMatch.reason ? ` (${leaveMatch.reason})` : ''}`;
  }

  const others = entries.filter((x) => x.id !== skipId);
  const othersExcludingSameVisit = others.filter(
    (x) => !(x.school === entry.school && Boolean(x.vid) && x.vid === entry.vid)
  );
  const dow = parseIsoDate(date).getDay();

  if (!school.days.includes(dow)) {
    return `${school.name} does not train on ${DAY_NAMES[dow]}`;
  }
  if (trainer.rts && trainer.rts.length > 0 && !trainer.rts.includes(entry.route)) {
    return `${trainer.name} is not set up for ${entry.route}`;
  }
  if (trainer.avd && trainer.avd.length > 0 && !trainer.avd.includes(dow)) {
    return `${trainer.name} is not available on ${DAY_NAMES[dow]}s`;
  }
  const matchingHistory = history.filter((x) => x.school === entry.school && x.trainer === trainerId);
  if (
    matchingHistory.some(
      (x) => !(x.date === entry.date && x.trainer === entry.trainer) && Math.abs(diffDays(date, x.date)) < trainer.gap
    )
  ) {
    const latestVisit = matchingHistory.map((x) => x.date).sort().pop()!;
    return `${trainer.name} visited ${school.name} on ${formatDisplayDate(latestVisit)}. Revisit is allowed only after ${trainer.gap} days`;
  }
  if (others.some((x) => x.trainer === trainerId && x.date === date)) {
    return `${trainer.name} already has a school on ${formatDisplayDate(date)}`;
  }
  if (school.last && diffDays(date, school.last) < school.interval) {
    return `${school.name} was trained on ${formatDisplayDate(school.last)}; next training is allowed after ${school.interval} days`;
  }
  if (othersExcludingSameVisit.some((x) => x.school === entry.school && Math.abs(diffDays(date, x.date)) < school.interval)) {
    return `${school.name} needs ${school.interval} days between trainings`;
  }
  if (
    othersExcludingSameVisit.some(
      (x) => x.school === entry.school && x.trainer === trainerId && Math.abs(diffDays(date, x.date)) < trainer.gap
    )
  ) {
    return `${trainer.name} needs ${trainer.gap} days before revisiting ${school.name}`;
  }

  const weekKey = getWeekStartIso(date);
  if (others.some((x) => x.route === entry.route && getWeekStartIso(x.date) === weekKey && x.trainer !== trainerId)) {
    return `${entry.route} already has another trainer that week`;
  }

  return null;
}

export function buildApprovals(entries: ScheduleEntry[], trainers: Trainer[]): ApprovalItem[] {
  if (!entries.length) return [];
  const trainerIds = [...new Set(entries.map((e) => e.trainer))];
  return [
    ...trainerIds.map((id) => ({
      k: `t${id}`,
      label: `Trainer approval: ${getTrainerName(trainers, id)}`,
      st: 'Pending' as const,
    })),
    { k: 'ao', label: 'School approval', st: 'Pending' as const },
    { k: 'fin', label: 'Final approval', st: 'Pending' as const },
  ];
}

export function isEntryPublished(
  entry: ScheduleEntry,
  sched: Pick<ScheduleState, 'entries' | 'appr' | 'pub'>
): boolean {
  if (entry.pub) return true;
  if (sched.pub && !sched.entries.some((e) => Boolean(e.pub))) {
    return sched.appr.filter((a) => a.k !== 'fin').every((a) => a.st === 'Approved');
  }
  return false;
}

export function isSchedulePublished(sched: ScheduleState): boolean {
  if (!sched.entries.length) {
    return Boolean(sched.appr.length && sched.pub && sched.appr.filter((a) => a.k !== 'fin').every((a) => a.st === 'Approved'));
  }
  return sched.entries.every((e) => isEntryPublished(e, sched));
}

export function getOverallApprovalStatus(sched: ScheduleState): 'Published' | 'Partial Publish' | 'Rejected' | 'Pending' {
  if (isSchedulePublished(sched)) return 'Published';
  if (sched.entries.some((e) => isEntryPublished(e, sched))) return 'Partial Publish';
  if (sched.appr.some((a) => a.st === 'Rejected')) return 'Rejected';
  return 'Pending';
}

export interface GenerateScheduleResult {
  entries: ScheduleEntry[];
  appr: ApprovalItem[];
  warns: string[];
  nextUid: number;
  archivedToAppend: ScheduleEntry[];
}

export function generateSchedule(params: {
  fromDate: string;
  toDate: string;
  subject: SubjectCode;
  selectedRoutes: string[];
  schools: School[];
  trainers: Trainer[];
  history: HistoryEntry[];
  currentSched: ScheduleState;
  startUid: number;
  commonLeaves?: CommonLeave[];
}): GenerateScheduleResult {
  const {
    fromDate,
    toDate,
    subject,
    selectedRoutes,
    schools,
    trainers,
    history,
    currentSched,
    startUid,
    commonLeaves = [],
  } = params;
  const entries: ScheduleEntry[] = [];
  const warns: string[] = [];
  let uid = startUid;
  let vc = 1;

  const routes = getUniqueRoutes(schools).filter((r) => selectedRoutes.includes(r));
  const isLeaveDay = (iso: string) => commonLeaves.some((l) => l.fromDate <= iso && iso <= l.toDate);
  const days: string[] = [];
  for (let d = parseIsoDate(fromDate); toIsoDate(d) <= toDate; d = addDays(d, 1)) {
    const iso = toIsoDate(d);
    if (d.getDay() !== 0 && !isLeaveDay(iso)) days.push(iso);
  }

  const cursor: Record<number, number> = {};
  trainers.forEach((t) => {
    cursor[t.id] = 0;
  });

  const placeRouteForTrainer = (trainer: Trainer, route: string, c0: number, existing: ScheduleEntry[]) => {
    const plan: ScheduleEntry[] = [];
    const missed: string[] = [];
    let c = c0;

    for (const s of schools.filter((x) => x.route === route)) {
      const perDay = Math.max(1, s.ses.length);
      const total = s.total || perDay;
      const partsCount = Math.ceil(total / perDay);
      const vid = `v${vc++}`;
      let ok = false;

      for (let i = c; i + partsCount <= days.length && !ok; i++) {
        const got: ScheduleEntry[] = [];
        for (let k = 0; k < partsCount; k++) {
          if (k > 0 && diffDays(days[i + k], days[i + k - 1]) > 2) break;
          const candidate: ScheduleEntry = {
            id: 0,
            vid,
            part: k + 1,
            parts: partsCount,
            school: s.id,
            route,
            subject,
            sessions: Math.min(perDay, total - k * perDay),
            date: days[i + k],
            trainer: trainer.id,
          };
          if (
            validateEntryPlacement(
              candidate,
              candidate.date,
              trainer.id,
              null,
              existing.concat(plan, got),
              schools,
              trainers,
              history,
              commonLeaves
            )
          ) {
            break;
          }
          got.push(candidate);
        }
        if (got.length === partsCount) {
          plan.push(...got);
          c = i + partsCount;
          ok = true;
        }
      }
      if (!ok) missed.push(s.name);
    }

    return { plan, missed, end: c };
  };

  for (let cycle = 0; cycle < 8; cycle++) {
    let anyPlaced = false;
    for (const r of routes) {
      let best: { trainer: Trainer; placement: ReturnType<typeof placeRouteForTrainer> } | null = null;
      const eligible = trainers.filter(
        (t) => t.subjects.includes(subject) && (!t.rts || t.rts.length === 0 || t.rts.includes(r))
      );

      for (const t of eligible) {
        const placement = placeRouteForTrainer(t, r, cursor[t.id], entries);
        if (
          placement.plan.length > 0 &&
          (!best ||
            placement.plan.length > best.placement.plan.length ||
            (placement.plan.length === best.placement.plan.length && placement.end < best.placement.end))
        ) {
          best = { trainer: t, placement };
        }
      }

      if (best) {
        best.placement.plan.forEach((e) => {
          e.id = uid++;
          entries.push(e);
        });
        cursor[best.trainer.id] = best.placement.end;
        anyPlaced = true;
        if (cycle === 0) {
          best.placement.missed.forEach((m) => warns.push(`${m} could not be fitted before ${formatDisplayDate(toDate)}`));
        }
      } else if (cycle === 0) {
        const hasSubjectTrainer = trainers.some((t) => t.subjects.includes(subject));
        warns.push(
          `${r}: ${hasSubjectTrainer ? 'no free dates in the chosen period' : `no trainer has subject ${subject}`}`
        );
      }
    }
    if (!anyPlaced) break;
  }

  entries.sort((a, b) => a.date.localeCompare(b.date));
  const archivedToAppend = currentSched.pub ? [...currentSched.entries] : [];

  return {
    entries,
    appr: buildApprovals(entries, trainers),
    warns,
    nextUid: uid,
    archivedToAppend,
  };
}

export function isEntryCompleted(e: ScheduleEntry, today: string): boolean {
  return e.status === 'done' || (!e.status && e.date < today);
}

export function getEntryStatusLabel(e: ScheduleEntry, today: string): 'Cancelled' | 'Completed' | 'Upcoming' {
  if (e.status === 'cancel') return 'Cancelled';
  return isEntryCompleted(e, today) ? 'Completed' : 'Upcoming';
}

export function matchesScheduleFilters(e: ScheduleEntry, fl: ScheduleFilters): boolean {
  return (
    (!fl.s.length || fl.s.includes(String(e.school))) &&
    (!fl.t.length || fl.t.includes(String(e.trainer))) &&
    (!fl.j.length || fl.j.includes(e.subject)) &&
    (!fl.r.length || fl.r.includes(e.route)) &&
    (!fl.f || e.date >= fl.f) &&
    (!fl.e || e.date <= fl.e)
  );
}

export function matchesReportFilters(e: ScheduleEntry, fl: ReportFilters): boolean {
  return (
    (!fl.s.length || fl.s.includes(String(e.school))) &&
    (!fl.t.length || fl.t.includes(String(e.trainer))) &&
    (!fl.j.length || fl.j.includes(e.subject)) &&
    (!fl.f || e.date >= fl.f) &&
    (!fl.e || e.date <= fl.e)
  );
}

export interface TrainerMonthlyRow {
  trainer: Trainer;
  doneCount: number;
  doneSessions: number;
  upcomingSessions: number;
  cancelledCount: number;
  amount: number;
}

export function computeMonthlyReport(
  allEntries: ScheduleEntry[],
  trainers: Trainer[],
  monthKey: string,
  trainerIdFilter: string,
  today: string
): { rows: TrainerMonthlyRow[]; totalSessions: number; totalAmount: number } {
  const inMonth = allEntries.filter((e) => e.date.slice(0, 7) === monthKey);
  const targetTrainers = trainerIdFilter ? trainers.filter((t) => t.id === Number(trainerIdFilter)) : trainers;

  const rows: TrainerMonthlyRow[] = targetTrainers.map((t) => {
    const active = inMonth.filter((e) => e.trainer === t.id && e.status !== 'cancel');
    const done = active.filter((e) => isEntryCompleted(e, today));
    const doneSessions = done.reduce((acc, e) => acc + e.sessions, 0);
    const upcomingSessions = active
      .filter((e) => !isEntryCompleted(e, today))
      .reduce((acc, e) => acc + e.sessions, 0);
    const cancelledCount = inMonth.filter((e) => e.trainer === t.id && e.status === 'cancel').length;
    const amount = t.pt === 'salary' ? Number(t.amt) || 0 : doneSessions * (Number(t.amt) || 0);

    return {
      trainer: t,
      doneCount: done.length,
      doneSessions,
      upcomingSessions,
      cancelledCount,
      amount,
    };
  });

  const totalSessions = rows.reduce((acc, r) => acc + r.doneSessions, 0);
  const totalAmount = rows.reduce((acc, r) => acc + r.amount, 0);

  return { rows, totalSessions, totalAmount };
}

export function buildReportRows(
  kind: ReportKind,
  allEntries: ScheduleEntry[],
  schools: School[],
  trainers: Trainer[],
  filters: ReportFilters,
  today: string,
  subjectsList: SubjectCode[] = SUBJECTS
): (string | number)[][] {
  const filtered = allEntries.filter((e) => matchesReportFilters(e, filters));
  const active = filtered.filter((e) => e.status !== 'cancel');
  const filteredSchools = schools.filter((s) => !filters.s.length || filters.s.includes(String(s.id)));
  const filteredTrainers = trainers.filter((t) => !filters.t.length || filters.t.includes(String(t.id)));

  if (kind === 'school') {
    return [
      ['School', 'Cluster Name', 'Mode', 'Trainings', 'Completed', 'Cancelled', 'Not yet done', 'Subjects', 'Last training'],
      ...filteredSchools.map((s) => {
        const q = active.filter((e) => e.school === s.id);
        const subjects = [...new Set(q.map((e) => e.subject))].sort().join(' ');
        const cancelled = filtered.filter((e) => e.school === s.id && e.status === 'cancel').length;
        const done = q.filter((e) => isEntryCompleted(e, today)).length;
        return [
          s.name,
          s.route,
          s.mode === 'online' ? 'Online' : 'Offline',
          q.length,
          done,
          cancelled,
          q.length - done,
          subjects || '-',
          q.length ? formatDisplayDate(q[q.length - 1].date) : '-',
        ];
      }),
    ];
  }

  if (kind === 'trainer') {
    return [
      ['Trainer', 'Trainings', 'Sessions', 'Completed', 'Cancelled', 'Not yet done', 'Schools covered', 'Subjects'],
      ...filteredTrainers.map((t) => {
        const q = active.filter((e) => e.trainer === t.id);
        const done = q.filter((e) => isEntryCompleted(e, today)).length;
        const cancelled = filtered.filter((e) => e.trainer === t.id && e.status === 'cancel').length;
        const schoolsCovered = new Set(q.map((e) => e.school)).size;
        const subjects = [...new Set(q.map((e) => e.subject))].sort().join(' ');
        return [
          t.name,
          q.length,
          q.reduce((acc, e) => acc + e.sessions, 0),
          done,
          cancelled,
          q.length - done,
          schoolsCovered,
          subjects || '-',
        ];
      }),
    ];
  }

  if (kind === 'subject') {
    const allSubjects = [...new Set([...subjectsList, ...active.map((e) => e.subject)])];
    return [
      ['Subject', 'Schools covered', 'Schools remaining', 'Remaining schools'],
      ...allSubjects.filter((j) => !filters.j.length || filters.j.includes(j)).map((j) => {
        const coveredIds = [...new Set(active.filter((e) => e.subject === j).map((e) => e.school))];
        const remaining = filteredSchools.filter((s) => !coveredIds.includes(s.id));
        return [
          j,
          `${coveredIds.length} of ${filteredSchools.length}`,
          remaining.length,
          remaining.map((s) => s.name).join('; ') || '-',
        ];
      }),
    ];
  }

  return [
    ['Date', 'Day', 'Trainer', 'School', 'Cluster Name', 'Subject', 'Sessions', 'Status', 'Cancel reason'],
    ...filtered.map((e) => [
      formatDisplayDate(e.date),
      DAY_NAMES[parseIsoDate(e.date).getDay()],
      getTrainerName(trainers, e.trainer),
      getSchoolName(schools, e.school),
      e.route,
      e.subject,
      e.sessions,
      getEntryStatusLabel(e, today),
      e.reason || '',
    ]),
  ];
}

export function formatCsvRows(tableRows: (string | number)[][]): string {
  const escapeCell = (cell: string | number) => `"${String(cell).replace(/"/g, '""')}"`;
  return tableRows.map((row) => row.map(escapeCell).join(',')).join('\n');
}
