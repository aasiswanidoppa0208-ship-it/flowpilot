import type { CustomerRecord, Integration, OrderRecord, PaymentRecord } from '../types';

/**
 * Simulated integration layer.
 *
 * Replace each function body with real REST / GraphQL / SDK calls (e.g., HubSpot,
 * Zendesk, Stripe, Gmail) while keeping the return contracts identical.
 */

export interface ToolCheckResult<T> {
  connected: boolean;
  integrationName: string;
  found: boolean;
  data?: T;
  message: string;
  latencyMs: number;
}

function getIntegration(integrations: Integration[], type: Integration['type']): Integration | undefined {
  return integrations.find((i) => i.type === type);
}

export function lookupCustomer(
  integrations: Integration[],
  customers: CustomerRecord[],
  email?: string,
  name?: string
): ToolCheckResult<CustomerRecord> {
  const crm = getIntegration(integrations, 'CRM');
  if (!crm || !crm.connected) {
    return {
      connected: false,
      integrationName: crm?.name ?? 'CRM',
      found: false,
      message: `${crm?.name ?? 'CRM'} is disconnected. Cannot verify customer profile.`,
      latencyMs: 0,
    };
  }

  const normalizedEmail = email?.trim().toLowerCase();
  const normalizedName = name?.trim().toLowerCase();
  const match =
    customers.find((c) => normalizedEmail && c.email.toLowerCase() === normalizedEmail) ??
    customers.find((c) => normalizedName && c.name.toLowerCase() === normalizedName);

  if (!match) {
    return {
      connected: true,
      integrationName: crm.name,
      found: false,
      message: `No matching customer record found in ${crm.name}.`,
      latencyMs: crm.latencyMs ?? 140,
    };
  }

  return {
    connected: true,
    integrationName: crm.name,
    found: true,
    data: match,
    message: `Found ${match.name} (${match.tier} tier, ${match.accountStatus} account).`,
    latencyMs: crm.latencyMs ?? 140,
  };
}

export function checkOrder(
  integrations: Integration[],
  orders: OrderRecord[],
  orderId?: string
): ToolCheckResult<OrderRecord> {
  const helpdesk = getIntegration(integrations, 'Helpdesk');
  if (!helpdesk || !helpdesk.connected) {
    return {
      connected: false,
      integrationName: helpdesk?.name ?? 'Helpdesk',
      found: false,
      message: `${helpdesk?.name ?? 'Helpdesk'} is disconnected. Cannot verify order history.`,
      latencyMs: 0,
    };
  }

  if (!orderId) {
    return {
      connected: true,
      integrationName: helpdesk.name,
      found: false,
      message: 'No order ID was provided in the request.',
      latencyMs: helpdesk.latencyMs ?? 120,
    };
  }

  const match = orders.find((o) => o.id.toLowerCase() === orderId.trim().toLowerCase());
  if (!match) {
    return {
      connected: true,
      integrationName: helpdesk.name,
      found: false,
      message: `Order ${orderId} was not found in ${helpdesk.name}.`,
      latencyMs: helpdesk.latencyMs ?? 120,
    };
  }

  return {
    connected: true,
    integrationName: helpdesk.name,
    found: true,
    data: match,
    message: `Order ${match.id} (${match.itemSummary}) — ${match.status}, $${match.totalAmount.toFixed(2)}.`,
    latencyMs: helpdesk.latencyMs ?? 120,
  };
}

export function checkPayment(
  integrations: Integration[],
  payments: PaymentRecord[],
  orderId?: string
): ToolCheckResult<PaymentRecord> {
  const paymentsTool = getIntegration(integrations, 'Payments');
  if (!paymentsTool || !paymentsTool.connected) {
    return {
      connected: false,
      integrationName: paymentsTool?.name ?? 'Payments',
      found: false,
      message: `${paymentsTool?.name ?? 'Payments'} is disconnected. Cannot check charge or refund history.`,
      latencyMs: 0,
    };
  }

  if (!orderId) {
    return {
      connected: true,
      integrationName: paymentsTool.name,
      found: false,
      message: 'Cannot look up payment without a valid order ID.',
      latencyMs: paymentsTool.latencyMs ?? 180,
    };
  }

  const match = payments.find((p) => p.orderId.toLowerCase() === orderId.trim().toLowerCase());
  if (!match) {
    return {
      connected: true,
      integrationName: paymentsTool.name,
      found: false,
      message: `No payment record found for ${orderId} in ${paymentsTool.name}.`,
      latencyMs: paymentsTool.latencyMs ?? 180,
    };
  }

  return {
    connected: true,
    integrationName: paymentsTool.name,
    found: true,
    data: match,
    message:
      match.status === 'Refunded'
        ? `Payment ${match.transactionRef} was ALREADY refunded ($${match.refundedAmount.toFixed(2)}).`
        : `Payment ${match.transactionRef} (${match.method}) — ${match.status}, $${match.amount.toFixed(2)}.`,
    latencyMs: paymentsTool.latencyMs ?? 180,
  };
}

export function checkEmailIntegration(integrations: Integration[]): { connected: boolean; name: string } {
  const email = getIntegration(integrations, 'Email');
  return {
    connected: Boolean(email?.connected),
    name: email?.name ?? 'Email',
  };
}

export async function testIntegrationConnection(integration: Integration): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
}> {
  await new Promise((resolve) => setTimeout(resolve, 450));
  if (!integration.connected) {
    return {
      ok: false,
      latencyMs: 0,
      message: `${integration.name} is currently disconnected.`,
    };
  }
  const latency = Math.max(80, Math.round((integration.latencyMs ?? 140) + (Math.random() * 60 - 30)));
  return {
    ok: true,
    latencyMs: latency,
    message: `${integration.name} responded normally in ${latency} ms.`,
  };
}
