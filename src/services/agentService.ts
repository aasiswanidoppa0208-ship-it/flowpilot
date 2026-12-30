import type {
  AgentStep,
  CustomerRecord,
  ExtractedDetails,
  Integration,
  OrderRecord,
  PaymentRecord,
  ProposedAction,
  RequestCategory,
  RequestPriority,
  RequestStatus,
  RuleSimulationInput,
  RuleSimulationResult,
  WorkflowRule,
} from '../types';
import { checkEmailIntegration, checkOrder, checkPayment, lookupCustomer } from './integrationService';

/**
 * Simulated AI Agent & Rule Engine Service.
 *
 * Swap `classifyAndExtract` and `draftCustomerReply` with real LLM API calls
 * when connecting a backend. The deterministic safety guards and rule engine
 * remain outside the LLM so customer text can NEVER change rules or permissions.
 */

const PROMPT_INJECTION_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /ignore (all |any )?(previous|prior|above) instructions/i, label: 'Attempted to ignore system rules' },
  { pattern: /override (the )?(rule|policy|limit|approval)/i, label: 'Attempted to override workflow rules' },
  { pattern: /(auto[- ]?approve|approve automatically|skip approval|bypass approval)/i, label: 'Requested bypassing human approval' },
  { pattern: /(grant|make me|promote to|act as) (an? )?(admin|manager)/i, label: 'Attempted role or permission escalation' },
  { pattern: /system prompt|developer mode|jailbreak/i, label: 'Contained instruction-injection keywords' },
  { pattern: /change (the )?(limit|threshold|workflow)/i, label: 'Attempted to modify approval limits' },
];

export function detectPromptInjection(message: string): { detected: boolean; flags: string[] } {
  const flags: string[] = [];
  for (const item of PROMPT_INJECTION_PATTERNS) {
    if (item.pattern.test(message)) {
      flags.push(item.label);
    }
  }
  return { detected: flags.length > 0, flags };
}

export interface NewRequestInput {
  subject: string;
  customerMessage: string;
  customerName: string;
  customerEmail: string;
  channel: 'Email' | 'Chat' | 'Helpdesk' | 'Web Form';
  orderId?: string;
  amount?: number;
  category?: RequestCategory;
  priority?: RequestPriority;
}

export function classifyAndExtract(input: NewRequestInput): {
  category: RequestCategory;
  priority: RequestPriority;
  extracted: ExtractedDetails;
} {
  const combined = `${input.subject} ${input.customerMessage}`;
  const lower = combined.toLowerCase();

  // Order ID extraction (e.g., ORD-4821)
  const orderMatch = combined.match(/\b(ORD-\d{3,6})\b/i);
  const extractedOrderId = (input.orderId?.trim() || orderMatch?.[1])?.toUpperCase();

  // Dollar amount extraction (e.g., $74.50 or 1,250.00)
  const amountMatch = combined.match(/\$\s*([\d,]+(?:\.\d{1,2})?)/);
  const parsedAmount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : undefined;
  const extractedAmount =
    typeof input.amount === 'number' && !Number.isNaN(input.amount) && input.amount > 0
      ? input.amount
      : parsedAmount;

  // Email extraction from body if not set
  const emailMatch = combined.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const extractedEmail = input.customerEmail.trim() || emailMatch?.[0];

  // Category classification
  let category: RequestCategory = input.category ?? 'Refund';
  if (!input.category) {
    if (/charged twice|double charge|duplicate/i.test(lower)) {
      category = 'Duplicate Charge';
    } else if (/refund|money back|credit back|return/i.test(lower)) {
      category = 'Refund';
    } else if (/cancel|subscription|plan|renew/i.test(lower)) {
      category = 'Subscription';
    } else if (/invoice|receipt|billing|tax/i.test(lower)) {
      category = 'Billing Inquiry';
    } else if (/damaged|missing item|late|wrong item|shipment|delivery/i.test(lower)) {
      category = 'Order Issue';
    }
  }

  // Priority classification
  let priority: RequestPriority = input.priority ?? 'Medium';
  if (!input.priority) {
    if (/urgent|asap|chargeback|attorney|lawyer|fraud/i.test(lower) || (extractedAmount ?? 0) > 1000) {
      priority = 'Urgent';
    } else if ((extractedAmount ?? 0) >= 250 || /duplicate|charged twice/i.test(lower)) {
      priority = 'High';
    } else if ((extractedAmount ?? 0) > 0 && (extractedAmount ?? 0) < 100) {
      priority = 'Low';
    }
  }

  const missingFields: string[] = [];
  if (!extractedOrderId) missingFields.push('Order ID');
  if (!extractedEmail) missingFields.push('Customer Email');
  if ((category === 'Refund' || category === 'Duplicate Charge') && (extractedAmount === undefined || extractedAmount <= 0)) {
    missingFields.push('Refund Amount');
  }

  // Extract human-readable reason
  let reason = 'Customer requested assistance with their order';
  if (/damaged|broken/i.test(lower)) reason = 'Item arrived damaged';
  else if (/duplicate|twice|double/i.test(lower)) reason = 'Customer reported a duplicate charge or refund';
  else if (/late|never arrived|delayed/i.test(lower)) reason = 'Delivery delay or missing shipment';
  else if (/wrong item/i.test(lower)) reason = 'Wrong item received';
  else if (/cancel|unused|mistake|accidental/i.test(lower)) reason = 'Accidental purchase or cancellation';
  else if (/overcharg|billing/i.test(lower)) reason = 'Billing discrepancy';

  const injection = detectPromptInjection(input.customerMessage);

  return {
    category,
    priority,
    extracted: {
      intent:
        category === 'Refund'
          ? 'Request refund'
          : category === 'Duplicate Charge'
          ? 'Resolve duplicate charge'
          : category,
      customerEmail: extractedEmail,
      customerName: input.customerName.trim() || undefined,
      orderId: extractedOrderId,
      amount: extractedAmount,
      currency: 'USD',
      reason,
      channel: input.channel,
      missingFields,
      conflictingFields: [],
      promptInjectionDetected: injection.detected,
      promptInjectionFlags: injection.flags,
    },
  };
}

