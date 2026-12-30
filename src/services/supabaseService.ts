import { supabase } from './supabaseClient';
import type {
  AppState,
  AuditLogEntry,
  CustomerRecord,
  Integration,
  OrderRecord,
  PaymentRecord,
  SupportRequest,
  User,
  WorkflowRule,
  WorkspacePreferences,
} from '../types';

// Row mapping helpers (snake_case DB columns <-> camelCase domain types)

function userToRow(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    title: u.title,
    avatar_initials: u.avatarInitials,
    active: u.active,
    last_active_at: u.lastActiveAt,
  };
}

function rowToUser(r: Record<string, unknown>): User {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    role: r.role as User['role'],
    title: String(r.title ?? ''),
    avatarInitials: String(r.avatar_initials),
    active: Boolean(r.active),
    lastActiveAt: String(r.last_active_at),
  };
}

function integrationToRow(i: Integration) {
  return {
    id: i.id,
    name: i.name,
    provider: i.provider,
    type: i.type,
    description: i.description,
    connected: i.connected,
    status: i.status,
    last_synced_at: i.lastSyncedAt ?? null,
    records_synced: i.recordsSynced,
    latency_ms: i.latencyMs ?? null,
    scopes: i.scopes,
  };
}

function rowToIntegration(r: Record<string, unknown>): Integration {
  return {
    id: String(r.id),
    name: String(r.name),
    provider: String(r.provider),
    type: r.type as Integration['type'],
    description: String(r.description ?? ''),
    connected: Boolean(r.connected),
    status: r.status as Integration['status'],
    lastSyncedAt: r.last_synced_at ? String(r.last_synced_at) : undefined,
    recordsSynced: Number(r.records_synced ?? 0),
    latencyMs: r.latency_ms === null || r.latency_ms === undefined ? undefined : Number(r.latency_ms),
    scopes: Array.isArray(r.scopes) ? (r.scopes as string[]) : [],
  };
}

function ruleToRow(rule: WorkflowRule) {
  return {
    id: rule.id,
    name: rule.name,
    description: rule.description,
    enabled: rule.enabled,
    priority_order: rule.priorityOrder,
    category: rule.category,
    condition_type: rule.conditionType,
    min_amount: rule.minAmount ?? null,
    max_amount: rule.maxAmount ?? null,
    action: rule.action,
    required_role: rule.requiredRole,
    require_all_checks_pass: rule.requireAllChecksPass,
    is_system_locked: Boolean(rule.isSystemLocked),
    updated_at: rule.updatedAt,
    updated_by: rule.updatedBy,
  };
}

function rowToRule(r: Record<string, unknown>): WorkflowRule {
  return {
    id: String(r.id),
    name: String(r.name),
    description: String(r.description ?? ''),
    enabled: Boolean(r.enabled),
    priorityOrder: Number(r.priority_order),
    category: r.category as WorkflowRule['category'],
    conditionType: r.condition_type as WorkflowRule['conditionType'],
    minAmount: r.min_amount === null || r.min_amount === undefined ? undefined : Number(r.min_amount),
    maxAmount: r.max_amount === null || r.max_amount === undefined ? undefined : Number(r.max_amount),
    action: r.action as WorkflowRule['action'],
    requiredRole: r.required_role as WorkflowRule['requiredRole'],
    requireAllChecksPass: Boolean(r.require_all_checks_pass),
    isSystemLocked: Boolean(r.is_system_locked),
    updatedAt: String(r.updated_at),
    updatedBy: String(r.updated_by),
  };
}

function customerToRow(c: CustomerRecord) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    company: c.company,
    tier: c.tier,
    lifetime_value: c.lifetimeValue,
    account_status: c.accountStatus,
    past_refund_count: c.pastRefundCount,
    joined_at: c.joinedAt,
  };
}

function rowToCustomer(r: Record<string, unknown>): CustomerRecord {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    company: String(r.company ?? ''),
    tier: r.tier as CustomerRecord['tier'],
    lifetimeValue: Number(r.lifetime_value ?? 0),
    accountStatus: r.account_status as CustomerRecord['accountStatus'],
    pastRefundCount: Number(r.past_refund_count ?? 0),
    joinedAt: String(r.joined_at),
  };
}

function orderToRow(o: OrderRecord) {
  return {
    id: o.id,
    customer_id: o.customerId,
    customer_email: o.customerEmail,
    item_summary: o.itemSummary,
    total_amount: o.totalAmount,
    currency: o.currency,
    status: o.status,
    ordered_at: o.orderedAt,
    delivered_at: o.deliveredAt ?? null,
    eligible_for_refund: o.eligibleForRefund,
  };
}

