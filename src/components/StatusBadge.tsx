import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';

export type SemanticStatus =
  | 'Approved'
  | 'Published'
  | 'Partial Publish'
  | 'Completed'
  | 'ACTIVE'
  | 'Pending'
  | 'Upcoming'
  | 'Today'
  | 'Rejected'
  | 'Cancelled'
  | 'CREATED';

interface StatusBadgeProps {
  status: SemanticStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === 'Approved' || status === 'Published' || status === 'Completed' || status === 'ACTIVE' || status === 'Today') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status === 'ACTIVE' ? 'Active' : status}</span>
      </span>
    );
  }

  if (status === 'Partial Publish') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (status === 'Rejected' || status === 'Cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 whitespace-nowrap dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (status === 'CREATED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 whitespace-nowrap dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Upcoming Year</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
