import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApprovalView } from './components/ApprovalView';
import { DashboardView } from './components/DashboardView';
import { PortalLoginView } from './components/PortalLoginView';
import { ReportsView } from './components/ReportsView';
import { ScheduleView } from './components/ScheduleView';
import { SchoolPortalView } from './components/SchoolPortalView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { TrainerPortalView } from './components/TrainerPortalView';
import { YearsView } from './components/YearsView';
import { DEFAULT_SUBJECTS, getDefaultDateRange, loadPersistedState, savePersistedState } from './data/seed';
import type {
  AuthSession,
  CommonLeave,
  HistoryEntry,
  ScheduleEntry,
  ScheduleState,
  ScheduleWorkspaceTab,
  School,
  SettingsTabId,
  SubjectCode,
  TabId,
  Trainer,
} from './types/scheduler';
import { loadAuthSession, saveAuthSession } from './utils/auth';
import { formatDisplayDate, getTodayIso } from './utils/dates';
import {
  applyEntryApprovals,
  clearEntryApprovalDecisions,
  computeApprovalOverview,
  publishSchedule,
  syncApprovalItemsFromEntries,
} from './utils/approvals';
import { computeSchoolApprovalOverview } from './utils/schoolPortal';
import {
  generateSchedule,
  getTrainerName,
  isEntryPublished,
  validateEntryPlacement,
} from './utils/scheduler';