function rowToOrder(r: Record<string, unknown>): OrderRecord {
  return {
    id: String(r.id),
    customerId: String(r.customer_id),
    customerEmail: String(r.customer_email),
    itemSummary: String(r.item_summary),
    totalAmount: Number(r.total_amount ?? 0),
    currency: String(r.currency ?? 'USD'),
    status: r.status as OrderRecord['status'],
    orderedAt: String(r.ordered_at),
    deliveredAt: r.delivered_at ? String(r.delivered_at) : undefined,
    eligibleForRefund: Boolean(r.eligible_for_refund),
  };
}

function paymentToRow(p: PaymentRecord) {
  return {
    id: p.id,
    order_id: p.orderId,
    amount: p.amount,
    currency: p.currency,
    method: p.method,
    status: p.status,
    refunded_amount: p.refundedAmount,
    paid_at: p.paidAt,
    refunded_at: p.refundedAt ?? null,
    transaction_ref: p.transactionRef,
  };
}

function rowToPayment(r: Record<string, unknown>): PaymentRecord {
  return {
    id: String(r.id),
    orderId: String(r.order_id),
    amount: Number(r.amount ?? 0),
    currency: String(r.currency ?? 'USD'),
    method: String(r.method),
    status: r.status as PaymentRecord['status'],
    refundedAmount: Number(r.refunded_amount ?? 0),
    paidAt: String(r.paid_at),
    refundedAt: r.refunded_at ? String(r.refunded_at) : undefined,
    transactionRef: String(r.transaction_ref),
  };
}

function requestToRow(req: SupportRequest) {
  return {
    id: req.id,
    subject: req.subject,
    customer_message: req.customerMessage,
    customer_id: req.customerId ?? null,
    customer_name: req.customerName,
    customer_email: req.customerEmail,
    category: req.category,
    priority: req.priority,
    status: req.status,
    owner_id: req.ownerId || null,
    owner_name: req.ownerName,
    channel: req.channel,
    order_id: req.orderId ?? null,
    amount: req.amount ?? null,
    created_at: req.createdAt,
    updated_at: req.updatedAt,
    resolved_at: req.resolvedAt ?? null,
    resolution_minutes: req.resolutionMinutes ?? null,
    extracted: req.extracted,
    steps: req.steps,
    proposed_action: req.proposedAction ?? null,
    approval: req.approval ?? null,
    draft_reply: req.draftReply ?? null,
    reply_sent_at: req.replySentAt ?? null,
    notes: req.notes,
    tags: req.tags,
  };
}

function rowToRequest(r: Record<string, unknown>): SupportRequest {
  return {
    id: String(r.id),
    subject: String(r.subject),
    customerMessage: String(r.customer_message),
    customerId: r.customer_id ? String(r.customer_id) : undefined,
    customerName: String(r.customer_name),
    customerEmail: String(r.customer_email),
    category: r.category as SupportRequest['category'],
    priority: r.priority as SupportRequest['priority'],
    status: r.status as SupportRequest['status'],
    ownerId: r.owner_id ? String(r.owner_id) : '',
    ownerName: String(r.owner_name),
    channel: r.channel as SupportRequest['channel'],
    orderId: r.order_id ? String(r.order_id) : undefined,
    amount: r.amount === null || r.amount === undefined ? undefined : Number(r.amount),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    resolvedAt: r.resolved_at ? String(r.resolved_at) : undefined,
    resolutionMinutes:
      r.resolution_minutes === null || r.resolution_minutes === undefined
        ? undefined
        : Number(r.resolution_minutes),
    extracted: r.extracted as SupportRequest['extracted'],
    steps: Array.isArray(r.steps) ? (r.steps as SupportRequest['steps']) : [],
    proposedAction: (r.proposed_action ?? undefined) as SupportRequest['proposedAction'],
    approval: (r.approval ?? undefined) as SupportRequest['approval'],
    draftReply: r.draft_reply ? String(r.draft_reply) : undefined,
    replySentAt: r.reply_sent_at ? String(r.reply_sent_at) : undefined,
    notes: Array.isArray(r.notes) ? (r.notes as SupportRequest['notes']) : [],
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
  };
}

function auditToRow(a: AuditLogEntry) {
  return {
    id: a.id,
    timestamp: a.timestamp,
    actor_id: a.actorId,
    actor_name: a.actorName,
    actor_role: a.actorRole,
    action: a.action,
    entity_type: a.entityType,
    entity_id: a.entityId,
    summary: a.summary,
    details: a.details ?? null,
  };
}

