import { useMemo, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { downloadCsvFile, exportAuditLogToCsv } from '../services';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDateTime } from '../utils/format';

export function AuditLogPage() {
  const { state, pushToast } = useApp();
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.auditLog.filter((entry) => {
      if (entityFilter !== 'All' && entry.entityType !== entityFilter) return false;
      if (roleFilter !== 'All' && entry.actorRole !== roleFilter) return false;
      if (q) {
        const hay = `${entry.id} ${entry.actorName} ${entry.action} ${entry.entityId} ${entry.summary} ${entry.details ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.auditLog, search, entityFilter, roleFilter]);

  const handleExportCsv = () => {
    const csv = exportAuditLogToCsv(filtered);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`flowpilot-audit-log-${stamp}.csv`, csv);
    pushToast({
      title: 'CSV exported',
      description: `Downloaded ${filtered.length} audit log rows.`,
      variant: 'success',
    });
  };

  const hasFilters = search.trim() !== '' || entityFilter !== 'All' || roleFilter !== 'All';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Audit log</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Tamper-evident record of every agent action, approval decision, rule change, integration toggle, and safety pause.
          </p>
        </div>
        <Button variant="outline" onClick={handleExportCsv} disabled={filtered.length === 0}>
          <Download className="h-4 w-4" />
          Export CSV ({filtered.length})
        </Button>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <Search className="h-4 w-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, action, request ID, or summary…"
              aria-label="Search audit log"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-border-default bg-surface text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              aria-label="Filter by entity type"
              className="w-full h-9 px-2.5 rounded-lg border border-border-default bg-surface text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="All">All areas</option>
              <option value="Request">Requests</option>
              <option value="Rule">Rules</option>
              <option value="Integration">Integrations</option>
              <option value="System">System & pauses</option>
              <option value="User">Users</option>
              <option value="Settings">Settings</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by actor role"
              className="w-full h-9 px-2.5 rounded-lg border border-border-default bg-surface text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="All">All actors</option>
              <option value="AI Agent">AI Agent</option>
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Agent">Agent</option>
              <option value="System">System</option>
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className="mt-3 pt-3 border-t border-border-default flex items-center justify-between text-xs">
            <span className="text-ink-subtle">Showing {filtered.length} of {state.auditLog.length} entries</span>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setEntityFilter('All');
                setRoleFilter('All');
              }}
              className="inline-flex items-center gap-1 font-medium text-accent hover:underline cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No audit events match"
            description="Try a different search keyword or clear your filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border-default bg-surface-subtle/60 text-xs font-semibold text-ink-subtle">
                  <th className="py-3 pl-5 pr-3">Time</th>
                  <th className="py-3 px-3">Actor</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">Summary & details</th>
                  <th className="py-3 pl-3 pr-5 text-right">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-surface-subtle/40">
                    <td className="py-3 pl-5 pr-3 whitespace-nowrap text-xs text-ink-subtle tabular-nums">
                      {formatDateTime(entry.timestamp)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="text-xs font-semibold text-ink">{entry.actorName}</p>
                      <p className="text-[11px] text-ink-subtle">{entry.actorRole}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <Badge
                        tone={
                          entry.action.includes('blocked') || entry.action.includes('rejected')
                            ? 'danger'
                            : entry.action.includes('paused') || entry.action.includes('disconnected')
                            ? 'warning'
                            : entry.action.includes('approved') || entry.action.includes('auto_issued')
                            ? 'success'
                            : 'neutral'
                        }
                      >
                        {entry.action}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 max-w-md">
                      <p className="text-xs font-medium text-ink">{entry.summary}</p>
                      {entry.details && (
                        <p className="mt-0.5 text-[11px] text-ink-subtle truncate" title={entry.details}>
                          {entry.details}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-5 whitespace-nowrap text-right text-xs font-mono text-ink-subtle">
                      {entry.entityId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
