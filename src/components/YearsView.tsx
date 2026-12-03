import { ArrowRight, Calendar } from 'lucide-react';
import { PEP_YEARS } from '../data/seed';
import { StatusBadge } from './StatusBadge';

interface YearsViewProps {
  selectedYear: string;
  onSelectYear: (yearId: string) => void;
}

export function YearsView({ selectedYear, onSelectYear }: YearsViewProps) {
  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Parent Empowerment Program (PEP)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Select an academic training year to manage preschool schedules, trainer assignments, and approvals.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 max-w-3xl">
        {PEP_YEARS.map((year) => {
          const isCurrent = selectedYear === year.id;
          return (
            <button
              key={year.id}
              type="button"
              onClick={() => onSelectYear(year.id)}
              className={`group flex flex-col justify-between rounded-xl border bg-white p-6 text-left transition-all hover:border-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-slate-900 dark:hover:border-indigo-500 ${
                isCurrent
                  ? 'border-indigo-500 ring-2 ring-indigo-500/15 dark:border-indigo-500'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                    <Calendar className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <StatusBadge status={year.status} />
                </div>

                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
                    {year.label}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{year.description}</p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span className="tabular-nums">{year.period}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform dark:text-indigo-400">
                  Open
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