function rowToAudit(r: Record<string, unknown>): AuditLogEntry {
  return {
    id: String(r.id),
    timestamp: String(r.timestamp),
    actorId: String(r.actor_id),
    actorName: String(r.actor_name),
    actorRole: r.actor_role as AuditLogEntry['actorRole'],
    action: r.action as AuditLogEntry['action'],
    entityType: r.entity_type as AuditLogEntry['entityType'],
    entityId: String(r.entity_id),
    summary: String(r.summary),
    details: r.details ? String(r.details) : undefined,
  };
}

function settingsToRow(
  prefs: WorkspacePreferences,
  automation: {
    automationPaused: boolean;
    automationPausedBy?: string;
    automationPausedAt?: string;
    automationPauseReason?: string;
  }
) {
  return {
    id: 'default',
    workspace_name: prefs.workspaceName,
    currency: prefs.currency,
    sla_target_hours: prefs.slaTargetHours,
    auto_draft_replies: prefs.autoDraftReplies,
    email_notifications: prefs.emailNotifications,
    theme: prefs.theme,
    tour_completed: prefs.tourCompleted,
    automation_paused: automation.automationPaused,
    automation_paused_by: automation.automationPausedBy ?? null,
    automation_paused_at: automation.automationPausedAt ?? null,
    automation_pause_reason: automation.automationPauseReason ?? null,
    updated_at: new Date().toISOString(),
  };
}

