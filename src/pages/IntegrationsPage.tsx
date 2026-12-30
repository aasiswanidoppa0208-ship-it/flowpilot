import { useState } from 'react';
import {
  Activity,
  CreditCard,
  Headphones,
  Lock,
  Mail,
  Plug,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { testIntegrationConnection } from '../services';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import type { Integration } from '../types';
import { formatRelativeTime } from '../utils/format';

const ICON_MAP = {
  CRM: Users,
  Email: Mail,
  Helpdesk: Headphones,
  Payments: CreditCard,
};

export function IntegrationsPage() {
  const { state, permissions, toggleIntegration, markIntegrationSynced, pushToast } = useApp();
  const [testingId, setTestingId] = useState<string | null>(null);

  const handleToggle = (integration: Integration) => {
    const res = toggleIntegration(integration.id);
    if (!res.ok) {
      pushToast({ title: 'Admin access required', description: res.error, variant: 'warning' });
    }
  };

  const handleTest = async (integration: Integration) => {
    setTestingId(integration.id);
    const result = await testIntegrationConnection(integration);
    setTestingId(null);
    if (result.ok) {
      markIntegrationSynced(integration.id, result.latencyMs);
      pushToast({ title: 'Connection healthy', description: result.message, variant: 'success' });
    } else {
      pushToast({ title: 'Connection check failed', description: result.message, variant: 'warning' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Integrations</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Connect your CRM, email, helpdesk, and payments tools. Disconnecting any tool safely pauses automation for requests that rely on it.
          </p>
        </div>
        {!permissions.canManageIntegrations && (
          <Badge tone="neutral">
            <Lock className="h-3.5 w-3.5" />
            Only Admins can connect or disconnect
          </Badge>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {state.integrations.map((tool) => {
          const Icon = ICON_MAP[tool.type] ?? Plug;
          return (
            <Card key={tool.id} className="p-6 flex flex-col h-full">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      tool.connected
                        ? 'bg-accent-soft text-accent border border-accent/20'
                        : 'bg-surface-subtle text-ink-subtle border border-border-default'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ink-subtle">{tool.type}</p>
                    <h2 className="text-base font-semibold text-ink">{tool.name}</h2>
                  </div>
                </div>
                <Badge tone={tool.connected ? 'success' : 'danger'}>
                  {tool.connected ? 'Connected' : 'Disconnected'}
                </Badge>
              </div>

              <p className="mt-3 text-sm text-ink-muted leading-relaxed flex-1">
                {tool.description}
              </p>

              <div className="mt-4 pt-4 border-t border-border-default grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-ink-subtle">Last synced</p>
                  <p className="font-medium text-ink mt-0.5">
                    {formatRelativeTime(tool.lastSyncedAt)}
                  </p>
                </div>
                <div>
                  <p className="text-ink-subtle">Records</p>
                  <p className="font-medium text-ink mt-0.5 tabular-nums">
                    {tool.recordsSynced.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-ink-subtle">Latency</p>
                  <p className="font-medium text-ink mt-0.5 tabular-nums">
                    {tool.connected && tool.latencyMs ? `${tool.latencyMs} ms` : '—'}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {tool.scopes.map((scope) => (
                  <span
                    key={scope}
                    className="rounded-md border border-border-default bg-surface-subtle px-2 py-0.5 text-[11px] font-mono text-ink-subtle"
                  >
                    {scope}
                  </span>
                ))}
              </div>

              <div className="mt-5 pt-4 border-t border-border-default flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  isLoading={testingId === tool.id}
                  onClick={() => handleTest(tool)}
                >
                  <Activity className="h-3.5 w-3.5" />
                  Test connection
                </Button>
                <Button
                  variant={tool.connected ? 'secondary' : 'primary'}
                  size="sm"
                  disabled={!permissions.canManageIntegrations}
                  onClick={() => handleToggle(tool)}
                >
                  {tool.connected ? 'Disconnect' : 'Connect'}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-5 bg-surface-subtle/50">
        <p className="text-xs text-ink-muted leading-relaxed">
          <strong>Developer note:</strong> All integration checks live inside{' '}
          <code className="font-mono text-ink">src/services/integrationService.ts</code>. To connect real HubSpot, Zendesk, Gmail, or Stripe accounts later, replace the mock handlers with authenticated backend API calls while keeping the same return shapes.
        </p>
      </Card>
    </div>
  );
}