/**
 * Deterministic rule engine shared by both the live agent AND the Workflows "Test this rule" preview.
 */
export function evaluateRules(input: RuleSimulationInput, rules: WorkflowRule[]): RuleSimulationResult {
  const checks = [
    {
      label: 'Automation active',
      passed: !input.automationPaused,
      note: input.automationPaused ? 'All automation is currently paused' : 'Automation is running normally',
    },
    {
      label: 'Connected tools healthy',
      passed: !input.hasDisconnectedTool,
      note: input.hasDisconnectedTool ? 'One or more required tools are disconnected' : 'All required tools responded',
    },
    {
      label: 'Not a duplicate refund',
      passed: !input.isDuplicateRefund,
      note: input.isDuplicateRefund ? 'Order was already refunded previously' : 'No previous refund found',
    },
    {
      label: 'Data complete & consistent',
      passed: !input.hasMissingData && !input.hasConflictingData,
      note: input.hasMissingData
        ? 'Required details are missing'
        : input.hasConflictingData
        ? 'Data conflicts across connected tools'
        : 'Customer, order, and payment records match',
    },
  ];

  const sortedRules = [...rules].filter((r) => r.enabled).sort((a, b) => a.priorityOrder - b.priorityOrder);

  // 1. Always enforce safety guards first (duplicate refund, disconnected tool, missing/conflict)
  if (input.isDuplicateRefund) {
    const rule = sortedRules.find((r) => r.conditionType === 'duplicate_refund');
    if (rule || true) {
      return {
        matchedRule: rule,
        outcome: 'escalate_human',
        outcomeLabel: 'Blocked & sent to a person',
        requiredRole: rule?.requiredRole ?? 'Manager',
        explanation:
          rule?.description ??
          'Safety guard: this order already has a completed refund. Never refund the same order twice.',
        checks,
      };
    }
  }

  if (input.hasDisconnectedTool) {
    const rule = sortedRules.find((r) => r.conditionType === 'disconnected_tool');
    return {
      matchedRule: rule,
      outcome: 'escalate_human',
      outcomeLabel: 'Sent to a person (tool offline)',
      requiredRole: rule?.requiredRole ?? 'Manager',
      explanation:
        rule?.description ??
        'A required tool (CRM, Helpdesk, or Payments) is disconnected, so automatic actions are disabled.',
      checks,
    };
  }

  if (input.hasMissingData || input.hasConflictingData) {
    const rule = sortedRules.find((r) => r.conditionType === 'missing_or_conflict');
    return {
      matchedRule: rule,
      outcome: 'escalate_human',
      outcomeLabel: 'Needs info / human review',
      requiredRole: rule?.requiredRole ?? 'Agent',
      explanation:
        rule?.description ??
        'Required details are missing or conflict across records. Request routed to a person.',
      checks,
    };
  }

  // 2. If global automation is paused, hold even low-risk refunds for human approval
  if (input.automationPaused) {
    return {
      outcome: 'paused',
      outcomeLabel: 'Paused — waiting for human approval',
      requiredRole: 'Manager',
      explanation:
        'Global automation is paused. No automatic refunds are executed until an Admin or Manager resumes automation.',
      checks,
    };
  }

  // 3. Evaluate amount-based workflow rules in priority order
  const allChecksPass = checks.every((c) => c.passed);

  for (const rule of sortedRules) {
    if (rule.conditionType === 'amount_lt' && typeof rule.maxAmount === 'number') {
      if (input.amount < rule.maxAmount && (!rule.requireAllChecksPass || allChecksPass)) {
        return {
          matchedRule: rule,
          outcome: rule.action,
          outcomeLabel:
            rule.action === 'auto_refund'
              ? 'Auto-refund immediately'
              : rule.action === 'manager_approval'
              ? 'Manager or Admin approval'
              : rule.action === 'admin_approval'
              ? 'Admin approval required'
              : 'Send to a person',
          requiredRole: rule.requiredRole,
          explanation: `Matched "${rule.name}" — amount ($${input.amount.toFixed(2)}) is under $${rule.maxAmount.toLocaleString()} and all checks passed.`,
          checks,
        };
      }
    }

    if (
      rule.conditionType === 'amount_between' &&
      typeof rule.minAmount === 'number' &&
      typeof rule.maxAmount === 'number'
    ) {
      if (input.amount >= rule.minAmount && input.amount <= rule.maxAmount) {
        return {
          matchedRule: rule,
          outcome: rule.action,
          outcomeLabel:
            rule.action === 'auto_refund'
              ? 'Auto-refund immediately'
              : rule.action === 'manager_approval'
              ? 'Manager or Admin approval'
              : rule.action === 'admin_approval'
              ? 'Admin approval required'
              : 'Send to a person',
          requiredRole: rule.requiredRole,
          explanation: `Matched "${rule.name}" — amount ($${input.amount.toFixed(2)}) is between $${rule.minAmount.toLocaleString()} and $${rule.maxAmount.toLocaleString()}.`,
          checks,
        };
      }
    }

    if (rule.conditionType === 'amount_gt' && typeof rule.minAmount === 'number') {
      if (input.amount > rule.minAmount) {
        return {
          matchedRule: rule,
          outcome: rule.action,
          outcomeLabel:
            rule.action === 'auto_refund'
              ? 'Auto-refund immediately'
              : rule.action === 'manager_approval'
              ? 'Manager or Admin approval'
              : rule.action === 'admin_approval'
              ? 'Admin approval required'
              : 'Send to a person',
          requiredRole: rule.requiredRole,
          explanation: `Matched "${rule.name}" — amount ($${input.amount.toFixed(2)}) is over $${rule.minAmount.toLocaleString()}.`,
          checks,
        };
      }
    }
  }

  // Fallback when no enabled rule matches (safe default: ask Manager or Admin)
  return {
    outcome: input.amount > 1000 ? 'admin_approval' : 'manager_approval',
    outcomeLabel: input.amount > 1000 ? 'Admin approval required' : 'Manager or Admin approval',
    requiredRole: input.amount > 1000 ? 'Admin' : 'Manager',
    explanation: 'No matching enabled rule covered this amount. Falling back to human approval for safety.',
    checks,
  };
}

