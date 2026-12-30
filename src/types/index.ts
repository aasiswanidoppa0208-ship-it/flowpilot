export type UserRole = 'Admin' | 'Manager' | 'Agent';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  avatarInitials: string;
  active: boolean;
  lastActiveAt: string;
}

export type RequestStatus =
  | 'Processing'
  | 'Auto-Resolved'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Escalated'
  | 'Needs Info';

export type RequestPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type RequestCategory =
  | 'Refund'
  | 'Billing Inquiry'
  | 'Order Issue'
  | 'Subscription'
  | 'Duplicate Charge';

export type AgentStepKey =
  | 'classify'
  | 'extract'
  | 'customer_lookup'
  | 'order_check'
  | 'payment_check'
  | 'apply_rules'
  | 'decision'
  | 'draft_reply';

export type AgentStepStatus = 'pending' | 'running' | 'passed' | 'warning' | 'blocked' | 'failed' | 'skipped';

export interface AgentStep {
  key: AgentStepKey;
  label: string;
  source: string;
  status: AgentStepStatus;
  reason: string;
  result: string;
  timestamp: string;
  durationMs?: number;
}

export interface ExtractedDetails {
  intent: string;
  customerEmail?: string;
  customerName?: string;
  orderId?: string;
  amount?: number;
  currency: string;
  reason?: string;
  channel: 'Email' | 'Chat' | 'Helpdesk' | 'Web Form';
  missingFields: string[];
  conflictingFields: string[];
  promptInjectionDetected: boolean;
  promptInjectionFlags: string[];
}

export interface InternalNote {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt: string;
}

export interface ProposedAction {
  type: 'refund' | 'partial_refund' | 'escalate' | 'request_info' | 'no_action';
  label: string;
  amount?: number;
  orderId?: string;
  matchingRuleId?: string;
  matchingRuleName?: string;
  requiredRole?: UserRole | 'System';
  evidence: string[];
}

export interface ApprovalDecision {
  status: 'approved' | 'edited' | 'rejected';
  decidedById: string;
  decidedByName: string;
  decidedByRole: UserRole;
  decidedAt: string;
  comment: string;
  originalAmount?: number;
  finalAmount?: number;
}

export interface SupportRequest {
  id: string;
  subject: string;
  customerMessage: string;
  customerId?: string;
  customerName: string;
  customerEmail: string;
  category: RequestCategory;
  priority: RequestPriority;
  status: RequestStatus;
  ownerId: string;
  ownerName: string;
  channel: 'Email' | 'Chat' | 'Helpdesk' | 'Web Form';
  orderId?: string;
  amount?: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolutionMinutes?: number;
  extracted: ExtractedDetails;
  steps: AgentStep[];
  proposedAction?: ProposedAction;
  approval?: ApprovalDecision;
  draftReply?: string;
  replySentAt?: string;
  notes: InternalNote[];
  tags: string[];
}

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  company: string;
  tier: 'Standard' | 'Pro' | 'Enterprise';
  lifetimeValue: number;
  accountStatus: 'Active' | 'Flagged' | 'VIP';
  pastRefundCount: number;
  joinedAt: string;
}

export interface OrderRecord {
  id: string;
  customerId: string;
  customerEmail: string;
  itemSummary: string;
  totalAmount: number;
  currency: string;
  status: 'Delivered' | 'Shipped' | 'Processing' | 'Cancelled' | 'Refunded';
  orderedAt: string;
  deliveredAt?: string;
  eligibleForRefund: boolean;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  method: string;
  status: 'Succeeded' | 'Refunded' | 'Partially Refunded' | 'Disputed' | 'Pending';
  refundedAmount: number;
  paidAt: string;
  refundedAt?: string;
  transactionRef: string;
}

export type RuleActionType =
  | 'auto_refund'
  | 'manager_approval'
  | 'admin_approval'
  | 'escalate_human';

export interface WorkflowRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  priorityOrder: number;
  category: 'Refund' | 'Safety' | 'Data Quality' | 'Custom';
  conditionType:
    | 'amount_lt'
    | 'amount_between'
    | 'amount_gt'
    | 'duplicate_refund'
    | 'missing_or_conflict'
    | 'disconnected_tool';
  minAmount?: number;
  maxAmount?: number;
  action: RuleActionType;
  requiredRole: UserRole | 'System';
  requireAllChecksPass: boolean;
  isSystemLocked?: boolean;
  updatedAt: string;
  updatedBy: string;
}

export type IntegrationType = 'CRM' | 'Email' | 'Helpdesk' | 'Payments';

export interface Integration {
  id: string;
  name: string;
  provider: string;
  type: IntegrationType;
  description: string;
  connected: boolean;
  status: 'Connected' | 'Disconnected' | 'Warning';
  lastSyncedAt?: string;
  recordsSynced: number;
  latencyMs?: number;
  scopes: string[];
}

export type AuditActionType =
  | 'request.created'
  | 'agent.step_completed'
  | 'refund.auto_issued'
  | 'approval.requested'
  | 'approval.approved'
  | 'approval.edited'
  | 'approval.rejected'
  | 'request.escalated'
  | 'request.note_added'
  | 'reply.sent'
  | 'rule.created'
  | 'rule.updated'
  | 'rule.toggled'
  | 'rule.deleted'
  | 'integration.connected'
  | 'integration.disconnected'
  | 'automation.paused'
  | 'automation.resumed'
  | 'security.prompt_injection_blocked'
  | 'user.created'
  | 'user.role_changed'
  | 'settings.updated'
  | 'demo.reset';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'AI Agent' | 'System';
  action: AuditActionType;
  entityType: 'Request' | 'Rule' | 'Integration' | 'System' | 'User' | 'Settings';
  entityId: string;
  summary: string;
  details?: string;
}

export interface WorkspacePreferences {
  workspaceName: string;
  currency: string;
  slaTargetHours: number;
  autoDraftReplies: boolean;
  emailNotifications: boolean;
  theme: 'light' | 'dark';
  tourCompleted: boolean;
}

export interface AppState {
  currentUserId: string | null;
  automationPaused: boolean;
  automationPausedBy?: string;
  automationPausedAt?: string;
  automationPauseReason?: string;
  users: User[];
  requests: SupportRequest[];
  customers: CustomerRecord[];
  orders: OrderRecord[];
  payments: PaymentRecord[];
  rules: WorkflowRule[];
  integrations: Integration[];
  auditLog: AuditLogEntry[];
  preferences: WorkspacePreferences;
}

export interface RuleSimulationInput {
  amount: number;
  hasMissingData: boolean;
  hasConflictingData: boolean;
  isDuplicateRefund: boolean;
  hasDisconnectedTool: boolean;
  automationPaused: boolean;
}

export interface RuleSimulationResult {
  matchedRule?: WorkflowRule;
  outcome: 'auto_refund' | 'manager_approval' | 'admin_approval' | 'escalate_human' | 'paused';
  outcomeLabel: string;
  requiredRole: UserRole | 'System';
  explanation: string;
  checks: { label: string; passed: boolean; note: string }[];
}
