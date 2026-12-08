import { useMemo, useState, type FormEvent } from 'react';
import { Building2, KeyRound, Search, ShieldCheck, Users } from 'lucide-react';
import type { AuthSession, ScheduleState, School, Trainer, UserRole } from '../types/scheduler';
import { computeApprovalOverview } from '../utils/approvals';
import { authenticatePortalUser, DEFAULT_DEMO_PIN } from '../utils/auth';

interface PortalLoginViewProps {
  currentSession: AuthSession;
  trainers: Trainer[];
  schools: School[];
  sched: ScheduleState;
  onLoginSuccess: (session: AuthSession) => void;
  onCancel?: () => void;
}

export function PortalLoginView({
  currentSession,
  trainers,
  schools,
  sched,
  onLoginSuccess,
  onCancel,
}: PortalLoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    currentSession.role === 'admin' ? 'school' : currentSession.role
  );
  const [selectedTrainerId, setSelectedTrainerId] = useState<number>(
    currentSession.trainerId ?? trainers[0]?.id ?? 1
  );
  const [selectedSchoolId, setSelectedSchoolId] = useState<number>(
    currentSession.schoolId ?? schools[0]?.id ?? 1
  );
  const [schoolSearch, setSchoolSearch] = useState('');
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const overview = useMemo(() => computeApprovalOverview(sched, schools, trainers), [sched, schools, trainers]);
  const summaryByTrainer = useMemo(
    () => new Map(overview.trainerSummaries.map((s) => [s.trainerId, s])),
    [overview.trainerSummaries]
  );

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter((s) => s.name.toLowerCase().includes(q) || s.route.toLowerCase().includes(q));
  }, [schools, schoolSearch]);

  const resolvedSchoolId = filteredSchools.some((s) => s.id === selectedSchoolId)
    ? selectedSchoolId
    : (filteredSchools[0]?.id ?? selectedSchoolId);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = authenticatePortalUser({
      role: selectedRole,
      trainerId: selectedRole === 'trainer' ? selectedTrainerId : undefined,
      schoolId: selectedRole === 'school' ? resolvedSchoolId : undefined,
      pin,
      trainers,
      schools,
    });
    if (res.error || !res.session) {
      setErrorMsg(res.error ?? 'Unable to sign in.');
      return;
    }
    setErrorMsg('');
    setPin('');
    onLoginSuccess(res.session);
  };

  const roleCards: {
    id: UserRole;
    title: string;
    subtitle: string;
    icon: typeof Users;
    badge?: string;
  }[] = [
    {
      id: 'school',
      title: 'School Login',
      subtitle: 'Review your school’s trainer-verified classes and grant School approval.',
      icon: Building2,
      badge:
        overview.classesAoPendingReview > 0
          ? `${overview.classesAoPendingReview} ready`
          : `${schools.length} schools`,
    },
    {
      id: 'trainer',
      title: 'Trainer Login',
      subtitle: 'Review your assigned classes and approve or reject with reasons.',
      icon: Users,
      badge: overview.classesTrainerPending > 0 ? `${overview.classesTrainerPending} pending` : undefined,
    },
    {
      id: 'admin',
      title: 'HQ Admin',
      subtitle: 'Manage schedules, settings, reports, and publish School-approved classes.',
      icon: ShieldCheck,
      badge: overview.readyToPublishCount > 0 ? `${overview.readyToPublishCount} to publish` : undefined,
    },
  ];

  const activeRoleLabel =
    currentSession.role === 'trainer'
      ? `Trainer: ${trainers.find((t) => t.id === currentSession.trainerId)?.name ?? 'Trainer'}`
      : currentSession.role === 'school'
        ? `School: ${schools.find((s) => s.id === currentSession.schoolId)?.name ?? 'School'}`
        : 'HQ Admin';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              School &amp; Trainer Portal Login
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Sign in as a School or Trainer for schedule approvals, or return to HQ Admin.
            </p>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Back to workspace
            </button>
          )}
        </div>

        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Currently signed in as <span className="font-semibold text-slate-900 dark:text-white">{activeRoleLabel}</span>
        </p>

        {/* Role Selector */}
        <div
          role="tablist"
          aria-label="Select portal role"
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {roleCards.map((card) => {
            const Icon = card.icon;
            const active = selectedRole === card.id;
            return (
              <button
                key={card.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedRole(card.id);
                  setErrorMsg('');
                }}
                className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/15 dark:border-indigo-500 dark:bg-indigo-950/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  {card.badge && (
                    <span className="text-[11px] font-semibold text-indigo-700 tabular-nums dark:text-indigo-300">
                      {card.badge}
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">{card.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{card.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* Sign-in Form */}
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-950/40"
        >
          {selectedRole === 'school' && (
            <div className="space-y-3">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Find your school</span>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={schoolSearch}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                    placeholder="Search school name..."
                    aria-label="Search school name"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm font-normal text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>School account</span>
                <select
                  value={resolvedSchoolId}
                  onChange={(e) => {
                    setSelectedSchoolId(Number(e.target.value));
                    setErrorMsg('');
                  }}
                  aria-label="School account"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {filteredSchools.length === 0 ? (
                    <option value="">No schools match your search</option>
                  ) : (
                    filteredSchools.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>
          )}

          {selectedRole === 'trainer' && (
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>Trainer account</span>
              <select
                value={selectedTrainerId}
                onChange={(e) => {
                  setSelectedTrainerId(Number(e.target.value));
                  setErrorMsg('');
                }}
                aria-label="Trainer account"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {trainers.map((t) => {
                  const sum = summaryByTrainer.get(t.id);
                  const statusNote = sum
                    ? `${sum.trainerPendingCount} pending · ${sum.totalClasses} classes`
                    : '0 classes assigned';
                  return (
                    <option key={t.id} value={t.id}>
                      {t.name} ({statusNote})
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <span>Access PIN</span>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Enter PIN (default: 1234)"
                aria-label="Access PIN"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
              Default access PIN is <span className="font-semibold tabular-nums">{DEFAULT_DEMO_PIN}</span>
            </span>
          </label>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
            >
              <span>
                {selectedRole === 'school'
                  ? 'Sign in as School'
                  : selectedRole === 'trainer'
                    ? 'Sign in as Trainer'
                    : 'Sign in as HQ Admin'}
              </span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