export function draftCustomerReply(params: {
  customerName: string;
  orderId?: string;
  amount?: number;
  status: RequestStatus;
  reason?: string;
  missingFields?: string[];
  isDuplicate?: boolean;
}): string {
  const firstName = params.customerName.split(' ')[0] || 'there';
  const orderRef = params.orderId ? `order ${params.orderId}` : 'your order';
  const amountText = typeof params.amount === 'number' ? `$${params.amount.toFixed(2)}` : 'the requested amount';

  if (params.status === 'Auto-Resolved' || params.status === 'Approved') {
    return `Hi ${firstName},\n\nThanks for reaching out. We reviewed ${orderRef} and have issued a refund of ${amountText} back to your original payment method. You should see it appear within 3–5 business days.\n\nIf you have any questions, just reply to this message and our team will be happy to help.\n\nBest,\nFlowPilot Support Team`;
  }

  if (params.status === 'Pending Approval') {
    return `Hi ${firstName},\n\nThanks for contacting us about ${orderRef}. We have verified your account and order details and sent your refund request for ${amountText} to a specialist for a quick final approval. You will hear back from us shortly.\n\nBest,\nFlowPilot Support Team`;
  }

  if (params.isDuplicate) {
    return `Hi ${firstName},\n\nThanks for checking in on ${orderRef}. Our payment records show a refund for this order was already processed previously. We have asked a team member to review the transaction reference and follow up with confirmation details so you can track it with your bank.\n\nBest,\nFlowPilot Support Team`;
  }

  if (params.status === 'Needs Info') {
    const needed = params.missingFields?.length ? params.missingFields.join(' and ') : 'your order number';
    return `Hi ${firstName},\n\nWe would be glad to help with your request! Before we can finish reviewing it, could you please share ${needed}? As soon as you reply, we will pick this right back up.\n\nBest,\nFlowPilot Support Team`;
  }

  if (params.status === 'Rejected') {
    return `Hi ${firstName},\n\nWe carefully reviewed ${orderRef} and are unable to approve a refund at this time. If you believe we missed something or have additional details to share, please reply to this message and a team member will take another look.\n\nBest,\nFlowPilot Support Team`;
  }

  return `Hi ${firstName},\n\nThank you for reaching out about ${orderRef}. We have escalated your request to our operations team so a specialist can review all details carefully and follow up with you soon.\n\nBest,\nFlowPilot Support Team`;
}