export default function App() {
  const initial = useMemo(() => loadPersistedState(), []);
  const defaultRange = useMemo(() => getDefaultDateRange(), []);
  const today = useMemo(() => getTodayIso(), []);

  const [schools, setSchools] = useState<School[]>(initial.S);
  const [trainers, setTrainers] = useState<Trainer[]>(initial.T);
  const [clusters, setClusters] = useState<string[]>(initial.C);
  const [subjects, setSubjects] = useState<SubjectCode[]>(initial.SUB ?? DEFAULT_SUBJECTS);
  const [commonLeaves, setCommonLeaves] = useState<CommonLeave[]>(initial.LV ?? []);
  const [sched, setSched] = useState<ScheduleState>(initial.sched);
  const [history, setHistory] = useState<HistoryEntry[]>(initial.H);
  const [archived, setArchived] = useState<ScheduleEntry[]>(initial.ARC);
  const [uid, setUid] = useState<number>(initial.uid);

  const [tab, setTab] = useState<TabId>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'dash';
    }
    return 'year';
  });
  const [session, setSession] = useState<AuthSession>(() => loadAuthSession(initial.T, initial.S));
  const [scheduleWorkspaceTab, setScheduleWorkspaceTab] = useState<ScheduleWorkspaceTab>('planner');
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('schools');
  const [selectedYear, setSelectedYear] = useState<string>('2026-27');
  const [warns, setWarns] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>('');

  useEffect(() => {
    saveAuthSession(session);
  }, [session]);

  const handleSidebarSelectTab = useCallback((nextTab: TabId) => {
    if (nextTab === 'new') {
      setScheduleWorkspaceTab('planner');
    }
    setTab(nextTab);
  }, []);

  const handleNavigate = useCallback((nextTab: TabId, nextSettingsTab?: SettingsTabId) => {
    if (nextSettingsTab) {
      setScheduleWorkspaceTab('settings');
      setSettingsTab(nextSettingsTab);
    } else if (nextTab === 'new') {
      setScheduleWorkspaceTab('planner');
    }
    setTab(nextTab);
  }, []);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('zq_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('zq_theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('zq_theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    savePersistedState({
      S: schools,
      T: trainers,
      C: clusters,
      SUB: subjects,
      LV: commonLeaves,
      sched,
      uid,
      H: history,
      ARC: archived,
    });
  }, [schools, trainers, clusters, subjects, commonLeaves, sched, uid, history, archived]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(''), 3800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const syncRowChangePreservingSiblings = useCallback(
    (nextEntries: ScheduleEntry[], prevSched: ScheduleState, resetEntryIds: number[] = []): ScheduleState => {
      const resetSet = new Set(resetEntryIds);
      const updatedEntries =
        resetSet.size > 0
          ? nextEntries.map((entry) =>
              resetSet.has(entry.id) ? clearEntryApprovalDecisions([entry])[0] : entry
            )
          : nextEntries;
      const allPublished =
        updatedEntries.length > 0 && updatedEntries.every((entry) => Boolean(entry.pub));
      return {
        ...prevSched,
        entries: updatedEntries,
        appr: syncApprovalItemsFromEntries(updatedEntries, prevSched.appr, trainers, schools),
        pub: allPublished ? prevSched.pub ?? new Date().toLocaleString('en-IN') : null,
      };
    },
    [schools, trainers]
  );

  // School actions
  const handleSaveSchool = (updated: School) => {
    setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    showToast(`${updated.name} saved`);
  };

  const handleCopySchoolToAll = (source: School) => {
    setSchools((prev) =>
      prev.map((s) =>
        s.id === source.id
          ? source
          : {
              ...s,
              cls: [...source.cls],
              total: source.total,
              ses: source.ses.map((q) => ({ ...q, c: [...q.c] })),
            }
      )
    );
    showToast(`Saved and copied classes & sessions to all ${schools.length} schools`);
  };

  const handleImportSchools = (nextSchools: School[], message: string) => {
    setSchools(nextSchools);
    showToast(message);
  };

  // Trainer actions
  const handleSaveTrainer = (updated: Trainer) => {
    setTrainers((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast(`${updated.name} saved`);
  };

  const handleImportTrainers = (nextTrainers: Trainer[], message: string) => {
    setTrainers(nextTrainers);
    showToast(message);
  };

  // Cluster actions
  const handleAddCluster = (name: string): boolean => {
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (!trimmed) return false;
    if (clusters.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`"${trimmed}" already exists`);
      return false;
    }
    setClusters((prev) => [...prev, trimmed]);
    showToast(`Cluster "${trimmed}" added`);
    return true;
  };

  const handleEditCluster = (oldName: string, newName: string): boolean => {
    const trimmed = newName.trim().replace(/\s+/g, ' ');
    if (!trimmed) return false;
    if (trimmed !== oldName && clusters.some((c) => c !== oldName && c.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`"${trimmed}" already exists`);
      return false;
    }
    setClusters((prev) => prev.map((c) => (c === oldName ? trimmed : c)));
    setSchools((prev) => prev.map((s) => (s.route === oldName ? { ...s, route: trimmed } : s)));
    setTrainers((prev) =>
      prev.map((t) => ({
        ...t,
        rts: t.rts.map((r) => (r === oldName ? trimmed : r)),
      }))
    );
    setSched((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => (e.route === oldName ? { ...e, route: trimmed } : e)),
    }));
    setArchived((prev) => prev.map((e) => (e.route === oldName ? { ...e, route: trimmed } : e)));
    showToast(`Cluster "${oldName}" renamed to "${trimmed}"`);
    return true;
  };

  const handleRemoveCluster = (name: string) => {
    setClusters((prev) => prev.filter((c) => c !== name));
    setTrainers((prev) => prev.map((t) => ({ ...t, rts: t.rts.filter((r) => r !== name) })));
    showToast(`Cluster "${name}" removed`);
  };

  // Subject actions
  const handleAddSubject = (name: string): boolean => {
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (!trimmed) return false;
    if (subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`"${trimmed}" already exists`);
      return false;
    }
    setSubjects((prev) => [...prev, trimmed]);
    showToast(`Subject "${trimmed}" added`);
    return true;
  };

  const handleEditSubject = (oldName: string, newName: string): boolean => {
    const trimmed = newName.trim().replace(/\s+/g, ' ');
    if (!trimmed) return false;
    if (trimmed !== oldName && subjects.some((s) => s !== oldName && s.toLowerCase() === trimmed.toLowerCase())) {
      showToast(`"${trimmed}" already exists`);
      return false;
    }
    setSubjects((prev) => prev.map((s) => (s === oldName ? trimmed : s)));
    setTrainers((prev) =>
      prev.map((t) => ({
        ...t,
        subjects: t.subjects.map((s) => (s === oldName ? trimmed : s)),
      }))
    );
    setSched((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => (e.subject === oldName ? { ...e, subject: trimmed } : e)),
    }));
    setArchived((prev) => prev.map((e) => (e.subject === oldName ? { ...e, subject: trimmed } : e)));
    setHistory((prev) => prev.map((h) => (h.subject === oldName ? { ...h, subject: trimmed } : h)));
    showToast(`Subject "${oldName}" renamed to "${trimmed}"`);
    return true;
  };

  const handleRemoveSubject = (name: string) => {
    setSubjects((prev) => prev.filter((s) => s !== name));
    setTrainers((prev) => prev.map((t) => ({ ...t, subjects: t.subjects.filter((s) => s !== name) })));
    showToast(`Subject "${name}" removed`);
  };

  // Common Leave actions
  const formatLeaveRangeLabel = (fromDate: string, toDate: string) =>
    fromDate === toDate
      ? formatDisplayDate(fromDate)
      : `${formatDisplayDate(fromDate)} – ${formatDisplayDate(toDate)}`;

  const handleAddCommonLeave = (fromDate: string, toDate: string, reason: string): boolean => {
    const cleanFrom = fromDate.trim();
    const cleanTo = toDate.trim() || cleanFrom;
    const cleanReason = reason.trim().replace(/\s+/g, ' ');
    if (!cleanFrom || cleanTo < cleanFrom) return false;
    const overlap = commonLeaves.find((l) => l.fromDate <= cleanTo && cleanFrom <= l.toDate);
    if (overlap) {
      showToast(`Overlaps with Common Leave (${formatLeaveRangeLabel(overlap.fromDate, overlap.toDate)})`);
      return false;
    }
    const nextLeave: CommonLeave = {
      id: `lv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fromDate: cleanFrom,
      toDate: cleanTo,
      reason: cleanReason,
    };
    setCommonLeaves((prev) =>
      [...prev, nextLeave].sort((a, b) => a.fromDate.localeCompare(b.fromDate) || a.toDate.localeCompare(b.toDate))
    );
    showToast(`Common leave added (${formatLeaveRangeLabel(cleanFrom, cleanTo)})`);
    return true;
  };

  const handleEditCommonLeave = (id: string, fromDate: string, toDate: string, reason: string): boolean => {
    const cleanFrom = fromDate.trim();
    const cleanTo = toDate.trim() || cleanFrom;
    const cleanReason = reason.trim().replace(/\s+/g, ' ');
    if (!cleanFrom || cleanTo < cleanFrom) return false;
    const overlap = commonLeaves.find((l) => l.id !== id && l.fromDate <= cleanTo && cleanFrom <= l.toDate);
    if (overlap) {
      showToast(`Overlaps with Common Leave (${formatLeaveRangeLabel(overlap.fromDate, overlap.toDate)})`);
      return false;
    }
    setCommonLeaves((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, fromDate: cleanFrom, toDate: cleanTo, reason: cleanReason } : l))
        .sort((a, b) => a.fromDate.localeCompare(b.fromDate) || a.toDate.localeCompare(b.toDate))
    );
    showToast(`Common leave updated (${formatLeaveRangeLabel(cleanFrom, cleanTo)})`);
    return true;
  };

  const handleRemoveCommonLeave = (id: string) => {
    const target = commonLeaves.find((l) => l.id === id);
    setCommonLeaves((prev) => prev.filter((l) => l.id !== id));
    showToast(
      target
        ? `Common leave removed (${formatLeaveRangeLabel(target.fromDate, target.toDate)})`
        : 'Common leave removed'
    );
  };

  // Schedule actions
  const handleGenerate = ({
    fromDate,
    toDate,
    subject,
    routes,
  }: {
    fromDate: string;
    toDate: string;
    subject: SubjectCode;
    routes: string[];
  }): boolean => {
    if (!fromDate || !toDate || fromDate > toDate || routes.length === 0) {
      showToast('Choose a valid date range and at least one cluster.');
      return false;
    }

    const res = generateSchedule({
      fromDate,
      toDate,
      subject,
      selectedRoutes: routes,
      schools,
      trainers,
      history,
      currentSched: sched,
      startUid: uid,
      commonLeaves,
    });

    if (res.archivedToAppend.length > 0) {
      setArchived((prev) => [...prev, ...res.archivedToAppend]);
    }
    setSched({ entries: res.entries, appr: res.appr });
    setUid(res.nextUid);
    setWarns(res.warns);
    showToast(`${res.entries.length} trainings scheduled`);
    return res.entries.length > 0;
  };

  const handleDeleteAll = () => {
    if (sched.pub) {
      setHistory((prev) =>
        prev.filter(
          (h) => !sched.entries.some((e) => e.school === h.school && e.trainer === h.trainer && e.date === h.date)
        )
      );
    }
    setSched({ entries: [], appr: [] });
    setWarns([]);
    showToast('Schedule deleted');
  };

  const handleAddManual = ({
    schoolId,
    date,
    subject,
    trainerId,
  }: {
    schoolId: number;
    date: string;
    subject: SubjectCode;
    trainerId: number;
  }): boolean => {
    const school = schools.find((s) => s.id === schoolId);
    if (!school || !date) {
      showToast('Choose a valid school and date.');
      return false;
    }
    const candidate: ScheduleEntry = {
      id: uid,
      vid: `m${uid + 1}`,
      part: 1,
      parts: 1,
      school: school.id,
      route: school.route,
      subject,
      sessions: Math.max(1, school.ses.length),
      date,
      trainer: trainerId,
    };
    const conflict = validateEntryPlacement(
      candidate,
      date,
      trainerId,
      null,
      sched.entries,
      schools,
      trainers,
      history,
      commonLeaves
    );
    if (conflict) {
      showToast(conflict);
      return false;
    }

    const nextEntries = [...sched.entries, candidate].sort((a, b) => a.date.localeCompare(b.date));
    setUid((u) => u + 1);
    setSched((prev) => syncRowChangePreservingSiblings(nextEntries, prev));
    showToast('Training added');
    return true;
  };

  const handleSaveRow = (id: number, newDate: string, newTrainerId: number): boolean => {
    const target = sched.entries.find((e) => e.id === id);
    if (!target) return false;

    const conflict = validateEntryPlacement(
      target,
      newDate,
      newTrainerId,
      id,
      sched.entries,
      schools,
      trainers,
      history,
      commonLeaves
    );
    if (conflict) {
      showToast(conflict);
      return false;
    }

    const wasPublished = isEntryPublished(target, sched);
    if (wasPublished) {
      setHistory((prev) =>
        prev.map((h) =>
          h.school === target.school && h.trainer === target.trainer && h.date === target.date
            ? { school: target.school, trainer: newTrainerId, date: newDate, subject: target.subject }
            : h
        )
      );
    }

    const nextEntries = sched.entries
      .map((e) => (e.id === id ? { ...e, date: newDate, trainer: newTrainerId } : e))
      .sort((a, b) => a.date.localeCompare(b.date));
    setSched((prev) => syncRowChangePreservingSiblings(nextEntries, prev, wasPublished ? [] : [id]));
    showToast('Saved');
    return true;
  };

  const handleDeleteRow = (id: number) => {
    const target = sched.entries.find((e) => e.id === id);
    if (target && isEntryPublished(target, sched)) {
      setHistory((prev) =>
        prev.filter((h) => !(h.school === target.school && h.trainer === target.trainer && h.date === target.date))
      );
    }
    const nextEntries = sched.entries.filter((e) => e.id !== id);
    setSched((prev) => syncRowChangePreservingSiblings(nextEntries, prev));
    showToast('Training deleted');
  };

  const handleMarkDone = (id: number) => {
    const updateStatus = (list: ScheduleEntry[]) =>
      list.map((e) => (e.id === id ? { ...e, status: 'done' as const } : e));
    setSched((prev) => ({ ...prev, entries: updateStatus(prev.entries) }));
    setArchived((prev) => updateStatus(prev));
    showToast('Marked as completed');
  };

  const handleCancelEntry = (id: number, reason: string): boolean => {
    const trimmed = reason.trim();
    if (!trimmed) {
      showToast('Write the reason for cancelling.');
      return false;
    }
    const entry = [...archived, ...sched.entries].find((e) => e.id === id);
    if (entry) {
      setHistory((prev) =>
        prev.filter((h) => !(h.school === entry.school && h.trainer === entry.trainer && h.date === entry.date))
      );
    }
    const markCancel = (list: ScheduleEntry[]) =>
      list.map((e) => (e.id === id ? { ...e, status: 'cancel' as const, reason: trimmed, cdate: today } : e));
    setSched((prev) => ({ ...prev, entries: markCancel(prev.entries) }));
    setArchived((prev) => markCancel(prev));
    showToast('Training cancelled');
    return true;
  };

  const handleUndoStatus = (id: number) => {
    const entry = [...archived, ...sched.entries].find((e) => e.id === id);
    if (entry && entry.status === 'cancel' && isEntryPublished(entry, sched)) {
      const existsInH = history.some(
        (h) => h.school === entry.school && h.trainer === entry.trainer && h.date === entry.date
      );
      if (!existsInH) {
        setHistory((prev) => [
          ...prev,
          { school: entry.school, trainer: entry.trainer, date: entry.date, subject: entry.subject },
        ]);
      }
    }
    const clearStatus = (list: ScheduleEntry[]) =>
      list.map((e) => {
        if (e.id !== id) return e;
        const copy = { ...e };
        delete copy.status;
        delete copy.reason;
        delete copy.cdate;
        return copy;
      });
    setSched((prev) => ({ ...prev, entries: clearStatus(prev.entries) }));
    setArchived((prev) => clearStatus(prev));
    showToast('Status restored');
  };

  const handleDragMoveDate = (id: number, targetDate: string) => {
    const entry = sched.entries.find((e) => e.id === id);
    if (!entry) return;
    const conflict = validateEntryPlacement(
      entry,
      targetDate,
      entry.trainer,
      id,
      sched.entries,
      schools,
      trainers,
      history,
      commonLeaves
    );
    if (conflict) {
      showToast(conflict);
      return;
    }
    const nextEntries = sched.entries
      .map((e) => (e.id === id ? { ...e, date: targetDate } : e))
      .sort((a, b) => a.date.localeCompare(b.date));
    setSched((prev) => syncRowChangePreservingSiblings(nextEntries, prev, isEntryPublished(entry, prev) ? [] : [id]));
    showToast('Training rescheduled');
  };

  const handleDragSwapRouteTrainers = (sourceId: number, targetId: number) => {
    const a = sched.entries.find((e) => e.id === sourceId);
    const b = sched.entries.find((e) => e.id === targetId);
    if (!a || !b) return;

    if (a.route === b.route) {
      showToast('Both rows are in the same cluster. Drag onto a row of a different cluster to swap.');
      return;
    }
    if (a.trainer === b.trainer) {
      showToast('Both clusters already have the same trainer.');
      return;
    }

    const sim = sched.entries.map((e) =>
      e.route === a.route ? { ...e, trainer: b.trainer } : e.route === b.route ? { ...e, trainer: a.trainer } : e
    );

    for (const z of sim) {
      if (z.route !== a.route && z.route !== b.route) continue;
      const t = trainers.find((tr) => tr.id === z.trainer);
      if (t && !t.subjects.includes(z.subject)) {
        showToast(`${getTrainerName(trainers, z.trainer)} does not teach ${z.subject}`);
        return;
      }
      const conflict = validateEntryPlacement(
        z,
        z.date,
        z.trainer,
        z.id,
        sim,
        schools,
        trainers,
        history,
        commonLeaves
      );
      if (conflict) {
        showToast(conflict);
        return;
      }
    }

    const affectedIds = sim
      .filter((z) => (z.route === a.route || z.route === b.route) && !isEntryPublished(z, sched))
      .map((z) => z.id);
    setSched((prev) => syncRowChangePreservingSiblings(sim, prev, affectedIds));
    showToast('Trainers swapped between the two clusters.');
  };

  // Approval actions
  const handleForward = (stage: 'tr' | 'ao' | 'pub', entryIds?: number[]) => {
    const timestamp = new Date().toLocaleString('en-IN');
    if (stage === 'tr') {
      setSched((prev) => ({ ...prev, fw: { ...(prev.fw ?? {}), tr: timestamp } }));
      showToast('Forwarded to trainers');
    } else if (stage === 'ao') {
      const overview = computeApprovalOverview(sched, schools, trainers);
      if (!overview.anyTrainerApprovedClasses) {
        showToast('At least one trainer must approve a class before forwarding to Schools.');
        return;
      }
      setSched((prev) => ({ ...prev, fw: { ...(prev.fw ?? {}), ao: timestamp } }));
      showToast('Forwarded to Schools');
    } else if (stage === 'pub') {
      const res = publishSchedule({ sched, schools, trainers, timestamp, entryIds });
      if (res.error) {
        showToast(res.error);
        return;
      }
      setSched(res.nextSched);
      if (res.newHistoryEntries.length > 0) {
        setHistory((prev) => [...prev, ...res.newHistoryEntries]);
      }
      showToast(`${res.publishedNowCount} School-approved class${res.publishedNowCount === 1 ? '' : 'es'} published`);
    }
  };

  const handleEntryApprovalDecision = (
    entryIds: number[],
    stage: 'tr' | 'ao',
    decision: 'Approved' | 'Rejected',
    remarks: string
  ): boolean => {
    const timestamp = new Date().toLocaleString('en-IN');
    const res = applyEntryApprovals({
      sched,
      trainers,
      schools,
      entryIds,
      stage,
      decision,
      remarks,
      timestamp,
    });
    if (res.error) {
      showToast(res.error);
      return false;
    }
    setSched(res.nextSched);
    return true;
  };

  const handlePortalLoginSuccess = (nextSession: AuthSession) => {
    setSession(nextSession);
    if (nextSession.role === 'school') {
      const name = schools.find((s) => s.id === nextSession.schoolId)?.name ?? 'School';
      showToast(`Signed in as ${name}`);
      setTab('app');
    } else if (nextSession.role === 'trainer') {
      const name = trainers.find((t) => t.id === nextSession.trainerId)?.name ?? 'Trainer';
      showToast(`Signed in as ${name}`);
      setTab('app');
    } else {
      showToast('Signed in as HQ Admin');
      setTab('app');
    }
  };

  const allEntries = useMemo(() => [...archived, ...sched.entries], [archived, sched.entries]);
  const approvalOverview = useMemo(
    () => computeApprovalOverview(sched, schools, trainers),
    [sched, schools, trainers]
  );
  const activeTrainerName =
    session.role === 'trainer' && session.trainerId
      ? trainers.find((t) => t.id === session.trainerId)?.name
      : undefined;
  const activeSchoolName =
    session.role === 'school' && session.schoolId
      ? schools.find((s) => s.id === session.schoolId)?.name
      : undefined;
  const sidebarPendingCount =
    session.role === 'trainer'
      ? (approvalOverview.trainerSummaries.find((s) => s.trainerId === session.trainerId)?.trainerPendingCount ?? 0)
      : session.role === 'school'
        ? computeSchoolApprovalOverview({
            schoolId: session.schoolId ?? schools[0]?.id ?? 1,
            sched,
            schools,
            trainers,
          }).pendingSchoolReviewCount
        : approvalOverview.readyToPublishCount > 0
          ? approvalOverview.readyToPublishCount
          : sched.appr.filter((a) => a.k !== 'fin' && a.st === 'Pending').length;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-zinc-900 dark:bg-[#090C10] dark:text-zinc-100">
      <Sidebar
        activeTab={tab}
        selectedYear={selectedYear}
        session={session}
        trainerName={activeTrainerName}
        schoolName={activeSchoolName}
        pendingApprovalsCount={sidebarPendingCount}
        mobileOpen={mobileMenuOpen}
        onSelectTab={handleSidebarSelectTab}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-[248px]">
        <TopBar
          activeTab={tab}
          scheduleTab={tab === 'new' ? scheduleWorkspaceTab : undefined}
          settingsTab={tab === 'new' && scheduleWorkspaceTab === 'settings' ? settingsTab : undefined}
          selectedYear={selectedYear}
          session={session}
          trainerName={activeTrainerName}
          schoolName={activeSchoolName}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenPortalLogin={() => setTab('portal')}
        />

        <main className="mx-auto max-w-[1260px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {tab === 'portal' ? (
            <PortalLoginView
              currentSession={session}
              trainers={trainers}
              schools={schools}
              sched={sched}
              onLoginSuccess={handlePortalLoginSuccess}
              onCancel={() => setTab(session.role === 'admin' ? 'dash' : 'app')}
            />
          ) : session.role === 'school' ? (
            <SchoolPortalView
              schoolId={session.schoolId ?? schools[0]?.id ?? 1}
              schools={schools}
              trainers={trainers}
              sched={sched}
              archived={archived}
              today={today}
              onDecideEntries={handleEntryApprovalDecision}
              onSwitchAccount={() => setTab('portal')}
            />
          ) : session.role === 'trainer' ? (
            <TrainerPortalView
              trainerId={session.trainerId ?? trainers[0]?.id ?? 1}
              sched={sched}
              schools={schools}
              trainers={trainers}
              onDecideEntries={handleEntryApprovalDecision}
              onSwitchAccount={() => setTab('portal')}
            />
          ) : (
            <>
              {tab === 'year' && (
                <YearsView
                  selectedYear={selectedYear}
                  onSelectYear={(yr) => {
                    setSelectedYear(yr);
                    setTab('dash');
                  }}
                />
              )}

              {tab === 'dash' && (
                <DashboardView
                  schools={schools}
                  trainers={trainers}
                  sched={sched}
                  today={today}
                  onNavigate={handleNavigate}
                />
              )}

              {tab === 'new' && (
                <ScheduleView
                  schools={schools}
                  trainers={trainers}
                  clusters={clusters}
                  subjects={subjects}
                  commonLeaves={commonLeaves}
                  sched={sched}
                  archived={archived}
                  today={today}
                  defaultFrom={defaultRange.from}
                  defaultTo={defaultRange.to}
                  warns={warns}
                  workspaceTab={scheduleWorkspaceTab}
                  settingsSubTab={settingsTab}
                  onChangeWorkspaceTab={setScheduleWorkspaceTab}
                  onChangeSettingsSubTab={setSettingsTab}
                  onSaveSchool={handleSaveSchool}
                  onCopyToAllSchools={handleCopySchoolToAll}
                  onImportSchools={handleImportSchools}
                  onSaveTrainer={handleSaveTrainer}
                  onImportTrainers={handleImportTrainers}
                  onAddCluster={handleAddCluster}
                  onEditCluster={handleEditCluster}
                  onRemoveCluster={handleRemoveCluster}
                  onAddSubject={handleAddSubject}
                  onEditSubject={handleEditSubject}
                  onRemoveSubject={handleRemoveSubject}
                  onAddCommonLeave={handleAddCommonLeave}
                  onEditCommonLeave={handleEditCommonLeave}
                  onRemoveCommonLeave={handleRemoveCommonLeave}
                  onGenerate={handleGenerate}
                  onDeleteAll={handleDeleteAll}
                  onAddManual={handleAddManual}
                  onSaveRow={handleSaveRow}
                  onDeleteRow={handleDeleteRow}
                  onMarkDone={handleMarkDone}
                  onCancelEntry={handleCancelEntry}
                  onUndoStatus={handleUndoStatus}
                  onDragMoveDate={handleDragMoveDate}
                  onDragSwapRouteTrainers={handleDragSwapRouteTrainers}
                  onPublishSchedule={() => handleForward('pub')}
                  onForward={handleForward}
                  onPublishEntries={(entryIds) => handleForward('pub', entryIds)}
                  onNavigate={setTab}
                  onOpenApprovals={() => setScheduleWorkspaceTab('approval')}
                />
              )}

              {tab === 'app' && (
                <ApprovalView
                  sched={sched}
                  schools={schools}
                  trainers={trainers}
                  onForward={handleForward}
                  onPublishEntries={(entryIds) => handleForward('pub', entryIds)}
                  onNavigate={setTab}
                />
              )}

              {tab === 'rep' && (
                <ReportsView
                  schools={schools}
                  trainers={trainers}
                  subjects={subjects}
                  allEntries={allEntries}
                  today={today}
                  onNavigate={setTab}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Live status toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-6 z-50 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:border-zinc-200 dark:bg-white dark:text-zinc-950"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
