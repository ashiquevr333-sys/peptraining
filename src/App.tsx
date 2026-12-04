import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApprovalView } from './components/ApprovalView';
import { DashboardView } from './components/DashboardView';
import { ReportsView } from './components/ReportsView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { YearsView } from './components/YearsView';
import { DEFAULT_SUBJECTS, getDefaultDateRange, loadPersistedState, savePersistedState } from './data/seed';
import type {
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
import { getTodayIso } from './utils/dates';
import {
  applyEntryApprovals,
  clearEntryApprovalDecisions,
  computeApprovalOverview,
  publishSchedule,
} from './utils/approvals';
import {
  buildApprovals,
  generateSchedule,
  getTrainerName,
  isSchedulePublished,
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
  const [scheduleWorkspaceTab, setScheduleWorkspaceTab] = useState<ScheduleWorkspaceTab>('planner');
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('schools');
  const [selectedYear, setSelectedYear] = useState<string>('2026-27');
  const [warns, setWarns] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>('');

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
      sched,
      uid,
      H: history,
      ARC: archived,
    });
  }, [schools, trainers, clusters, subjects, sched, uid, history, archived]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(''), 3800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const resetApprovalsIfUnpublished = useCallback(
    (nextEntries: ScheduleEntry[], prevSched: ScheduleState): ScheduleState => {
      if (isSchedulePublished(prevSched)) {
        return { ...prevSched, entries: nextEntries };
      }
      const clearedEntries = clearEntryApprovalDecisions(nextEntries);
      return {
        entries: clearedEntries,
        appr: buildApprovals(clearedEntries, trainers),
        fw: undefined,
        pub: null,
      };
    },
    [trainers]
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
      history
    );
    if (conflict) {
      showToast(conflict);
      return false;
    }

    const nextEntries = [...sched.entries, candidate].sort((a, b) => a.date.localeCompare(b.date));
    setUid((u) => u + 1);
    setSched((prev) => resetApprovalsIfUnpublished(nextEntries, prev));
    if (isSchedulePublished(sched)) {
      setHistory((prev) => [...prev, { school: school.id, trainer: trainerId, date, subject }]);
    }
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
      history
    );
    if (conflict) {
      showToast(conflict);
      return false;
    }

    if (isSchedulePublished(sched)) {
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
    setSched((prev) => resetApprovalsIfUnpublished(nextEntries, prev));
    showToast('Saved');
    return true;
  };

  const handleDeleteRow = (id: number) => {
    const target = sched.entries.find((e) => e.id === id);
    if (target && isSchedulePublished(sched)) {
      setHistory((prev) =>
        prev.filter((h) => !(h.school === target.school && h.trainer === target.trainer && h.date === target.date))
      );
    }
    const nextEntries = sched.entries.filter((e) => e.id !== id);
    setSched((prev) => resetApprovalsIfUnpublished(nextEntries, prev));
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
    if (entry && entry.status === 'cancel' && isSchedulePublished(sched)) {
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
      history
    );
    if (conflict) {
      showToast(conflict);
      return;
    }
    const nextEntries = sched.entries
      .map((e) => (e.id === id ? { ...e, date: targetDate } : e))
      .sort((a, b) => a.date.localeCompare(b.date));
    setSched((prev) => resetApprovalsIfUnpublished(nextEntries, prev));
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
      const conflict = validateEntryPlacement(z, z.date, z.trainer, z.id, sim, schools, trainers, history);
      if (conflict) {
        showToast(conflict);
        return;
      }
    }

    setSched((prev) => resetApprovalsIfUnpublished(sim, prev));
    showToast('Trainers swapped between the two clusters.');
  };

  // Approval actions
  const handleForward = (stage: 'tr' | 'ao' | 'pub') => {
    const timestamp = new Date().toLocaleString('en-IN');
    if (stage === 'tr') {
      setSched((prev) => ({ ...prev, fw: { ...(prev.fw ?? {}), tr: timestamp } }));
      showToast('Forwarded to trainers');
    } else if (stage === 'ao') {
      const overview = computeApprovalOverview(sched, schools, trainers);
      if (!overview.anyTrainerApprovedClasses) {
        showToast('At least one trainer must approve a class before forwarding to AO.');
        return;
      }
      setSched((prev) => ({ ...prev, fw: { ...(prev.fw ?? {}), ao: timestamp } }));
      showToast('Forwarded to AO');
    } else if (stage === 'pub') {
      const res = publishSchedule({ sched, schools, trainers, timestamp });
      if (res.error) {
        showToast(res.error);
        return;
      }
      setSched(res.nextSched);
      if (res.newHistoryEntries.length > 0) {
        setHistory((prev) => [...prev, ...res.newHistoryEntries]);
      }
      showToast('Schedule published');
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

  const allEntries = useMemo(() => [...archived, ...sched.entries], [archived, sched.entries]);
  const pendingApprovalsCount = sched.appr.filter((a) => a.k !== 'fin' && a.st === 'Pending').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeTab={tab}
        selectedYear={selectedYear}
        pendingApprovalsCount={pendingApprovalsCount}
        mobileOpen={mobileMenuOpen}
        onSelectTab={handleSidebarSelectTab}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64">
        <TopBar
          activeTab={tab}
          scheduleTab={tab === 'new' ? scheduleWorkspaceTab : undefined}
          settingsTab={tab === 'new' && scheduleWorkspaceTab === 'settings' ? settingsTab : undefined}
          selectedYear={selectedYear}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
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
              onOpenApprovals={() => setTab('app')}
            />
          )}

          {tab === 'app' && (
            <ApprovalView
              sched={sched}
              schools={schools}
              trainers={trainers}
              onForward={handleForward}
              onDecideEntries={handleEntryApprovalDecision}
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
        </main>
      </div>

      {/* Live status toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-6 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg dark:bg-white dark:text-slate-900"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