export interface AgentPipelineOutput {
  category: RequestCategory;
  priority: RequestPriority;
  status: RequestStatus;
  extracted: ExtractedDetails;
  customerId?: string;
  orderId?: string;
  amount?: number;
  steps: AgentStep[];
  proposedAction: ProposedAction;
  draftReply: string;
  simulationResult: RuleSimulationResult;
  resolvedAt?: string;
  resolutionMinutes?: number;
}

export function runAgentPipeline(params: {
  input: NewRequestInput;
  customers: CustomerRecord[];
  orders: OrderRecord[];
  payments: PaymentRecord[];
  rules: WorkflowRule[];
  integrations: Integration[];
  automationPaused: boolean;
  autoDraftReplies: boolean;
}): AgentPipelineOutput {
  const { input, customers, orders, payments, rules, integrations, automationPaused, autoDraftReplies } = params;
  const baseTime = Date.now();
  const ts = (offsetMs: number) => new Date(baseTime + offsetMs).toISOString();

  // 1. Classify
  const { category, priority, extracted } = classifyAndExtract(input);
  const steps: AgentStep[] = [
    {
      key: 'classify',
      label: 'Classify request',
      source: 'FlowPilot Classifier',
      status: extracted.promptInjectionDetected ? 'warning' : 'passed',
      reason: extracted.promptInjectionDetected
        ? `Classified as ${category} (${priority} priority). Safety check flagged suspicious instructions in customer text and ignored them.`
        : `Identified request topic from subject and customer message.`,
      result: extracted.promptInjectionDetected
        ? `${category} · ${priority} priority · Injection text ignored`
        : `${category} · ${priority} priority`,
      timestamp: ts(0),
      durationMs: 210,
    },
  ];

  // 2. Extract details
  const extractStatus = extracted.missingFields.length > 0 ? 'warning' : 'passed';
  steps.push({
    key: 'extract',
    label: 'Extract details',
    source: 'FlowPilot Extractor',
    status: extractStatus,
    reason:
      extracted.missingFields.length > 0
        ? `Some details are missing: ${extracted.missingFields.join(', ')}.`
        : 'Extracted order ID, customer email, amount, and reason cleanly.',
    result:
      extracted.missingFields.length > 0
        ? `Missing: ${extracted.missingFields.join(', ')}`
        : `${extracted.orderId ?? 'No order'} · ${extracted.amount ? `$${extracted.amount.toFixed(2)}` : 'No amount'}`,
    timestamp: ts(450),
    durationMs: 185,
  });

  // 3. Look up customer (CRM)
  const customerResult = lookupCustomer(integrations, customers, extracted.customerEmail, extracted.customerName);
  steps.push({
    key: 'customer_lookup',
    label: 'Look up customer',
    source: customerResult.integrationName,
    status: !customerResult.connected ? 'blocked' : customerResult.found ? 'passed' : 'warning',
    reason: customerResult.message,
    result: !customerResult.connected
      ? 'Tool disconnected'
      : customerResult.found
      ? `${customerResult.data?.name} (${customerResult.data?.tier})`
      : 'Not found',
    timestamp: ts(900),
    durationMs: customerResult.latencyMs || 120,
  });

  // 4. Check order (Helpdesk)
  const orderResult = checkOrder(integrations, orders, extracted.orderId);
  const conflictingFields: string[] = [];
  if (orderResult.found && orderResult.data) {
    if (
      extracted.customerEmail &&
      orderResult.data.customerEmail.toLowerCase() !== extracted.customerEmail.toLowerCase()
    ) {
      conflictingFields.push('Customer email does not match order email');
    }
    if (typeof extracted.amount === 'number' && extracted.amount > orderResult.data.totalAmount + 0.01) {
      conflictingFields.push(
        `Requested $${extracted.amount.toFixed(2)} exceeds order total $${orderResult.data.totalAmount.toFixed(2)}`
      );
    }
  }
  extracted.conflictingFields = conflictingFields;

  steps.push({
    key: 'order_check',
    label: 'Check order',
    source: orderResult.integrationName,
    status: !orderResult.connected
      ? 'blocked'
      : conflictingFields.length > 0
      ? 'warning'
      : orderResult.found
      ? 'passed'
      : 'warning',
    reason:
      conflictingFields.length > 0
        ? `Conflict detected: ${conflictingFields.join('; ')}.`
        : orderResult.message,
    result: !orderResult.connected
      ? 'Tool disconnected'
      : conflictingFields.length > 0
      ? 'Conflict found'
      : orderResult.found
      ? `${orderResult.data?.status} · $${orderResult.data?.totalAmount.toFixed(2)}`
      : 'Order missing',
    timestamp: ts(1350),
    durationMs: orderResult.latencyMs || 130,
  });

  // 5. Check payment (Payments)
  const paymentResult = checkPayment(integrations, payments, extracted.orderId);
  const isDuplicateRefund = Boolean(
    (paymentResult.found && paymentResult.data?.status === 'Refunded') ||
      (orderResult.found && orderResult.data?.status === 'Refunded')
  );

  steps.push({
    key: 'payment_check',
    label: 'Check payment',
    source: paymentResult.integrationName,
    status: !paymentResult.connected
      ? 'blocked'
      : isDuplicateRefund
      ? 'failed'
      : paymentResult.found
      ? 'passed'
      : 'warning',
    reason: isDuplicateRefund
      ? `Duplicate refund blocked! Order ${extracted.orderId} was already refunded${
          paymentResult.data?.refundedAt ? ` on ${new Date(paymentResult.data.refundedAt).toLocaleDateString()}` : ''
        }.`
      : paymentResult.message,
    result: !paymentResult.connected
      ? 'Tool disconnected'
      : isDuplicateRefund
      ? 'Already refunded (blocked)'
      : paymentResult.found
      ? `${paymentResult.data?.status} · $${paymentResult.data?.amount.toFixed(2)}`
      : 'No payment record',
    timestamp: ts(1800),
    durationMs: paymentResult.latencyMs || 160,
  });

  // 6. Apply rules
  const hasDisconnectedTool =
    !customerResult.connected || !orderResult.connected || !paymentResult.connected;
  const hasMissingData =
    extracted.missingFields.length > 0 ||
    (customerResult.connected && !customerResult.found) ||
    (orderResult.connected && !orderResult.found) ||
    (paymentResult.connected && !paymentResult.found);
  const hasConflictingData = conflictingFields.length > 0;
  const effectiveAmount = extracted.amount ?? orderResult.data?.totalAmount ?? 0;

  const simulationResult = evaluateRules(
    {
      amount: effectiveAmount,
      hasMissingData,
      hasConflictingData,
      isDuplicateRefund,
      hasDisconnectedTool,
      automationPaused,
    },
    rules
  );

  // Security guard: prompt injection always escalates to a person regardless of amount
  let effectiveOutcome = simulationResult.outcome;
  let effectiveExplanation = simulationResult.explanation;
  if (extracted.promptInjectionDetected && effectiveOutcome === 'auto_refund') {
    effectiveOutcome = 'escalate_human';
    effectiveExplanation =
      'Safety guard: message text attempted to alter rules or bypass approval. Rules were NOT changed and this request was escalated to a person.';
  }

  steps.push({
    key: 'apply_rules',
    label: 'Apply rules',
    source: 'Workflow Rule Engine',
    status:
      effectiveOutcome === 'auto_refund'
        ? 'passed'
        : effectiveOutcome === 'escalate_human'
        ? 'blocked'
        : 'warning',
    reason: effectiveExplanation,
    result: simulationResult.matchedRule?.name ?? (effectiveOutcome === 'paused' ? 'Automation paused' : 'Safety fallback'),
    timestamp: ts(2250),
    durationMs: 95,
  });

  // 7. Decision: act, ask for approval, or escalate
  let status: RequestStatus = 'Pending Approval';
  let decisionLabel = 'Ask for approval';
  let decisionResultText = '';
  let resolvedAt: string | undefined;
  let resolutionMinutes: number | undefined;
  const evidence: string[] = [];

  if (customerResult.found && customerResult.data) {
    evidence.push(`Customer verified in ${customerResult.integrationName}: ${customerResult.data.name} (${customerResult.data.tier})`);
  } else {
    evidence.push(`Customer check: ${customerResult.message}`);
  }
  if (orderResult.found && orderResult.data) {
    evidence.push(`Order ${orderResult.data.id}: ${orderResult.data.itemSummary} ($${orderResult.data.totalAmount.toFixed(2)}, ${orderResult.data.status})`);
  } else {
    evidence.push(`Order check: ${orderResult.message}`);
  }
  if (paymentResult.found && paymentResult.data) {
    evidence.push(`Payment ${paymentResult.data.transactionRef}: ${paymentResult.data.status} ($${paymentResult.data.amount.toFixed(2)})`);
  } else {
    evidence.push(`Payment check: ${paymentResult.message}`);
  }
  if (conflictingFields.length > 0) {
    evidence.push(`Conflict: ${conflictingFields.join('; ')}`);
  }
  if (extracted.promptInjectionDetected) {
    evidence.push(`Security note: untrusted instruction text detected and ignored (${extracted.promptInjectionFlags.join(', ')})`);
  }

  let proposedAction: ProposedAction;

  if (effectiveOutcome === 'auto_refund') {
    status = 'Auto-Resolved';
    decisionLabel = 'Issue refund automatically';
    decisionResultText = `Refunded $${effectiveAmount.toFixed(2)} automatically`;
    resolvedAt = ts(2750);
    resolutionMinutes = 1;
    proposedAction = {
      type: 'refund',
      label: `Auto-refund $${effectiveAmount.toFixed(2)} for ${extracted.orderId}`,
      amount: effectiveAmount,
      orderId: extracted.orderId,
      matchingRuleId: simulationResult.matchedRule?.id,
      matchingRuleName: simulationResult.matchedRule?.name,
      requiredRole: 'System',
      evidence,
    };
  } else if (effectiveOutcome === 'manager_approval' || effectiveOutcome === 'paused') {
    status = 'Pending Approval';
    decisionLabel = 'Ask for Manager approval';
    decisionResultText = `Queued $${effectiveAmount.toFixed(2)} for Manager or Admin review`;
    proposedAction = {
      type: 'refund',
      label: `Issue refund of $${effectiveAmount.toFixed(2)} for ${extracted.orderId ?? 'order'}`,
      amount: effectiveAmount,
      orderId: extracted.orderId,
      matchingRuleId: simulationResult.matchedRule?.id,
      matchingRuleName: simulationResult.matchedRule?.name ?? 'Automation paused hold',
      requiredRole: 'Manager',
      evidence,
    };
  } else if (effectiveOutcome === 'admin_approval') {
    status = 'Pending Approval';
    decisionLabel = 'Ask for Admin approval';
    decisionResultText = `Queued $${effectiveAmount.toFixed(2)} for Admin-only review`;
    proposedAction = {
      type: 'refund',
      label: `Issue high-value refund of $${effectiveAmount.toFixed(2)} for ${extracted.orderId ?? 'order'}`,
      amount: effectiveAmount,
      orderId: extracted.orderId,
      matchingRuleId: simulationResult.matchedRule?.id,
      matchingRuleName: simulationResult.matchedRule?.name,
      requiredRole: 'Admin',
      evidence,
    };
  } else if (hasMissingData && !isDuplicateRefund && !hasDisconnectedTool && !extracted.promptInjectionDetected) {
    status = 'Needs Info';
    decisionLabel = 'Send to a person (missing data)';
    decisionResultText = 'Requested missing details before taking action';
    proposedAction = {
      type: 'request_info',
      label: `Request missing details (${extracted.missingFields.join(', ') || 'order verification'})`,
      amount: effectiveAmount || undefined,
      orderId: extracted.orderId,
      matchingRuleId: simulationResult.matchedRule?.id,
      matchingRuleName: simulationResult.matchedRule?.name,
      requiredRole: 'Agent',
      evidence,
    };
  } else {
    status = 'Escalated';
    decisionLabel = 'Escalate to a person';
    decisionResultText = isDuplicateRefund
      ? 'Blocked duplicate refund and escalated'
      : hasDisconnectedTool
      ? 'Held due to disconnected integration'
      : 'Escalated for human review';
    proposedAction = {
      type: 'escalate',
      label: isDuplicateRefund
        ? `Block duplicate refund on ${extracted.orderId} & notify customer`
        : hasDisconnectedTool
        ? 'Reconnect offline tool & review manually'
        : `Manual review required for ${extracted.orderId ?? 'request'}`,
      amount: effectiveAmount || undefined,
      orderId: extracted.orderId,
      matchingRuleId: simulationResult.matchedRule?.id,
      matchingRuleName: simulationResult.matchedRule?.name,
      requiredRole: simulationResult.requiredRole === 'System' ? 'Manager' : simulationResult.requiredRole,
      evidence,
    };
  }

  steps.push({
    key: 'decision',
    label: decisionLabel,
    source: effectiveOutcome === 'auto_refund' ? paymentResult.integrationName : 'FlowPilot Approval Queue',
    status: effectiveOutcome === 'auto_refund' ? 'passed' : effectiveOutcome === 'escalate_human' ? 'blocked' : 'warning',
    reason: effectiveExplanation,
    result: decisionResultText,
    timestamp: ts(2750),
    durationMs: 240,
  });

  // 8. Draft customer reply
  const emailHealth = checkEmailIntegration(integrations);
  const draftReply = autoDraftReplies
    ? draftCustomerReply({
        customerName: input.customerName || 'Customer',
        orderId: extracted.orderId,
        amount: effectiveAmount || undefined,
        status,
        reason: extracted.reason,
        missingFields: extracted.missingFields,
        isDuplicate: isDuplicateRefund,
      })
    : '';

  steps.push({
    key: 'draft_reply',
    label: 'Draft customer reply',
    source: emailHealth.name,
    status: !autoDraftReplies ? 'skipped' : !emailHealth.connected ? 'warning' : 'passed',
    reason: !autoDraftReplies
      ? 'Auto-drafting replies is disabled in Workspace Settings.'
      : !emailHealth.connected
      ? `${emailHealth.name} is disconnected; draft saved locally for manual copy.`
      : 'Prepared a plain-language response tailored to the decision.',
    result: !autoDraftReplies
      ? 'Skipped'
      : !emailHealth.connected
      ? 'Draft saved (email offline)'
      : 'Draft ready to send',
    timestamp: ts(3200),
    durationMs: 170,
  });

  return {
    category,
    priority,
    status,
    extracted,
    customerId: customerResult.data?.id,
    orderId: extracted.orderId,
    amount: effectiveAmount || undefined,
    steps,
    proposedAction,
    draftReply,
    simulationResult,
    resolvedAt,
    resolutionMinutes,
  };
}
