import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialAppState } from '../data';
import {
  clearWorkspaceState,
  createAuditEntry,
  deleteRuleRow,
  isSupabaseConfigured,
  loadWorkspaceFromSupabase,
  loadWorkspaceState,
  resetWorkspaceInSupabase,
  runAgentPipeline,
  saveWorkspaceState,
  seedWorkspaceToSupabase,
  syncAuditEntries,
  syncIntegration,
  syncOrder,
  syncPayment,
  syncRequest,
  syncRule,
  syncSettings,
  syncUser,
  type NewRequestInput,
} from '../services';
import type {
  AgentStep,
  AppState,
  Integration,
  RequestStatus,
  SupportRequest,
  User,
  UserRole,
  WorkflowRule,
  WorkspacePreferences,
} from '../types';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

export interface Permissions {
  role: UserRole;
  canCreateRequest: boolean;
  canAddNote: boolean;
  canApprove: (amount?: number) => boolean;
  canEditWorkflows: boolean;
  canPauseAutomation: boolean;
  canManageIntegrations: boolean;
  canManageUsers: boolean;
  canEditSettings: boolean;
}

interface AppContextValue {
  state: AppState;
  currentUser: User | null;
  permissions: Permissions;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  isTourOpen: boolean;
  openTour: () => void;
  closeTour: (markCompleted?: boolean) => void;
  signInAsRole: (role: UserRole) => void;
  signInAsUser: (userId: string) => void;
  signOut: () => void;
  createRequest: (input: NewRequestInput) => SupportRequest;
  approveRequest: (requestId: string, comment?: string) => { ok: boolean; error?: string };
  editAndApproveRequest: (requestId: string, newAmount: number, comment: string) => { ok: boolean; error?: string };
  rejectRequest: (requestId: string, comment: string) => { ok: boolean; error?: string };
  updateRequestStatus: (requestId: string, status: RequestStatus, comment: string) => void;
  addNote: (requestId: string, content: string) => void;
  sendDraftReply: (requestId: string, content: string) => void;
  updateRule: (ruleId: string, patch: Partial<WorkflowRule>) => { ok: boolean; error?: string };
  toggleRule: (ruleId: string) => { ok: boolean; error?: string };
  addRule: (rule: Omit<WorkflowRule, 'id' | 'updatedAt' | 'updatedBy'>) => { ok: boolean; error?: string };
  deleteRule: (ruleId: string) => { ok: boolean; error?: string };
  toggleIntegration: (integrationId: string) => { ok: boolean; error?: string };
  markIntegrationSynced: (integrationId: string, latencyMs: number) => void;
  pauseAutomation: (reason: string) => { ok: boolean; error?: string };
  resumeAutomation: () => { ok: boolean; error?: string };
  addUser: (user: { name: string; email: string; role: UserRole; title: string }) => { ok: boolean; error?: string };
  updateUserRole: (userId: string, role: UserRole) => { ok: boolean; error?: string };
  toggleUserActive: (userId: string) => { ok: boolean; error?: string };
  updatePreferences: (patch: Partial<WorkspacePreferences>) => void;
  resetDemo: (keepSignedIn?: boolean) => void;
  processingRequestIds: string[];
  supabaseStatus: 'connected' | 'syncing' | 'local' | 'error';
  supabaseError?: string;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => {
    const saved = loadWorkspaceState();
    return saved ?? createInitialAppState();
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [processingRequestIds, setProcessingRequestIds] = useState<string[]>([]);
  const [supabaseStatus, setSupabaseStatus] = useState<'connected' | 'syncing' | 'local' | 'error'>(
    isSupabaseConfigured ? 'syncing' : 'local'
  );
  const [supabaseError, setSupabaseError] = useState<string | undefined>();
  const timersRef = useRef<number[]>([]);
  const hydratedRef = useRef(false);

  // Hydrate from Supabase (or auto-seed if fresh project)
  useEffect(() => {
    if (!isSupabaseConfigured || hydratedRef.current) return;
    hydratedRef.current = true;
    let active = true;

    (async () => {
      try {
        setSupabaseStatus('syncing');
        const result = await loadWorkspaceFromSupabase();
        if (!active) return;
        if (result.isEmpty) {
          const initial = createInitialAppState();
          await seedWorkspaceToSupabase(initial);
          if (!active) return;
          setState((prev) => ({ ...initial, currentUserId: prev.currentUserId }));
        } else if (result.data) {
          setState((prev) => ({
            ...result.data!,
            currentUserId:
              prev.currentUserId && result.data!.users.some((u) => u.id === prev.currentUserId)
                ? prev.currentUserId
                : null,
          }));
        }
        setSupabaseStatus('connected');
        setSupabaseError(undefined);
      } catch (err) {
        if (!active) return;
        const message = err instanceof Error ? err.message : 'Unable to reach Supabase.';
        console.warn('FlowPilot: Supabase load failed, continuing with local state.', err);
        setSupabaseStatus('error');
        setSupabaseError(message);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Persist to localStorage
  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  // Apply light / dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.preferences.theme]);

  // Cleanup any running playback timers on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const currentUser = useMemo<User | null>(() => {
    if (!state.currentUserId) return null;
    return state.users.find((u) => u.id === state.currentUserId) ?? null;
  }, [state.currentUserId, state.users]);

  const permissions = useMemo<Permissions>(() => {
    const role: UserRole = currentUser?.role ?? 'Agent';
    return {
      role,
      canCreateRequest: true,
      canAddNote: true,
      canApprove: (amount = 0) => {
        if (role === 'Admin') return true;
        if (role === 'Manager') return amount <= 1000;
        return false;
      },
      canEditWorkflows: role === 'Admin' || role === 'Manager',
      canPauseAutomation: role === 'Admin' || role === 'Manager',
      canManageIntegrations: role === 'Admin',
      canManageUsers: role === 'Admin',
      canEditSettings: role === 'Admin' || role === 'Manager',
    };
  }, [currentUser]);

  const actorInfo = useCallback(() => {
    if (currentUser) {
      return {
        actorId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
      };
    }
    return {
      actorId: 'DEMO',
      actorName: 'Demo User',
      actorRole: 'Agent' as UserRole,
    };
  }, [currentUser]);

  const signInAsRole = useCallback(
    (role: UserRole) => {
      setState((prev) => {
        const match = prev.users.find((u) => u.role === role && u.active) ?? prev.users[0];
        if (!prev.preferences.tourCompleted) {
          window.setTimeout(() => setIsTourOpen(true), 250);
        }
        return {
          ...prev,
          currentUserId: match.id,
        };
      });
      pushToast({
        title: `Signed in as ${role}`,
        description:
          role === 'Admin'
            ? 'Full access to approvals, rules, tools, and users.'
            : role === 'Manager'
            ? 'Approve up to $1,000, edit rules, and pause automation.'
            : 'Create requests, inspect timelines, and add internal notes.',
        variant: 'info',
      });
    },
    [pushToast]
  );

  const signInAsUser = useCallback(
    (userId: string) => {
      const target = state.users.find((u) => u.id === userId);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        currentUserId: target.id,
      }));
      pushToast({
        title: `Switched to ${target.name} (${target.role})`,
        variant: 'info',
      });
    },
    [state.users, pushToast]
  );

  const signOut = useCallback(() => {
    setState((prev) => ({ ...prev, currentUserId: null }));
  }, []);

  const openTour = useCallback(() => setIsTourOpen(true), []);

  const closeTour = useCallback((markCompleted = true) => {
    setIsTourOpen(false);
    if (markCompleted) {
      setState((prev) => {
        const nextPrefs = { ...prev.preferences, tourCompleted: true };
        syncSettings(nextPrefs, prev);
        return {
          ...prev,
          preferences: nextPrefs,
        };
      });
    }
  }, []);

  const createRequest = useCallback(
    (input: NewRequestInput): SupportRequest => {
      const numericIds = state.requests
        .map((r) => Number(r.id.replace('REQ-', '')))
        .filter((n) => !Number.isNaN(n));
      const nextNum = numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1021;
      const newId = `REQ-${nextNum}`;
      const nowIso = new Date().toISOString();

      const pipeline = runAgentPipeline({
        input,
        customers: state.customers,
        orders: state.orders,
        payments: state.payments,
        rules: state.rules,
        integrations: state.integrations,
        automationPaused: state.automationPaused,
        autoDraftReplies: state.preferences.autoDraftReplies,
      });

      const pendingSteps: AgentStep[] = pipeline.steps.map((s, idx) => ({
        ...s,
        status: idx === 0 ? 'running' : 'pending',
        result: idx === 0 ? 'Working…' : 'Queued',
      }));

      const owner = currentUser ?? state.users[0];
      const newRequest: SupportRequest = {
        id: newId,
        subject: input.subject.trim() || `${pipeline.category} request`,
        customerMessage: input.customerMessage.trim(),
        customerId: pipeline.customerId,
        customerName: input.customerName.trim() || 'Unknown customer',
        customerEmail: input.customerEmail.trim() || pipeline.extracted.customerEmail || 'unknown@example.com',
        category: pipeline.category,
        priority: pipeline.priority,
        status: 'Processing',
        ownerId: owner.id,
        ownerName: owner.name,
        channel: input.channel,
        orderId: pipeline.orderId,
        amount: pipeline.amount,
        createdAt: nowIso,
        updatedAt: nowIso,
        extracted: pipeline.extracted,
        steps: pendingSteps,
        proposedAction: pipeline.proposedAction,
        draftReply: '',
        notes: [],
        tags: pipeline.extracted.promptInjectionDetected
          ? ['Security flag']
          : pipeline.status === 'Auto-Resolved'
          ? ['Auto-refund']
          : pipeline.proposedAction.matchingRuleId === 'RULE-DUP'
          ? ['Duplicate refund', 'Blocked']
          : pipeline.status === 'Needs Info'
          ? ['Missing data']
          : [],
      };

      const actor = actorInfo();
      const createdAudit = createAuditEntry({
        ...actor,
        action: 'request.created',
        entityType: 'Request',
        entityId: newId,
        summary: `Created request "${newRequest.subject}" (${newRequest.customerName})`,
        details: newRequest.orderId
          ? `Order ${newRequest.orderId}${newRequest.amount ? ` · $${newRequest.amount.toFixed(2)}` : ''}`
          : 'No order ID provided yet',
      });

      setProcessingRequestIds((prev) => [...prev, newId]);
      syncRequest(newRequest);
      syncAuditEntries([createdAudit]);
      setState((prev) => ({
        ...prev,
        requests: [newRequest, ...prev.requests],
        auditLog: [createdAudit, ...prev.auditLog],
      }));

      // Animate each step one by one
      const stepDelayMs = 460;
      pipeline.steps.forEach((_, stepIndex) => {
        const timerId = window.setTimeout(() => {
          setState((prev) => {
            const requests = prev.requests.map((req) => {
              if (req.id !== newId) return req;
              const updatedSteps = req.steps.map((step, i) => {
                if (i <= stepIndex) return pipeline.steps[i];
                if (i === stepIndex + 1) return { ...pipeline.steps[i], status: 'running' as const, result: 'Working…' };
                return step;
              });
              const isFinal = stepIndex === pipeline.steps.length - 1;
              if (!isFinal) {
                return { ...req, steps: updatedSteps, updatedAt: new Date().toISOString() };
              }
              return {
                ...req,
                status: pipeline.status,
                steps: updatedSteps,
                draftReply: pipeline.draftReply,
                resolvedAt: pipeline.resolvedAt,
                resolutionMinutes: pipeline.resolutionMinutes,
                updatedAt: new Date().toISOString(),
              };
            });

            if (stepIndex < pipeline.steps.length - 1) {
              return { ...prev, requests };
            }

            const finalReq = requests.find((r) => r.id === newId);
            if (finalReq) syncRequest(finalReq);

            // Final step finished: update payments/orders if auto-refunded and log audit entries
            let payments = prev.payments;
            let orders = prev.orders;
            const newAudits = [];

            if (pipeline.extracted.promptInjectionDetected) {
              newAudits.push(
                createAuditEntry({
                  actorId: 'AGENT',
                  actorName: 'FlowPilot Agent',
                  actorRole: 'AI Agent',
                  action: 'security.prompt_injection_blocked',
                  entityType: 'Request',
                  entityId: newId,
                  summary: `Blocked prompt-injection instructions inside ${newId}`,
                  details: pipeline.extracted.promptInjectionFlags.join('; '),
                })
              );
            }

            if (pipeline.status === 'Auto-Resolved' && pipeline.orderId && pipeline.amount) {
              payments = prev.payments.map((p) => {
                if (p.orderId.toLowerCase() === pipeline.orderId!.toLowerCase()) {
                  const updated = {
                    ...p,
                    status: 'Refunded' as const,
                    refundedAmount: pipeline.amount!,
                    refundedAt: new Date().toISOString(),
                  };
                  syncPayment(updated);
                  return updated;
                }
                return p;
              });
              orders = prev.orders.map((o) => {
                if (o.id.toLowerCase() === pipeline.orderId!.toLowerCase()) {
                  const updated = { ...o, status: 'Refunded' as const, eligibleForRefund: false };
                  syncOrder(updated);
                  return updated;
                }
                return o;
              });
              newAudits.push(
                createAuditEntry({
                  actorId: 'AGENT',
                  actorName: 'FlowPilot Agent',
                  actorRole: 'AI Agent',
                  action: 'refund.auto_issued',
                  entityType: 'Request',
                  entityId: newId,
                  summary: `Auto-refunded $${pipeline.amount.toFixed(2)} for ${pipeline.orderId}`,
                  details: `Matched rule: ${pipeline.proposedAction.matchingRuleName ?? 'Auto-refund'}`,
                })
              );
            } else if (pipeline.status === 'Pending Approval') {
              newAudits.push(
                createAuditEntry({
                  actorId: 'AGENT',
                  actorName: 'FlowPilot Agent',
                  actorRole: 'AI Agent',
                  action: 'approval.requested',
                  entityType: 'Request',
                  entityId: newId,
                  summary: `Requested ${pipeline.proposedAction.requiredRole} approval for ${newId}`,
                  details: pipeline.proposedAction.label,
                })
              );
            } else {
              newAudits.push(
                createAuditEntry({
                  actorId: 'AGENT',
                  actorName: 'FlowPilot Agent',
                  actorRole: 'AI Agent',
                  action: 'request.escalated',
                  entityType: 'Request',
                  entityId: newId,
                  summary: `${pipeline.status}: routed ${newId} to a person`,
                  details: pipeline.proposedAction.label,
                })
              );
            }

            syncAuditEntries(newAudits);

            return {
              ...prev,
              requests,
              payments,
              orders,
              auditLog: [...newAudits, ...prev.auditLog],
            };
          });

          if (stepIndex === pipeline.steps.length - 1) {
            setProcessingRequestIds((prev) => prev.filter((id) => id !== newId));
            pushToast({
              title:
                pipeline.status === 'Auto-Resolved'
                  ? `${newId} auto-resolved`
                  : pipeline.status === 'Pending Approval'
                  ? `${newId} sent for approval`
                  : `${newId} routed to a person`,
              description: pipeline.proposedAction.label,
              variant:
                pipeline.status === 'Auto-Resolved'
                  ? 'success'
                  : pipeline.status === 'Pending Approval'
                  ? 'warning'
                  : 'info',
            });
          }
        }, (stepIndex + 1) * stepDelayMs);
        timersRef.current.push(timerId);
      });

      return newRequest;
    },
    [state, currentUser, actorInfo, pushToast]
  );

  const approveRequest = useCallback(
    (requestId: string, comment = 'Approved after reviewing evidence.') => {
      const target = state.requests.find((r) => r.id === requestId);
      if (!target) return { ok: false, error: 'Request not found.' };
      const amount = target.proposedAction?.amount ?? target.amount ?? 0;
      if (!permissions.canApprove(amount)) {
        return {
          ok: false,
          error:
            permissions.role === 'Agent'
              ? 'Agents cannot approve refunds. Switch to Manager or Admin.'
              : `Managers can only approve up to $1,000. This refund ($${amount.toFixed(2)}) requires an Admin.`,
        };
      }
      if (target.proposedAction?.requiredRole === 'Admin' && permissions.role !== 'Admin') {
        return {
          ok: false,
          error: 'This request requires Admin approval.',
        };
      }

      const actor = actorInfo();
      const nowIso = new Date().toISOString();
      const createdMinutes = Math.max(1, Math.round((Date.now() - new Date(target.createdAt).getTime()) / 60000));

      setState((prev) => {
        const payments = target.orderId
          ? prev.payments.map((p) => {
              if (p.orderId.toLowerCase() === target.orderId!.toLowerCase()) {
                const updated = { ...p, status: 'Refunded' as const, refundedAmount: amount, refundedAt: nowIso };
                syncPayment(updated);
                return updated;
              }
              return p;
            })
          : prev.payments;
        const orders = target.orderId
          ? prev.orders.map((o) => {
              if (o.id.toLowerCase() === target.orderId!.toLowerCase()) {
                const updated = { ...o, status: 'Refunded' as const, eligibleForRefund: false };
                syncOrder(updated);
                return updated;
              }
              return o;
            })
          : prev.orders;

        const audit = createAuditEntry({
          ...actor,
          action: 'approval.approved',
          entityType: 'Request',
          entityId: requestId,
          summary: `Approved $${amount.toFixed(2)} refund on ${target.orderId ?? requestId}`,
          details: comment.trim() || undefined,
        });
        const requests = prev.requests.map((r) => {
          if (r.id !== requestId) return r;
          const updated: SupportRequest = {
            ...r,
            status: 'Approved',
            updatedAt: nowIso,
            resolvedAt: nowIso,
            resolutionMinutes: createdMinutes,
            approval: {
              status: 'approved',
              decidedById: actor.actorId,
              decidedByName: actor.actorName,
              decidedByRole: actor.actorRole,
              decidedAt: nowIso,
              comment: comment.trim() || 'Approved.',
              originalAmount: amount,
              finalAmount: amount,
            },
          };
          syncRequest(updated);
          return updated;
        });
        syncAuditEntries([audit]);

        return {
          ...prev,
          payments,
          orders,
          requests,
          auditLog: [audit, ...prev.auditLog],
        };
      });

      pushToast({ title: `Approved ${requestId}`, description: `Refund of $${amount.toFixed(2)} recorded.`, variant: 'success' });
      return { ok: true };
    },
    [state.requests, permissions, actorInfo, pushToast]
  );

  const editAndApproveRequest = useCallback(
    (requestId: string, newAmount: number, comment: string) => {
      if (!comment.trim()) {
        return { ok: false, error: 'A comment is required when editing an approval.' };
      }
      if (Number.isNaN(newAmount) || newAmount <= 0) {
        return { ok: false, error: 'Please enter a valid refund amount greater than $0.' };
      }
      const target = state.requests.find((r) => r.id === requestId);
      if (!target) return { ok: false, error: 'Request not found.' };
      const originalAmount = target.proposedAction?.amount ?? target.amount ?? 0;

      if (permissions.role === 'Agent') {
        return { ok: false, error: 'Agents cannot edit or approve requests.' };
      }
      if (permissions.role === 'Manager' && (originalAmount > 1000 || newAmount > 1000)) {
        return { ok: false, error: 'Managers can only edit and approve refunds up to $1,000.' };
      }

      const actor = actorInfo();
      const nowIso = new Date().toISOString();
      const createdMinutes = Math.max(1, Math.round((Date.now() - new Date(target.createdAt).getTime()) / 60000));

      setState((prev) => {
        const payments = target.orderId
          ? prev.payments.map((p) => {
              if (p.orderId.toLowerCase() === target.orderId!.toLowerCase()) {
                const updated = {
                  ...p,
                  status: newAmount < p.amount ? ('Partially Refunded' as const) : ('Refunded' as const),
                  refundedAmount: newAmount,
                  refundedAt: nowIso,
                };
                syncPayment(updated);
                return updated;
              }
              return p;
            })
          : prev.payments;

        const audit = createAuditEntry({
          ...actor,
          action: 'approval.edited',
          entityType: 'Request',
          entityId: requestId,
          summary: `Edited & approved ${requestId}: $${originalAmount.toFixed(2)} → $${newAmount.toFixed(2)}`,
          details: comment.trim(),
        });
        const requests = prev.requests.map((r) => {
          if (r.id !== requestId) return r;
          const updated: SupportRequest = {
            ...r,
            status: 'Approved',
            amount: newAmount,
            updatedAt: nowIso,
            resolvedAt: nowIso,
            resolutionMinutes: createdMinutes,
            proposedAction: r.proposedAction ? { ...r.proposedAction, amount: newAmount } : undefined,
            approval: {
              status: 'edited',
              decidedById: actor.actorId,
              decidedByName: actor.actorName,
              decidedByRole: actor.actorRole,
              decidedAt: nowIso,
              comment: comment.trim(),
              originalAmount,
              finalAmount: newAmount,
            },
          };
          syncRequest(updated);
          return updated;
        });
        syncAuditEntries([audit]);

        return {
          ...prev,
          payments,
          requests,
          auditLog: [audit, ...prev.auditLog],
        };
      });

      pushToast({
        title: `Edited & approved ${requestId}`,
        description: `Amount updated to $${newAmount.toFixed(2)}.`,
        variant: 'success',
      });
      return { ok: true };
    },
    [state.requests, permissions.role, actorInfo, pushToast]
  );

  const rejectRequest = useCallback(
    (requestId: string, comment: string) => {
      if (!comment.trim()) {
        return { ok: false, error: 'A comment explaining the rejection is required.' };
      }
      const target = state.requests.find((r) => r.id === requestId);
      if (!target) return { ok: false, error: 'Request not found.' };
      const amount = target.proposedAction?.amount ?? target.amount ?? 0;

      if (permissions.role === 'Agent') {
        return { ok: false, error: 'Agents cannot reject approvals.' };
      }
      if (permissions.role === 'Manager' && amount > 1000) {
        return { ok: false, error: 'Managers cannot decide requests over $1,000. Escalated to Admin.' };
      }

      const actor = actorInfo();
      const nowIso = new Date().toISOString();
      const createdMinutes = Math.max(1, Math.round((Date.now() - new Date(target.createdAt).getTime()) / 60000));

      setState((prev) => {
        const audit = createAuditEntry({
          ...actor,
          action: 'approval.rejected',
          entityType: 'Request',
          entityId: requestId,
          summary: `Rejected ${requestId} ($${amount.toFixed(2)})`,
          details: comment.trim(),
        });
        const requests = prev.requests.map((r) => {
          if (r.id !== requestId) return r;
          const updated: SupportRequest = {
            ...r,
            status: 'Rejected',
            updatedAt: nowIso,
            resolvedAt: nowIso,
            resolutionMinutes: createdMinutes,
            approval: {
              status: 'rejected',
              decidedById: actor.actorId,
              decidedByName: actor.actorName,
              decidedByRole: actor.actorRole,
              decidedAt: nowIso,
              comment: comment.trim(),
              originalAmount: amount,
            },
          };
          syncRequest(updated);
          return updated;
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          requests,
          auditLog: [audit, ...prev.auditLog],
        };
      });

      pushToast({ title: `Rejected ${requestId}`, description: 'Comment recorded in the audit log.', variant: 'info' });
      return { ok: true };
    },
    [state.requests, permissions.role, actorInfo, pushToast]
  );

  const updateRequestStatus = useCallback(
    (requestId: string, status: RequestStatus, comment: string) => {
      const actor = actorInfo();
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const audit = createAuditEntry({
          ...actor,
          action: 'request.escalated',
          entityType: 'Request',
          entityId: requestId,
          summary: `Updated status of ${requestId} to ${status}`,
          details: comment,
        });
        const requests = prev.requests.map((r) => {
          if (r.id !== requestId) return r;
          const updated: SupportRequest = {
            ...r,
            status,
            updatedAt: nowIso,
            resolvedAt: status === 'Approved' || status === 'Rejected' || status === 'Auto-Resolved' ? nowIso : r.resolvedAt,
          };
          syncRequest(updated);
          return updated;
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          requests,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      pushToast({ title: `Updated ${requestId} → ${status}`, variant: 'info' });
    },
    [actorInfo, pushToast]
  );

  const addNote = useCallback(
    (requestId: string, content: string) => {
      if (!content.trim()) return;
      const actor = actorInfo();
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const audit = createAuditEntry({
          ...actor,
          action: 'request.note_added',
          entityType: 'Request',
          entityId: requestId,
          summary: `Added internal note on ${requestId}`,
          details: content.trim(),
        });
        const requests = prev.requests.map((r) => {
          if (r.id !== requestId) return r;
          const updated: SupportRequest = {
            ...r,
            updatedAt: nowIso,
            notes: [
              ...r.notes,
              {
                id: `NOTE-${Date.now().toString(36).toUpperCase()}`,
                authorId: actor.actorId,
                authorName: actor.actorName,
                authorRole: actor.actorRole,
                content: content.trim(),
                createdAt: nowIso,
              },
            ],
          };
          syncRequest(updated);
          return updated;
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          requests,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      pushToast({ title: 'Note saved', variant: 'success' });
    },
    [actorInfo, pushToast]
  );

  const sendDraftReply = useCallback(
    (requestId: string, content: string) => {
      const actor = actorInfo();
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const audit = createAuditEntry({
          ...actor,
          action: 'reply.sent',
          entityType: 'Request',
          entityId: requestId,
          summary: `Sent customer reply for ${requestId}`,
          details: content.slice(0, 120),
        });
        const requests = prev.requests.map((r) => {
          if (r.id !== requestId) return r;
          const updated: SupportRequest = { ...r, draftReply: content, replySentAt: nowIso, updatedAt: nowIso };
          syncRequest(updated);
          return updated;
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          requests,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      pushToast({ title: 'Customer reply sent', description: 'Logged in Gmail Workspace (demo).', variant: 'success' });
    },
    [actorInfo, pushToast]
  );

  const updateRule = useCallback(
    (ruleId: string, patch: Partial<WorkflowRule>) => {
      if (!permissions.canEditWorkflows) {
        return { ok: false, error: 'Only Admins and Managers can edit workflow rules.' };
      }
      const actor = actorInfo();
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const target = prev.rules.find((r) => r.id === ruleId);
        const rules = prev.rules.map((r) => {
          if (r.id !== ruleId) return r;
          const updated: WorkflowRule = { ...r, ...patch, updatedAt: nowIso, updatedBy: actor.actorName };
          syncRule(updated);
          return updated;
        });
        const audit = createAuditEntry({
          ...actor,
          action: 'rule.updated',
          entityType: 'Rule',
          entityId: ruleId,
          summary: `Updated workflow rule "${patch.name ?? target?.name ?? ruleId}"`,
          details: JSON.stringify(patch),
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          rules,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      pushToast({ title: 'Rule saved', description: 'Applies immediately to the next request.', variant: 'success' });
      return { ok: true };
    },
    [permissions.canEditWorkflows, actorInfo, pushToast]
  );

  const toggleRule = useCallback(
    (ruleId: string) => {
      if (!permissions.canEditWorkflows) {
        return { ok: false, error: 'Only Admins and Managers can change workflow rules.' };
      }
      const target = state.rules.find((r) => r.id === ruleId);
      if (!target) return { ok: false, error: 'Rule not found.' };
      if (target.isSystemLocked) {
        return { ok: false, error: 'This core safety rule is locked and cannot be turned off.' };
      }
      const actor = actorInfo();
      const nextEnabled = !target.enabled;
      const nowIso = new Date().toISOString();

      setState((prev) => {
        const rules = prev.rules.map((r) => {
          if (r.id !== ruleId) return r;
          const updated: WorkflowRule = { ...r, enabled: nextEnabled, updatedAt: nowIso, updatedBy: actor.actorName };
          syncRule(updated);
          return updated;
        });
        const audit = createAuditEntry({
          ...actor,
          action: 'rule.toggled',
          entityType: 'Rule',
          entityId: ruleId,
          summary: `${nextEnabled ? 'Enabled' : 'Disabled'} rule "${target.name}"`,
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          rules,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      pushToast({
        title: `Rule ${nextEnabled ? 'enabled' : 'disabled'}`,
        description: target.name,
        variant: 'info',
      });
      return { ok: true };
    },
    [state.rules, permissions.canEditWorkflows, actorInfo, pushToast]
  );

  const addRule = useCallback(
    (rule: Omit<WorkflowRule, 'id' | 'updatedAt' | 'updatedBy'>) => {
      if (!permissions.canEditWorkflows) {
        return { ok: false, error: 'Only Admins and Managers can create rules.' };
      }
      const actor = actorInfo();
      const id = `RULE-${Date.now().toString(36).toUpperCase()}`;
      const newRule: WorkflowRule = {
        ...rule,
        id,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.actorName,
      };
      const audit = createAuditEntry({
        ...actor,
        action: 'rule.created',
        entityType: 'Rule',
        entityId: id,
        summary: `Created workflow rule "${newRule.name}"`,
      });
      syncRule(newRule);
      syncAuditEntries([audit]);
      setState((prev) => ({
        ...prev,
        rules: [...prev.rules, newRule],
        auditLog: [audit, ...prev.auditLog],
      }));
      pushToast({ title: 'Rule created', description: newRule.name, variant: 'success' });
      return { ok: true };
    },
    [permissions.canEditWorkflows, actorInfo, pushToast]
  );

  const deleteRule = useCallback(
    (ruleId: string) => {
      if (!permissions.canEditWorkflows) {
        return { ok: false, error: 'Only Admins and Managers can delete rules.' };
      }
      const target = state.rules.find((r) => r.id === ruleId);
      if (!target) return { ok: false, error: 'Rule not found.' };
      if (target.isSystemLocked) {
        return { ok: false, error: 'Core safety rules cannot be deleted.' };
      }
      const actor = actorInfo();
      const audit = createAuditEntry({
        ...actor,
        action: 'rule.deleted',
        entityType: 'Rule',
        entityId: ruleId,
        summary: `Deleted rule "${target.name}"`,
      });
      deleteRuleRow(ruleId);
      syncAuditEntries([audit]);
      setState((prev) => ({
        ...prev,
        rules: prev.rules.filter((r) => r.id !== ruleId),
        auditLog: [audit, ...prev.auditLog],
      }));
      pushToast({ title: 'Rule deleted', description: target.name, variant: 'info' });
      return { ok: true };
    },
    [state.rules, permissions.canEditWorkflows, actorInfo, pushToast]
  );

  const toggleIntegration = useCallback(
    (integrationId: string) => {
      if (!permissions.canManageIntegrations) {
        return { ok: false, error: 'Only Admins can connect or disconnect integrations.' };
      }
      const target = state.integrations.find((i) => i.id === integrationId);
      if (!target) return { ok: false, error: 'Integration not found.' };
      const nextConnected = !target.connected;
      const actor = actorInfo();
      const nowIso = new Date().toISOString();

      setState((prev) => {
        const integrations = prev.integrations.map((i): Integration => {
          if (i.id !== integrationId) return i;
          const updated: Integration = {
            ...i,
            connected: nextConnected,
            status: nextConnected ? 'Connected' : 'Disconnected',
            lastSyncedAt: nextConnected ? nowIso : i.lastSyncedAt,
          };
          syncIntegration(updated);
          return updated;
        });
        const audit = createAuditEntry({
          ...actor,
          action: nextConnected ? 'integration.connected' : 'integration.disconnected',
          entityType: 'Integration',
          entityId: integrationId,
          summary: `${nextConnected ? 'Connected' : 'Disconnected'} ${target.name}`,
          details: nextConnected
            ? 'Automatic lookups resumed.'
            : 'New requests requiring this tool will be sent to a person.',
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          integrations,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      pushToast({
        title: `${target.name} ${nextConnected ? 'connected' : 'disconnected'}`,
        description: nextConnected
          ? 'Ready for automated lookups.'
          : 'Safety rule active: requests using this tool will route to a person.',
        variant: nextConnected ? 'success' : 'warning',
      });
      return { ok: true };
    },
    [state.integrations, permissions.canManageIntegrations, actorInfo, pushToast]
  );

  const markIntegrationSynced = useCallback((integrationId: string, latencyMs: number) => {
    setState((prev) => ({
      ...prev,
      integrations: prev.integrations.map((i) => {
        if (i.id !== integrationId) return i;
        const updated = { ...i, lastSyncedAt: new Date().toISOString(), latencyMs };
        syncIntegration(updated);
        return updated;
      }),
    }));
  }, []);

  const pauseAutomation = useCallback(
    (reason: string) => {
      if (!permissions.canPauseAutomation) {
        return { ok: false, error: 'Only Admins and Managers can pause automation.' };
      }
      const actor = actorInfo();
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const pauseMeta = {
          automationPaused: true,
          automationPausedBy: actor.actorName,
          automationPausedAt: nowIso,
          automationPauseReason: reason.trim() || 'Manual safety pause',
        };
        const audit = createAuditEntry({
          ...actor,
          action: 'automation.paused',
          entityType: 'System',
          entityId: 'AUTOMATION',
          summary: 'Paused all automation globally',
          details: reason.trim() || 'All incoming requests will wait for human approval.',
        });
        syncSettings(prev.preferences, pauseMeta);
        syncAuditEntries([audit]);
        return {
          ...prev,
          ...pauseMeta,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      pushToast({
        title: 'All automation paused',
        description: 'New requests will queue for human review until resumed.',
        variant: 'warning',
      });
      return { ok: true };
    },
    [permissions.canPauseAutomation, actorInfo, pushToast]
  );

  const resumeAutomation = useCallback(() => {
    if (!permissions.canPauseAutomation) {
      return { ok: false, error: 'Only Admins and Managers can resume automation.' };
    }
    const actor = actorInfo();
    setState((prev) => {
      const pauseMeta = {
        automationPaused: false,
        automationPausedBy: undefined,
        automationPausedAt: undefined,
        automationPauseReason: undefined,
      };
      const audit = createAuditEntry({
        ...actor,
        action: 'automation.resumed',
        entityType: 'System',
        entityId: 'AUTOMATION',
        summary: 'Resumed automated workflow execution',
      });
      syncSettings(prev.preferences, pauseMeta);
      syncAuditEntries([audit]);
      return {
        ...prev,
        ...pauseMeta,
        auditLog: [audit, ...prev.auditLog],
      };
    });
    pushToast({ title: 'Automation resumed', description: 'Rules are active again.', variant: 'success' });
    return { ok: true };
  }, [permissions.canPauseAutomation, actorInfo, pushToast]);

  const addUser = useCallback(
    (user: { name: string; email: string; role: UserRole; title: string }) => {
      if (!permissions.canManageUsers) {
        return { ok: false, error: 'Only Admins can add users.' };
      }
      if (!user.name.trim() || !user.email.trim()) {
        return { ok: false, error: 'Name and email are required.' };
      }
      const actor = actorInfo();
      const id = `USR-${Date.now().toString(36).toUpperCase()}`;
      const newUser: User = {
        id,
        name: user.name.trim(),
        email: user.email.trim(),
        role: user.role,
        title: user.title.trim() || user.role,
        avatarInitials: getInitials(user.name),
        active: true,
        lastActiveAt: new Date().toISOString(),
      };
      const audit = createAuditEntry({
        ...actor,
        action: 'user.created',
        entityType: 'User',
        entityId: id,
        summary: `Added user ${newUser.name} as ${newUser.role}`,
      });
      syncUser(newUser);
      syncAuditEntries([audit]);
      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        auditLog: [audit, ...prev.auditLog],
      }));
      pushToast({ title: `Added ${newUser.name}`, description: `Role: ${newUser.role}`, variant: 'success' });
      return { ok: true };
    },
    [permissions.canManageUsers, actorInfo, pushToast]
  );

  const updateUserRole = useCallback(
    (userId: string, role: UserRole) => {
      if (!permissions.canManageUsers) {
        return { ok: false, error: 'Only Admins can change user roles.' };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'User not found.' };
      const actor = actorInfo();
      setState((prev) => {
        const users = prev.users.map((u) => {
          if (u.id !== userId) return u;
          const updated = { ...u, role };
          syncUser(updated);
          return updated;
        });
        const audit = createAuditEntry({
          ...actor,
          action: 'user.role_changed',
          entityType: 'User',
          entityId: userId,
          summary: `Changed ${target.name}'s role from ${target.role} to ${role}`,
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          users,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      pushToast({ title: 'Role updated', description: `${target.name} is now ${role}.`, variant: 'success' });
      return { ok: true };
    },
    [state.users, permissions.canManageUsers, actorInfo, pushToast]
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      if (!permissions.canManageUsers) {
        return { ok: false, error: 'Only Admins can change user access.' };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'User not found.' };
      if (target.id === currentUser?.id) {
        return { ok: false, error: 'You cannot deactivate your own account.' };
      }
      const actor = actorInfo();
      const nextActive = !target.active;
      setState((prev) => {
        const users = prev.users.map((u) => {
          if (u.id !== userId) return u;
          const updated = { ...u, active: nextActive };
          syncUser(updated);
          return updated;
        });
        const audit = createAuditEntry({
          ...actor,
          action: 'user.role_changed',
          entityType: 'User',
          entityId: userId,
          summary: `${nextActive ? 'Activated' : 'Deactivated'} user ${target.name}`,
        });
        syncAuditEntries([audit]);
        return {
          ...prev,
          users,
          auditLog: [audit, ...prev.auditLog],
        };
      });
      return { ok: true };
    },
    [state.users, currentUser?.id, permissions.canManageUsers, actorInfo]
  );

  const updatePreferences = useCallback(
    (patch: Partial<WorkspacePreferences>) => {
      const actor = actorInfo();
      setState((prev) => {
        const nextPrefs = { ...prev.preferences, ...patch };
        syncSettings(nextPrefs, prev);
        const isThemeOnly = Object.keys(patch).length === 1 && 'theme' in patch;
        const audit = isThemeOnly
          ? null
          : createAuditEntry({
              ...actor,
              action: 'settings.updated',
              entityType: 'Settings',
              entityId: 'PREFS',
              summary: `Updated workspace preferences`,
              details: Object.keys(patch).join(', '),
            });
        if (audit) syncAuditEntries([audit]);
        return {
          ...prev,
          preferences: nextPrefs,
          auditLog: audit ? [audit, ...prev.auditLog] : prev.auditLog,
        };
      });
    },
    [actorInfo]
  );

  const resetDemo = useCallback(
    (keepSignedIn = true) => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      clearWorkspaceState();
      const fresh = createInitialAppState();
      if (keepSignedIn && currentUser) {
        fresh.currentUserId =
          fresh.users.find((u) => u.role === currentUser.role)?.id ?? fresh.users[0].id;
      }
      fresh.auditLog = [
        createAuditEntry({
          actorId: currentUser?.id ?? 'SYSTEM',
          actorName: currentUser?.name ?? 'System',
          actorRole: currentUser?.role ?? 'System',
          action: 'demo.reset',
          entityType: 'System',
          entityId: 'DEMO',
          summary: 'Reset demo workspace back to initial sample data',
        }),
        ...fresh.auditLog,
      ];
      setProcessingRequestIds([]);
      setState(fresh);
      if (isSupabaseConfigured) {
        setSupabaseStatus('syncing');
        void resetWorkspaceInSupabase(fresh)
          .then(() => {
            setSupabaseStatus('connected');
            setSupabaseError(undefined);
          })
          .catch((err) => {
            setSupabaseStatus('error');
            setSupabaseError(err instanceof Error ? err.message : 'Reset sync failed');
          });
      }
      pushToast({
        title: 'Demo reset',
        description: isSupabaseConfigured
          ? 'Restored sample data in Supabase and browser.'
          : 'Restored 20 sample requests, default rules, and integrations.',
        variant: 'info',
      });
    },
    [currentUser, pushToast]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      currentUser,
      permissions,
      toasts,
      dismissToast,
      pushToast,
      isTourOpen,
      openTour,
      closeTour,
      signInAsRole,
      signInAsUser,
      signOut,
      createRequest,
      approveRequest,
      editAndApproveRequest,
      rejectRequest,
      updateRequestStatus,
      addNote,
      sendDraftReply,
      updateRule,
      toggleRule,
      addRule,
      deleteRule,
      toggleIntegration,
      markIntegrationSynced,
      pauseAutomation,
      resumeAutomation,
      addUser,
      updateUserRole,
      toggleUserActive,
      updatePreferences,
      resetDemo,
      processingRequestIds,
      supabaseStatus,
      supabaseError,
    }),
    [
      state,
      currentUser,
      permissions,
      toasts,
      dismissToast,
      pushToast,
      isTourOpen,
      openTour,
      closeTour,
      signInAsRole,
      signInAsUser,
      signOut,
      createRequest,
      approveRequest,
      editAndApproveRequest,
      rejectRequest,
      updateRequestStatus,
      addNote,
      sendDraftReply,
      updateRule,
      toggleRule,
      addRule,
      deleteRule,
      toggleIntegration,
      markIntegrationSynced,
      pauseAutomation,
      resumeAutomation,
      addUser,
      updateUserRole,
      toggleUserActive,
      updatePreferences,
      resetDemo,
      processingRequestIds,
      supabaseStatus,
      supabaseError,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
