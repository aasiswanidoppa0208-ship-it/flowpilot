import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, Plus, Search, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { PriorityBadge, StatusBadge } from '../components/requests/StatusBadge';
import { NewRequestModal } from '../components/requests/NewRequestModal';
import { formatCurrency, formatRelativeTime } from '../utils/format';

type SortField = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc' | 'priority';

const PRIORITY_RANK: Record<string, number> = {
  Urgent: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export function RequestsPage() {
  const { state } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [ownerFilter, setOwnerFilter] = useState('All');
  const [sortBy, setSortBy] = useState<SortField>('newest');
  const [newModalOpen, setNewModalOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = state.requests.filter((req) => {
      if (statusFilter !== 'All' && req.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && req.priority !== priorityFilter) return false;
      if (ownerFilter !== 'All' && req.ownerId !== ownerFilter) return false;
      if (q) {
        const hay = `${req.id} ${req.subject} ${req.customerName} ${req.customerEmail} ${req.orderId ?? ''} ${req.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'amount_desc') return (b.amount ?? -1) - (a.amount ?? -1);
      if (sortBy === 'amount_asc') return (a.amount ?? 999999) - (b.amount ?? 999999);
      return (PRIORITY_RANK[b.priority] ?? 0) - (PRIORITY_RANK[a.priority] ?? 0);
    });
  }, [state.requests, search, statusFilter, priorityFilter, ownerFilter, sortBy]);

  const hasActiveFilters =
    search.trim() !== '' || statusFilter !== 'All' || priorityFilter !== 'All' || ownerFilter !== 'All';

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setPriorityFilter('All');
    setOwnerFilter('All');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Requests</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Showing {filtered.length} of {state.requests.length} incoming requests.
          </p>
        </div>
        <Button onClick={() => setNewModalOpen(true)}>
          <Plus className="h-4 w-4" />
          New request
        </Button>
      </div>

      {/* Filters Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="h-4 w-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, customer, subject, order…"
              aria-label="Search requests"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-border-default bg-surface text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="w-full h-9 px-2.5 rounded-lg border border-border-default bg-surface text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="All">All statuses</option>
              <option value="Processing">Processing</option>
              <option value="Auto-Resolved">Auto-Resolved</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Escalated">Escalated</option>
              <option value="Needs Info">Needs Info</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
              className="w-full h-9 px-2.5 rounded-lg border border-border-default bg-surface text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="All">All priorities</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              aria-label="Filter by owner"
              className="w-full h-9 px-2.5 rounded-lg border border-border-default bg-surface text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="All">All owners</option>
              {state.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 relative flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-ink-subtle shrink-0 hidden xl:block" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortField)}
              aria-label="Sort requests"
              className="w-full h-9 px-2.5 rounded-lg border border-border-default bg-surface text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="amount_desc">Amount: high–low</option>
              <option value="amount_asc">Amount: low–high</option>
              <option value="priority">Priority: highest</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 pt-3 border-t border-border-default flex items-center justify-between text-xs">
            <span className="text-ink-subtle">Filters active ({filtered.length} matching)</span>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </Card>

      {/* Requests Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No matching requests"
            description="Try adjusting your search or clearing the active filters."
            action={
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-default bg-surface-subtle/60 text-xs font-semibold text-ink-subtle">
                  <th className="py-3 pl-5 pr-3">Request</th>
                  <th className="py-3 px-3">Customer</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Priority</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3">Owner</th>
                  <th className="py-3 pl-3 pr-5 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default text-sm">
                {filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-surface-subtle/50 transition-colors">
                    <td className="py-3.5 pl-5 pr-3 max-w-xs">
                      <Link to={`/requests/${req.id}`} className="group block">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-accent tabular-nums group-hover:underline">
                            {req.id}
                          </span>
                          {req.orderId && (
                            <span className="text-[11px] text-ink-subtle font-medium">
                              · {req.orderId}
                            </span>
                          )}
                          {req.extracted.promptInjectionDetected && (
                            <Badge tone="danger">
                              <ShieldAlert className="h-3 w-3" />
                              Injection blocked
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 font-medium text-ink truncate">{req.subject}</p>
                      </Link>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <p className="font-medium text-ink text-xs">{req.customerName}</p>
                      <p className="text-xs text-ink-subtle">{req.customerEmail}</p>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <PriorityBadge priority={req.priority} />
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-right font-medium text-ink tabular-nums">
                      {formatCurrency(req.amount)}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap text-xs text-ink-muted">
                      {req.ownerName}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 whitespace-nowrap text-right text-xs text-ink-subtle">
                      {formatRelativeTime(req.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <NewRequestModal open={newModalOpen} onClose={() => setNewModalOpen(false)} />
    </div>
  );
}
