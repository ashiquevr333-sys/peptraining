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
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap dark:text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status === 'ACTIVE' ? 'Active' : status}</span>
      </span>
    );
  }

  if (status === 'Partial Publish') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 whitespace-nowrap dark:text-teal-300">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (status === 'Rejected' || status === 'Cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap dark:text-rose-400">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (status === 'CREATED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 whitespace-nowrap dark:text-teal-300">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Upcoming Year</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap dark:text-amber-400">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
