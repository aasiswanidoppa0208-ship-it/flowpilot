import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Inbox,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/requests/StatusBadge';
import { formatCurrency, formatDurationMinutes, formatRelativeTime } from '../utils/format';

export function DashboardPage() {
  const { state, permissions } = useApp();

  const metrics = useMemo(() => {
    const openStatuses = new Set(['Processing', 'Pending Approval', 'Escalated', 'Needs Info']);
    const resolvedStatuses = new Set(['Auto-Resolved', 'Approved', 'Rejected']);

    const openRequests = state.requests.filter((r) => openStatuses.has(r.status));
    const pendingApprovals = state.requests.filter((r) => r.status === 'Pending Approval');
    const resolved = state.requests.filter((r) => resolvedStatuses.has(r.status));
    const autoResolved = state.requests.filter((r) => r.status === 'Auto-Resolved');

    const resolutionSamples = resolved
      .map((r) => r.resolutionMinutes)
      .filter((m): m is number => typeof m === 'number' && !Number.isNaN(m));
    const avgResolutionMinutes =
      resolutionSamples.length > 0
        ? resolutionSamples.reduce((sum, m) => sum + m, 0) / resolutionSamples.length
        : 0;

    const autoPercent = resolved.length > 0 ? Math.round((autoResolved.length / resolved.length) * 100) : 0;

    const totalAutoRefunded = autoResolved.reduce((sum, r) => sum + (r.amount ?? 0), 0);

    return {
      openCount: openRequests.length,
      pendingCount: pendingApprovals.length,
      avgResolutionMinutes,
      autoPercent,
      autoCount: autoResolved.length,
      resolvedCount: resolved.length,
      totalAutoRefunded,
      escalatedCount: state.requests.filter((r) => r.status === 'Escalated').length,
      needsInfoCount: state.requests.filter((r) => r.status === 'Needs Info').length,
    };
  }, [state.requests]);

  const trendData = useMemo(() => {
    const days: { key: string; label: string; 'Auto-resolved': number; 'Human review': number }[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({
        key,
        label: i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' }),
        'Auto-resolved': 0,
        'Human review': 0,
      });
    }

    for (const req of state.requests) {
      const d = new Date(req.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const bucket = days.find((day) => day.key === key);
      if (!bucket) continue;
      if (req.status === 'Auto-Resolved') {
        bucket['Auto-resolved'] += 1;
      } else {
        bucket['Human review'] += 1;
      }
    }
    return days;
  }, [state.requests]);

  const attentionItems = useMemo(() => {
    const orderRank: Record<string, number> = {
      'Pending Approval': 0,
      Escalated: 1,
      'Needs Info': 2,
    };
    return state.requests
      .filter((r) => r.status === 'Pending Approval' || r.status === 'Escalated' || r.status === 'Needs Info')
      .sort((a, b) => {
        const rankDiff = (orderRank[a.status] ?? 9) - (orderRank[b.status] ?? 9);
        if (rankDiff !== 0) return rankDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 6);
  }, [state.requests]);

  const isDark = state.preferences.theme === 'dark';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Dashboard</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live summary calculated from {state.requests.length} workspace requests. Signed in as{' '}
            <span className="font-medium text-ink">{permissions.role}</span>.
          </p>
        </div>
        <Link
          to="/approvals"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover"
        >
          Review {metrics.pendingCount} pending approvals
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-ink-subtle">
            <span className="text-xs font-medium">Open requests</span>
            <Inbox className="h-4 w-4" />
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-ink tabular-nums">
            {metrics.openCount}
          </p>
          <p className="mt-1.5 text-xs text-ink-subtle">
            {metrics.escalatedCount} escalated · {metrics.needsInfoCount} missing info
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-ink-subtle">
            <span className="text-xs font-medium">Pending approvals</span>
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-ink tabular-nums">
            {metrics.pendingCount}
          </p>
          <p className="mt-1.5 text-xs text-ink-subtle">
            {state.requests.filter((r) => r.status === 'Pending Approval' && (r.amount ?? 0) > 1000).length}{' '}
            need Admin approval (&gt; $1,000)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-ink-subtle">
            <span className="text-xs font-medium">Avg resolution time</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-ink tabular-nums">
            {formatDurationMinutes(metrics.avgResolutionMinutes)}
          </p>
          <p className="mt-1.5 text-xs text-ink-subtle">
            Across {metrics.resolvedCount} resolved requests
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-ink-subtle">
            <span className="text-xs font-medium">Resolved automatically</span>
            <Sparkles className="h-4 w-4 text-accent" />
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-ink tabular-nums">
            {metrics.autoPercent}%
          </p>
          <p className="mt-1.5 text-xs text-ink-subtle">
            {metrics.autoCount} of {metrics.resolvedCount} resolved · {formatCurrency(metrics.totalAutoRefunded)} issued
          </p>
        </Card>
      </div>

      {/* Chart + Attention Panel */}
      <div className="grid lg:grid-cols-5 gap-5">
        <Card className="lg:col-span-3 flex flex-col">
          <CardHeader
            title="7-day request volume"
            description="Daily breakdown of requests handled automatically vs routed to a person."
          />
          <div className="px-4 pb-5 pt-2 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={isDark ? '#1f2937' : '#e2e8f0'}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: isDark ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#111827' : '#ffffff',
                    borderColor: isDark ? '#334155' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: isDark ? '#f1f5f9' : '#0f172a',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  dataKey="Auto-resolved"
                  stackId="a"
                  fill={isDark ? '#14b8a6' : '#0f766e'}
                  radius={[0, 0, 4, 4]}
                />
                <Bar
                  dataKey="Human review"
                  stackId="a"
                  fill={isDark ? '#475569' : '#cbd5e1'}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-2 flex flex-col">
          <CardHeader
            title="Needs attention"
            description="Requests waiting for approval, blocked checks, or missing details."
            action={
              <Link to="/requests" className="text-xs font-medium text-accent hover:underline">
                View all
              </Link>
            }
          />
          {attentionItems.length === 0 ? (
            <EmptyState
              title="Queue is all clear"
              description="Every open request has been handled. New escalations will appear here."
            />
          ) : (
            <ul className="divide-y divide-border-default px-2 pb-2">
              {attentionItems.map((req) => (
                <li key={req.id}>
                  <Link
                    to={req.status === 'Pending Approval' ? '/approvals' : `/requests/${req.id}`}
                    className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl hover:bg-surface-subtle transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-ink-subtle tabular-nums">
                          {req.id}
                        </span>
                        {req.extracted.promptInjectionDetected && (
                          <Badge tone="danger">
                            <ShieldAlert className="h-3 w-3" />
                            Flagged
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-ink truncate">{req.subject}</p>
                      <p className="text-xs text-ink-subtle">
                        {req.customerName} · {formatRelativeTime(req.createdAt)}
                        {typeof req.amount === 'number' ? ` · ${formatCurrency(req.amount)}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 pt-0.5">
                      <StatusBadge status={req.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Connected Systems Summary */}
      <Card>
        <CardHeader
          title="Tool health"
          description="If any required tool disconnects, FlowPilot pauses automation for affected requests."
          action={
            <Link to="/integrations" className="text-xs font-medium text-accent hover:underline">
              Manage tools
            </Link>
          }
        />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 px-6 pb-6">
          {state.integrations.map((tool) => (
            <div
              key={tool.id}
              className="rounded-xl border border-border-default bg-surface-subtle/50 p-3.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs text-ink-subtle">{tool.type}</p>
                <p className="text-sm font-semibold text-ink truncate">{tool.name}</p>
              </div>
              <Badge tone={tool.connected ? 'success' : 'danger'}>
                {tool.connected ? 'Connected' : 'Offline'}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