export async function loadWorkspaceFromSupabase(): Promise<{
  isEmpty: boolean;
  data?: Omit<AppState, 'currentUserId'>;
}> {
  if (!supabase) throw new Error('Supabase client is not configured.');

  const [
    settingsRes,
    usersRes,
    integrationsRes,
    rulesRes,
    customersRes,
    ordersRes,
    paymentsRes,
    requestsRes,
    auditRes,
  ] = await Promise.all([
    supabase.from('workspace_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('workspace_users').select('*').order('id'),
    supabase.from('integrations').select('*').order('id'),
    supabase.from('workflow_rules').select('*').order('priority_order'),
    supabase.from('customers').select('*').order('id'),
    supabase.from('orders').select('*').order('id'),
    supabase.from('payments').select('*').order('id'),
    supabase.from('support_requests').select('*').order('created_at', { ascending: false }),
    supabase.from('audit_log').select('*').order('timestamp', { ascending: false }),
  ]);

  const firstError =
    settingsRes.error ??
    usersRes.error ??
    integrationsRes.error ??
    rulesRes.error ??
    customersRes.error ??
    ordersRes.error ??
    paymentsRes.error ??
    requestsRes.error ??
    auditRes.error;

  if (firstError) throw firstError;

  const isEmpty = !settingsRes.data && (usersRes.data?.length ?? 0) === 0;
  if (isEmpty) {
    return { isEmpty: true };
  }

  const s = settingsRes.data as Record<string, unknown> | null;
  const preferences: WorkspacePreferences = {
    workspaceName: String(s?.workspace_name ?? 'FlowPilot Operations'),
    currency: String(s?.currency ?? 'USD'),
    slaTargetHours: Number(s?.sla_target_hours ?? 4),
    autoDraftReplies: Boolean(s?.auto_draft_replies ?? true),
    emailNotifications: Boolean(s?.email_notifications ?? true),
    theme: s?.theme === 'dark' ? 'dark' : 'light',
    tourCompleted: Boolean(s?.tour_completed ?? false),
  };

  return {
    isEmpty: false,
    data: {
      automationPaused: Boolean(s?.automation_paused ?? false),
      automationPausedBy: s?.automation_paused_by ? String(s.automation_paused_by) : undefined,
      automationPausedAt: s?.automation_paused_at ? String(s.automation_paused_at) : undefined,
      automationPauseReason: s?.automation_pause_reason ? String(s.automation_pause_reason) : undefined,
      preferences,
      users: (usersRes.data ?? []).map((r) => rowToUser(r as Record<string, unknown>)),
      integrations: (integrationsRes.data ?? []).map((r) => rowToIntegration(r as Record<string, unknown>)),
      rules: (rulesRes.data ?? []).map((r) => rowToRule(r as Record<string, unknown>)),
      customers: (customersRes.data ?? []).map((r) => rowToCustomer(r as Record<string, unknown>)),
      orders: (ordersRes.data ?? []).map((r) => rowToOrder(r as Record<string, unknown>)),
      payments: (paymentsRes.data ?? []).map((r) => rowToPayment(r as Record<string, unknown>)),
      requests: (requestsRes.data ?? []).map((r) => rowToRequest(r as Record<string, unknown>)),
      auditLog: (auditRes.data ?? []).map((r) => rowToAudit(r as Record<string, unknown>)),
    },
  };
}

export async function seedWorkspaceToSupabase(state: AppState): Promise<void> {
  if (!supabase) return;

  // Insert in foreign-key dependency order
  const r1 = await supabase
    .from('workspace_settings')
    .upsert(settingsToRow(state.preferences, state));
  if (r1.error) throw r1.error;

  const r2 = await supabase.from('workspace_users').upsert(state.users.map(userToRow));
  if (r2.error) throw r2.error;

  const r3 = await supabase.from('integrations').upsert(state.integrations.map(integrationToRow));
  if (r3.error) throw r3.error;

  const r4 = await supabase.from('workflow_rules').upsert(state.rules.map(ruleToRow));
  if (r4.error) throw r4.error;

  const r5 = await supabase.from('customers').upsert(state.customers.map(customerToRow));
  if (r5.error) throw r5.error;

  const r6 = await supabase.from('orders').upsert(state.orders.map(orderToRow));
  if (r6.error) throw r6.error;

  const r7 = await supabase.from('payments').upsert(state.payments.map(paymentToRow));
  if (r7.error) throw r7.error;

  const r8 = await supabase.from('support_requests').upsert(state.requests.map(requestToRow));
  if (r8.error) throw r8.error;

  const r9 = await supabase.from('audit_log').upsert(state.auditLog.map(auditToRow));
  if (r9.error) throw r9.error;
}

export async function resetWorkspaceInSupabase(freshState: AppState): Promise<void> {
  if (!supabase) return;
  // Clear child tables first, then re-seed
  await supabase.from('audit_log').delete().neq('id', '');
  await supabase.from('support_requests').delete().neq('id', '');
  await supabase.from('payments').delete().neq('id', '');
  await supabase.from('orders').delete().neq('id', '');
  await supabase.from('customers').delete().neq('id', '');
  await supabase.from('workflow_rules').delete().neq('id', '');
  await supabase.from('integrations').delete().neq('id', '');
  await supabase.from('workspace_users').delete().neq('id', '');
  await seedWorkspaceToSupabase(freshState);
}

// Targeted mutation helpers (called safely in the background after optimistic state updates)
export function syncSettings(
  prefs: WorkspacePreferences,
  automation: {
    automationPaused: boolean;
    automationPausedBy?: string;
    automationPausedAt?: string;
    automationPauseReason?: string;
  }
) {
  if (!supabase) return;
  void supabase
    .from('workspace_settings')
    .upsert(settingsToRow(prefs, automation))
    .then(({ error }) => error && console.warn('Supabase sync settings failed:', error.message));
}

export function syncRequest(req: SupportRequest) {
  if (!supabase) return;
  void supabase
    .from('support_requests')
    .upsert(requestToRow(req))
    .then(({ error }) => error && console.warn('Supabase sync request failed:', error.message));
}

export function syncOrder(order: OrderRecord) {
  if (!supabase) return;
  void supabase
    .from('orders')
    .upsert(orderToRow(order))
    .then(({ error }) => error && console.warn('Supabase sync order failed:', error.message));
}

export function syncPayment(payment: PaymentRecord) {
  if (!supabase) return;
  void supabase
    .from('payments')
    .upsert(paymentToRow(payment))
    .then(({ error }) => error && console.warn('Supabase sync payment failed:', error.message));
}

export function syncRule(rule: WorkflowRule) {
  if (!supabase) return;
  void supabase
    .from('workflow_rules')
    .upsert(ruleToRow(rule))
    .then(({ error }) => error && console.warn('Supabase sync rule failed:', error.message));
}

export function deleteRuleRow(ruleId: string) {
  if (!supabase) return;
  void supabase
    .from('workflow_rules')
    .delete()
    .eq('id', ruleId)
    .then(({ error }) => error && console.warn('Supabase delete rule failed:', error.message));
}

export function syncIntegration(integration: Integration) {
  if (!supabase) return;
  void supabase
    .from('integrations')
    .upsert(integrationToRow(integration))
    .then(({ error }) => error && console.warn('Supabase sync integration failed:', error.message));
}

export function syncUser(user: User) {
  if (!supabase) return;
  void supabase
    .from('workspace_users')
    .upsert(userToRow(user))
    .then(({ error }) => error && console.warn('Supabase sync user failed:', error.message));
}

export function syncAuditEntries(entries: AuditLogEntry[]) {
  if (!supabase || entries.length === 0) return;
  void supabase
    .from('audit_log')
    .upsert(entries.map(auditToRow))
    .then(({ error }) => error && console.warn('Supabase sync audit failed:', error.message));
}
