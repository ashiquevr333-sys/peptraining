import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApprovalView } from './components/ApprovalView';
import { DashboardView } from './components/DashboardView';
import { ReportsView } from './components/ReportsView';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { YearsView } from './components/YearsView';
import { getDefaultDateRange, loadPersistedState, savePersistedState } from './data/seed';
import type {
  HistoryEntry,
  ScheduleEntry,
  ScheduleState,
  School,
  SettingsTabId,
  SubjectCode,
  TabId,
  Trainer,
} from './types/scheduler';
import { getTodayIso } from './utils/dates';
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
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('schools');
  const [selectedYear, setSelectedYear] = useState<string>('2026-27');
  const [warns, setWarns] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>('');

  const handleNavigate = useCallback((nextTab: TabId, nextSettingsTab?: SettingsTabId) => {
    if (nextSettingsTab) {
      setSettingsTab(nextSettingsTab);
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
      sched,
      uid,
      H: history,
      ARC: archived,
    });
  }, [schools, trainers, sched, uid, history, archived]);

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
      return {
        entries: nextEntries,
        appr: buildApprovals(nextEntries, trainers),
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

  // Trainer actions
  const handleSaveTrainer = (updated: Trainer) => {
    setTrainers((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast(`${updated.name} saved`);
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
      showToast('Choose a valid date range and at least one route.');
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
      showToast('Both rows are on the same route. Drag onto a row of a different route to swap.');
      return;
    }
    if (a.trainer === b.trainer) {
      showToast('Both routes already have the same trainer.');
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
    showToast('Trainers swapped between the two routes.');
  };

  // Approval actions
  const handleForward = (stage: 'tr' | 'ao' | 'pub') => {
    const timestamp = new Date().toLocaleString('en-IN');
    if (stage === 'tr') {
      setSched((prev) => ({ ...prev, fw: { ...(prev.fw ?? {}), tr: timestamp } }));
      showToast('Forwarded to trainers');
    } else if (stage === 'ao') {
      const allTrApproved = sched.appr.filter((a) => a.k.startsWith('t')).every((a) => a.st === 'Approved');
      if (!allTrApproved) return;
      setSched((prev) => ({ ...prev, fw: { ...(prev.fw ?? {}), ao: timestamp } }));
      showToast('Forwarded to AO');
    } else if (stage === 'pub') {
      const allApproved = sched.appr.every((a) => a.st === 'Approved');
      if (!allApproved) return;
      setSched((prev) => ({ ...prev, pub: timestamp }));
      setHistory((prev) => [
        ...prev,
        ...sched.entries.map((e) => ({
          school: e.school,
          trainer: e.trainer,
          date: e.date,
          subject: e.subject,
        })),
      ]);
      showToast('Schedule published');
    }
  };

  const handleApprovalDecision = (index: number, decision: 'Approved' | 'Rejected', remarks: string): boolean => {
    if (decision === 'Rejected' && !remarks) {
      showToast('Add remarks to reject.');
      return false;
    }
    const timestamp = new Date().toLocaleString('en-IN');
    setSched((prev) => ({
      ...prev,
      appr: prev.appr.map((item, idx) =>
        idx === index ? { ...item, st: decision, rem: remarks, time: timestamp } : item
      ),
    }));
    return true;
  };

  const allEntries = useMemo(() => [...archived, ...sched.entries], [archived, sched.entries]);
  const pendingApprovalsCount = sched.appr.filter((a) => a.st === 'Pending').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeTab={tab}
        selectedYear={selectedYear}
        pendingApprovalsCount={pendingApprovalsCount}
        mobileOpen={mobileMenuOpen}
        onSelectTab={setTab}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64">
        <TopBar
          activeTab={tab}
          settingsTab={tab === 'settings' ? settingsTab : undefined}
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

          {tab === 'settings' && (
            <SettingsView
              activeSubTab={settingsTab}
              onSelectSubTab={setSettingsTab}
              schools={schools}
              trainers={trainers}
              onSaveSchool={handleSaveSchool}
              onCopyToAll={handleCopySchoolToAll}
              onSaveTrainer={handleSaveTrainer}
            />
          )}

          {tab === 'new' && (
            <ScheduleView
              schools={schools}
              trainers={trainers}
              sched={sched}
              archived={archived}
              today={today}
              defaultFrom={defaultRange.from}
              defaultTo={defaultRange.to}
              warns={warns}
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
            />
          )}

          {tab === 'app' && (
            <ApprovalView
              sched={sched}
              onForward={handleForward}
              onDecide={handleApprovalDecision}
              onNavigate={setTab}
            />
          )}

          {tab === 'rep' && (
            <ReportsView
              schools={schools}
              trainers={trainers}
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
