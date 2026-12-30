# FlowPilot — Agentic AI Operations Workspace

**FlowPilot** (placeholder name) is an interactive front-end web application for operations and customer support teams in mid-sized businesses. It reads incoming requests, checks connected tools, applies plain-language rules, runs safe actions automatically, and asks a person to approve risky decisions.

> **Supabase connected:** FlowPilot syncs live to Supabase Postgres (tables: `workspace_settings`, `workspace_users`, `integrations`, `workflow_rules`, `customers`, `orders`, `payments`, `support_requests`, `audit_log`). Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` (see `.env.example`). If unset, the app falls back to browser `localStorage`. On first load against an empty database, the app automatically seeds the 20 sample requests and default rules; **Reset demo** resets both Supabase and local state.

> **Production security note:** The starter RLS policies allow `anon` access so the no-password role switcher works out of the box. Before deploying for real customer data, enable Supabase Auth and replace the demo policies with `TO authenticated` rules scoped by `auth.uid()` and server-managed `app_metadata` roles.

---

## Features & Pages

1. **Landing (`/`)** — Product overview, the problem, 3-step explanation, benefits, and **Try the demo**.
2. **Demo Login (`/login`)** — Instant role switcher for **Admin**, **Manager**, and **Agent** (switchable anytime in the top bar).
3. **Dashboard (`/dashboard`)** — Open requests, pending approvals, average resolution time, % resolved automatically, 7-day trend chart, items needing attention, and tool health. All figures are computed live from workspace state.
4. **Requests (`/requests`)** — Search, filter by status/priority/owner, sort, and create new requests with quick sample scenarios (auto-refund, Manager approval, Admin approval, duplicate refund, missing order ID, and prompt-injection test).
5. **Request Detail (`/requests/:id`)** — Customer message with prompt-injection safety alerts, extracted fields, live animated 8-step agent timeline (classify → extract → look up customer → check order → check payment → apply rules → act/ask/escalate → draft reply), editable drafted reply, and internal team notes.
6. **Approvals (`/approvals`)** — Proposed action, verified evidence, matching rule, and **Approve**, **Edit**, and **Reject** actions. Reject and Edit **require a comment**. Role limits are enforced on screen.
7. **Workflows (`/workflows`)** — Plain-language rule cards with on/off toggles, editable thresholds, custom rule creation, and a live **Test this rule** simulator powered by the same rule engine as the agent.
8. **Integrations (`/integrations`)** — HubSpot CRM, Gmail Workspace, Zendesk Orders, and Stripe Billing with status, last sync, scopes, **Test connection**, and connect/disconnect toggles (Admin only). Disconnecting a tool safely routes affected requests to a person.
9. **Audit Log (`/audit`)** — Search, filter by area and actor role, and one-click **CSV export**.
10. **Settings (`/settings`)** — Team users & roles (Admin only), workspace preferences, light/dark mode, replayable first-time tour, and demo reset.

---

## Getting Started

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

To build for production:

```bash
npm run build
npm run preview
```

---

## Default Rules & Safety Guards

| Rule | Outcome |
| --- | --- |
| Never refund the same order twice | Locked safety guard; blocks & escalates duplicate refunds |
| Disconnected tool | Routes affected requests to a person |
| Missing or conflicting data | Routes to a person for manual verification |
| Under $100 (all checks pass) | Auto-refund and draft customer reply |
| $100 to $1,000 | Manager or Admin approval required |
| Over $1,000 | Admin-only approval required |
| Prompt-injection text in customer message | Detected, ignored (never alters rules or roles), and escalated |

### Role Permissions

- **Admin:** Full access — approve any amount, edit rules, pause/resume automation, connect/disconnect integrations, manage users and roles.
- **Manager:** Approve, edit, or reject refunds up to **$1,000**; edit workflows; pause/resume automation.
- **Agent:** Create and view requests, inspect timelines, and add internal notes. Cannot approve refunds, edit rules, or manage integrations/users.

---

## Architecture & How to Extend

```text
src/
  data/
    mockData.ts            # Single source of truth: 20 sample requests, orders, payments, rules, users, integrations
  services/
    storageService.ts      # localStorage read/write/clear helper
    integrationService.ts  # Simulated CRM, Helpdesk, Payments, Email APIs
    agentService.ts        # Prompt-injection guard, extractor, rule engine, pipeline, reply drafter
    auditService.ts        # Audit log entry factory & CSV export
  context/
    AppContext.tsx         # Central state, permissions, step-by-step animation runner, toasts, tour
  components/
    ui/                    # Reusable Button, Badge, Card, Modal, Tooltip, Empty/Loading/Error, Toasts
    layout/                # AppLayout (sidebar, top bar, role switcher, pause banner) & GuidedTour
    requests/              # NewRequestModal, StepTimeline, StatusBadge
  pages/                   # All 9 workspace pages + Demo Login
```

### Replacing the Simulation with Real APIs & an LLM

1. **Integrations (`src/services/integrationService.ts`):** Swap `lookupCustomer`, `checkOrder`, `checkPayment`, and `testIntegrationConnection` with authenticated server-side requests to your CRM, helpdesk, and payment processor.
2. **AI Classification & Reply Drafting (`src/services/agentService.ts`):** Replace `classifyAndExtract` and `draftCustomerReply` with calls to your LLM endpoint. Keep `detectPromptInjection` and `evaluateRules` deterministic and outside the LLM prompt so untrusted customer text can never alter rules or permissions.
3. **Persistence (`src/services/storageService.ts`):** Replace `localStorage` calls with your backend database API (PostgreSQL, Supabase, etc.) and real authentication/RBAC middleware.
4. **Audit Log (`src/services/auditService.ts`):** Send every `createAuditEntry` event to an append-only server log table.

---

## Resetting Demo Data

Click **Reset demo** in the top bar (or **Reset demo data** inside Settings) to wipe local browser state and restore all 20 sample requests, default refund rules, connected integrations, and users.
