import { ArrowRight, Calendar } from 'lucide-react';
import { PEP_YEARS } from '../data/seed';
import { StatusBadge } from './StatusBadge';

interface YearsViewProps {
  selectedYear: string;
  onSelectYear: (yearId: string) => void;
}

export function YearsView({ selectedYear, onSelectYear }: YearsViewProps) {
  return (
    <section className="space-y-8">
      <header className="space-y-2 border-b border-zinc-200 pb-6 dark:border-zinc-800">
        <p className="font-mono text-xs font-medium text-teal-700 dark:text-teal-400">
          Academic Calendar Directory
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
          Parent Empowerment Program (PEP)
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Select an academic training year to manage preschool clusters, trainer schedules, and progressive approvals.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 max-w-3xl">
        {PEP_YEARS.map((year) => {
          const isCurrent = selectedYear === year.id;
          return (
            <button
              key={year.id}
              type="button"
              onClick={() => onSelectYear(year.id)}
              className={`group flex flex-col justify-between rounded-lg border bg-white p-6 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-[#11161E] dark:focus-visible:outline-teal-400 ${
                isCurrent
                  ? 'border-teal-700 bg-teal-50/20 dark:border-teal-500 dark:bg-teal-950/15'
                  : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600'
              }`}
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                      isCurrent
                        ? 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                    }`}
                  >
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <StatusBadge status={year.status} />
                </div>

                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-zinc-950 tabular-nums dark:text-white">
                    {year.label}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{year.description}</p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-zinc-200/80 pt-4 text-xs dark:border-zinc-800">
                <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">{year.period}</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-teal-700 transition-transform duration-150 group-hover:translate-x-0.5 dark:text-teal-400">
                  <span>Open</span>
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
