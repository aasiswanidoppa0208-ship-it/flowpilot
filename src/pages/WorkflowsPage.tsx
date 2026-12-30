import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { evaluateRules } from '../services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import type { RuleActionType, UserRole, WorkflowRule } from '../types';
import { formatCurrency, formatRelativeTime } from '../utils/format';

export function WorkflowsPage() {
  const { state, permissions, toggleRule, updateRule, addRule, deleteRule, pushToast } = useApp();

  // Live "Test this rule" simulator state
  const [simAmount, setSimAmount] = useState('75');
  const [simMissing, setSimMissing] = useState(false);
  const [simConflict, setSimConflict] = useState(false);
  const [simDuplicate, setSimDuplicate] = useState(false);
  const [simDisconnected, setSimDisconnected] = useState(
    state.integrations.some((i) => !i.connected)
  );

  // Add custom rule modal
  const [newRuleOpen, setNewRuleOpen] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleDesc, setRuleDesc] = useState('');
  const [ruleCondition, setRuleCondition] = useState<'amount_lt' | 'amount_between' | 'amount_gt'>('amount_between');
  const [ruleMin, setRuleMin] = useState('100');
  const [ruleMax, setRuleMax] = useState('500');
  const [ruleAction, setRuleAction] = useState<RuleActionType>('manager_approval');
  const [ruleRole, setRuleRole] = useState<UserRole | 'System'>('Manager');

  const sortedRules = useMemo(
    () => [...state.rules].sort((a, b) => a.priorityOrder - b.priorityOrder),
    [state.rules]
  );

  const simulation = useMemo(() => {
    const parsedAmount = Number(simAmount);
    return evaluateRules(
      {
        amount: Number.isNaN(parsedAmount) ? 0 : Math.max(0, parsedAmount),
        hasMissingData: simMissing,
        hasConflictingData: simConflict,
        isDuplicateRefund: simDuplicate,
        hasDisconnectedTool: simDisconnected,
        automationPaused: state.automationPaused,
      },
      state.rules
    );
  }, [simAmount, simMissing, simConflict, simDuplicate, simDisconnected, state.automationPaused, state.rules]);

  const handleToggle = (ruleId: string) => {
    const res = toggleRule(ruleId);
    if (!res.ok) {
      pushToast({ title: 'Cannot change rule', description: res.error, variant: 'warning' });
    }
  };

  const handleLimitChange = (rule: WorkflowRule, field: 'minAmount' | 'maxAmount', raw: string) => {
    const value = Number(raw);
    if (Number.isNaN(value) || value < 0) return;
    const res = updateRule(rule.id, { [field]: value });
    if (!res.ok) {
      pushToast({ title: 'Not permitted', description: res.error, variant: 'error' });
    }
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    const res = addRule({
      name: ruleName.trim(),
      description: ruleDesc.trim() || 'Custom refund workflow rule.',
      enabled: true,
      priorityOrder: sortedRules.length + 1,
      category: 'Custom',
      conditionType: ruleCondition,
      minAmount: ruleCondition !== 'amount_lt' ? Number(ruleMin) : undefined,
      maxAmount: ruleCondition !== 'amount_gt' ? Number(ruleMax) : undefined,
      action: ruleAction,
      requiredRole: ruleAction === 'auto_refund' ? 'System' : ruleRole,
      requireAllChecksPass: true,
    });
    if (!res.ok) {
      pushToast({ title: 'Not permitted', description: res.error, variant: 'error' });
      return;
    }
    setRuleName('');
    setRuleDesc('');
    setNewRuleOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Workflows</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Plain-language rules that decide what runs automatically and what asks a person. Any change affects the very next request.
          </p>
        </div>
        {permissions.canEditWorkflows ? (
          <Button onClick={() => setNewRuleOpen(true)}>
            <Plus className="h-4 w-4" />
            Add rule
          </Button>
        ) : (
          <Badge tone="neutral">
            <Lock className="h-3.5 w-3.5" />
            Read-only for Agents
          </Badge>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Rules List */}
        <div className="lg:col-span-2 space-y-3.5">
          {sortedRules.map((rule) => (
            <Card key={rule.id} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-ink-subtle tabular-nums">
                      #{rule.priorityOrder}
                    </span>
                    <h2 className="text-sm font-semibold text-ink">{rule.name}</h2>
                    <Badge tone={rule.category === 'Safety' ? 'danger' : rule.category === 'Data Quality' ? 'warning' : 'neutral'}>
                      {rule.category}
                    </Badge>
                    {rule.isSystemLocked && (
                      <Badge tone="accent">
                        <ShieldCheck className="h-3 w-3" />
                        Safety lock
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">{rule.description}</p>
                </div>

                {/* Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  aria-label={`Toggle ${rule.name}`}
                  disabled={!permissions.canEditWorkflows || Boolean(rule.isSystemLocked)}
                  onClick={() => handleToggle(rule.id)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    rule.enabled ? 'bg-accent' : 'bg-border-strong'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      rule.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Editable Threshold Inputs */}
              {(rule.conditionType === 'amount_lt' ||
                rule.conditionType === 'amount_between' ||
                rule.conditionType === 'amount_gt') && (
                <div className="mt-4 pt-3.5 border-t border-border-default flex flex-wrap items-center gap-4 text-xs">
                  {rule.conditionType !== 'amount_lt' && (
                    <label className="flex items-center gap-2 text-ink-muted">
                      <span>Min ($)</span>
                      <input
                        key={`${rule.id}-min-${rule.minAmount ?? 0}`}
                        type="number"
                        min="0"
                        step="10"
                        disabled={!permissions.canEditWorkflows}
                        defaultValue={rule.minAmount ?? 0}
                        onBlur={(e) => handleLimitChange(rule, 'minAmount', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                        }}
                        className="w-24 h-8 rounded-lg border border-border-default bg-surface px-2.5 text-xs font-medium text-ink focus:border-accent focus:outline-none disabled:opacity-60"
                      />
                    </label>
                  )}
                  {rule.conditionType !== 'amount_gt' && (
                    <label className="flex items-center gap-2 text-ink-muted">
                      <span>Max ($)</span>
                      <input
                        key={`${rule.id}-max-${rule.maxAmount ?? 100}`}
                        type="number"
                        min="0"
                        step="10"
                        disabled={!permissions.canEditWorkflows}
                        defaultValue={rule.maxAmount ?? 100}
                        onBlur={(e) => handleLimitChange(rule, 'maxAmount', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                        }}
                        className="w-24 h-8 rounded-lg border border-border-default bg-surface px-2.5 text-xs font-medium text-ink focus:border-accent focus:outline-none disabled:opacity-60"
                      />
                    </label>
                  )}
                  <span className="text-ink-subtle">
                    Action:{' '}
                    <strong className="text-ink">
                      {rule.action === 'auto_refund'
                        ? 'Auto-refund'
                        : rule.action === 'manager_approval'
                        ? 'Manager/Admin approval'
                        : rule.action === 'admin_approval'
                        ? 'Admin approval'
                        : 'Send to a person'}
                    </strong>
                  </span>
                </div>
              )}

              <div className="mt-3 pt-2.5 flex items-center justify-between text-[11px] text-ink-subtle">
                <span>
                  Updated by {rule.updatedBy} · {formatRelativeTime(rule.updatedAt)}
                </span>
                {permissions.canEditWorkflows && !rule.isSystemLocked && rule.category === 'Custom' && (
                  <button
                    type="button"
                    onClick={() => deleteRule(rule.id)}
                    className="inline-flex items-center gap-1 text-rose-600 hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>

        {/* Live "Test this rule" Preview */}
        <div className="lg:col-span-1">
          <Card className="sticky top-24">
            <CardHeader
              title={
                <span className="inline-flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-accent" />
                  Test this rule
                </span>
              }
              description="Preview what FlowPilot will do on the next request using your current rules."
            />
            <div className="px-6 pb-6 space-y-4">
              <div>
                <label htmlFor="sim-amount" className="block text-xs font-medium text-ink mb-1">
                  Sample refund amount ($)
                </label>
                <input
                  id="sim-amount"
                  type="number"
                  min="0"
                  step="5"
                  value={simAmount}
                  onChange={(e) => setSimAmount(e.target.value)}
                  className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm font-medium text-ink focus:border-accent focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {['45', '150', '850', '1400'].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSimAmount(val)}
                      className="rounded-md border border-border-default bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:text-ink hover:border-accent cursor-pointer"
                    >
                      ${val}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-medium text-ink">Simulate conditions</p>
                {[
                  { label: 'Missing data (e.g., no order ID)', checked: simMissing, set: setSimMissing },
                  { label: 'Conflicting data across tools', checked: simConflict, set: setSimConflict },
                  { label: 'Order already refunded (duplicate)', checked: simDuplicate, set: setSimDuplicate },
                  { label: 'Disconnected integration', checked: simDisconnected, set: setSimDisconnected },
                ].map((item) => (
                  <label key={item.label} className="flex items-center gap-2 text-ink-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.set(e.target.checked)}
                      className="rounded border-border-strong accent-teal-700"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              {/* Outcome Result Card */}
              <div className="rounded-xl border border-border-default bg-surface-subtle/60 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                    Predicted outcome
                  </span>
                  <Badge
                    tone={
                      simulation.outcome === 'auto_refund'
                        ? 'success'
                        : simulation.outcome === 'escalate_human'
                        ? 'danger'
                        : 'warning'
                    }
                  >
                    {simulation.requiredRole}
                  </Badge>
                </div>
                <p className="text-sm font-semibold text-ink">{simulation.outcomeLabel}</p>
                <p className="text-xs text-ink-muted leading-relaxed">{simulation.explanation}</p>
                <p className="text-[11px] text-ink-subtle">
                  Test amount: {formatCurrency(Number(simAmount) || 0)}
                </p>

                <ul className="pt-2 border-t border-border-default space-y-1.5 text-xs">
                  {simulation.checks.map((check) => (
                    <li key={check.label} className="flex items-center gap-2">
                      {check.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                      <span className={check.passed ? 'text-ink-muted' : 'text-ink font-medium'}>
                        {check.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Add Custom Rule Modal */}
      <Modal
        open={newRuleOpen}
        onClose={() => setNewRuleOpen(false)}
        title="Add workflow rule"
        description="Define a simple amount-based rule in plain language."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setNewRuleOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateRule} disabled={!ruleName.trim()}>
              Save rule
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateRule} className="space-y-4">
          <div>
            <label htmlFor="rule-name" className="block text-xs font-medium text-ink mb-1">
              Rule name
            </label>
            <input
              id="rule-name"
              type="text"
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="e.g., VIP fast-track up to $250"
              className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="rule-desc" className="block text-xs font-medium text-ink mb-1">
              Description
            </label>
            <textarea
              id="rule-desc"
              rows={2}
              value={ruleDesc}
              onChange={(e) => setRuleDesc(e.target.value)}
              placeholder="Explain when this rule should apply…"
              className="w-full rounded-lg border border-border-default bg-surface p-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rule-cond" className="block text-xs font-medium text-ink mb-1">
                Condition
              </label>
              <select
                id="rule-cond"
                value={ruleCondition}
                onChange={(e) => setRuleCondition(e.target.value as 'amount_lt' | 'amount_between' | 'amount_gt')}
                className="w-full h-9 rounded-lg border border-border-default bg-surface px-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="amount_lt">Under amount</option>
                <option value="amount_between">Between min and max</option>
                <option value="amount_gt">Over amount</option>
              </select>
            </div>
            <div>
              <label htmlFor="rule-action" className="block text-xs font-medium text-ink mb-1">
                Action
              </label>
              <select
                id="rule-action"
                value={ruleAction}
                onChange={(e) => {
                  const next = e.target.value as RuleActionType;
                  setRuleAction(next);
                  setRuleRole(next === 'admin_approval' ? 'Admin' : next === 'manager_approval' ? 'Manager' : 'System');
                }}
                className="w-full h-9 rounded-lg border border-border-default bg-surface px-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="auto_refund">Auto-refund</option>
                <option value="manager_approval">Manager approval</option>
                <option value="admin_approval">Admin approval</option>
                <option value="escalate_human">Send to a person</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {ruleCondition !== 'amount_lt' && (
              <div>
                <label htmlFor="rule-min" className="block text-xs font-medium text-ink mb-1">
                  Min ($)
                </label>
                <input
                  id="rule-min"
                  type="number"
                  min="0"
                  value={ruleMin}
                  onChange={(e) => setRuleMin(e.target.value)}
                  className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            )}
            {ruleCondition !== 'amount_gt' && (
              <div>
                <label htmlFor="rule-max" className="block text-xs font-medium text-ink mb-1">
                  Max ($)
                </label>
                <input
                  id="rule-max"
                  type="number"
                  min="0"
                  value={ruleMax}
                  onChange={(e) => setRuleMax(e.target.value)}
                  className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
