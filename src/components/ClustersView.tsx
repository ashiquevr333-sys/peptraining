import { useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Edit3, MapPin, Plus, Search, Trash2, X } from 'lucide-react';
import type { School, Trainer } from '../types/scheduler';

interface ClustersViewProps {
  clusters: string[];
  schools: School[];
  trainers: Trainer[];
  onAddCluster: (name: string) => boolean;
  onEditCluster: (oldName: string, newName: string) => boolean;
  onRemoveCluster: (name: string) => void;
  embedded?: boolean;
}

export function ClustersView({
  clusters,
  schools,
  trainers,
  onAddCluster,
  onEditCluster,
  onRemoveCluster,
  embedded = false,
}: ClustersViewProps) {
  const [newCluster, setNewCluster] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [editingCluster, setEditingCluster] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newCluster.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      setError('Enter a cluster name.');
      return;
    }
    if (clusters.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setError(`"${trimmed}" is already in the Cluster Name list.`);
      return;
    }
    const ok = onAddCluster(trimmed);
    if (ok) {
      setNewCluster('');
      setError('');
    }
  };

  const startEdit = (cluster: string) => {
    setEditingCluster(cluster);
    setEditValue(cluster);
    setEditError('');
  };

  const cancelEdit = () => {
    setEditingCluster(null);
    setEditValue('');
    setEditError('');
  };

  const saveEdit = (oldName: string) => {
    const trimmed = editValue.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      setEditError('Cluster name cannot be blank.');
      return;
    }
    if (trimmed !== oldName && clusters.some((c) => c !== oldName && c.toLowerCase() === trimmed.toLowerCase())) {
      setEditError(`"${trimmed}" already exists.`);
      return;
    }
    if (trimmed === oldName) {
      cancelEdit();
      return;
    }
    const ok = onEditCluster(oldName, trimmed);
    if (ok) {
      cancelEdit();
    }
  };

  const filtered = clusters.filter(
    (c) => !search.trim() || c.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        {embedded ? (
          <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Cluster Name</h2>
        ) : (
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Cluster Name</h1>
        )}
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Add, edit, or remove cluster names used to group preschools, restrict trainer coverage, and generate schedules.
        </p>
      </div>

      {/* Add Cluster Form */}
      <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#11161E]">
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-1 min-w-[240px] flex-col gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            <span>New cluster name</span>
            <input
              type="text"
              value={newCluster}
              onChange={(e) => {
                setNewCluster(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Idukki - Thodupuzha"
              aria-label="New cluster name"
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400 dark:focus:bg-zinc-950"
            />
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add cluster</span>
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
            {error}
          </p>
        )}
      </section>

      {/* Clusters Table */}
      <section className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#11161E]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cluster name..."
              aria-label="Search cluster name"
              className="w-full rounded-md border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-teal-400 dark:focus:bg-zinc-950"
            />
          </div>
          <p className="font-mono text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
            {filtered.length} of {clusters.length} clusters
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50/70 dark:bg-white/[0.02]">
              <tr className="border-b border-zinc-200 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="w-14 px-5 py-2.5">#</th>
                <th className="px-4 py-2.5">Cluster Name</th>
                <th className="px-4 py-2.5 text-right">Schools</th>
                <th className="px-4 py-2.5 text-right">Assigned trainers</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {filtered.map((cluster, idx) => {
                const schoolCount = schools.filter((s) => s.route === cluster).length;
                const trainerCount = trainers.filter((t) => t.rts.includes(cluster)).length;
                const isEditing = editingCluster === cluster;

                return (
                  <tr
                    key={cluster}
                    className={
                      isEditing
                        ? 'bg-teal-50/50 dark:bg-teal-950/25'
                        : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                    }
                  >
                    <td className="px-5 py-3 font-mono text-xs font-medium tabular-nums text-zinc-400 align-middle">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-zinc-100 align-middle">
                      {isEditing ? (
                        <div className="space-y-1 max-w-md">
                          <input
                            type="text"
                            value={editValue}
                            onChange={(e) => {
                              setEditValue(e.target.value);
                              if (editError) setEditError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveEdit(cluster);
                              } else if (e.key === 'Escape') {
                                cancelEdit();
                              }
                            }}
                            aria-label={`Edit cluster name for ${cluster}`}
                            autoFocus
                            className="w-full rounded-md border border-teal-600 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-900 focus:outline-none dark:border-teal-400 dark:bg-zinc-900 dark:text-zinc-100"
                          />
                          {editError && (
                            <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
                              {editError}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                          <span>{cluster}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300 align-middle">
                      {schoolCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300 align-middle">
                      {trainerCount}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap align-middle">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => saveEdit(cluster)}
                            aria-label={`Save ${cluster}`}
                            className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            aria-label={`Cancel editing ${cluster}`}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(cluster)}
                            aria-label={`Edit ${cluster}`}
                            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-teal-400 dark:hover:text-teal-300"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveCluster(cluster)}
                            aria-label={`Remove ${cluster}`}
                            className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-rose-900/60 dark:bg-zinc-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    No cluster names match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
