import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { PriorityBadge, StatusBadge } from '../components/requests/StatusBadge';
import { formatCurrency, formatDateTime, formatRelativeTime } from '../utils/format';
import type { SupportRequest } from '../types';

type DecisionModalMode = 'edit' | 'reject' | null;

export function ApprovalsPage() {
  const {
    state,
    permissions,
    approveRequest,
    editAndApproveRequest,
    rejectRequest,
    pushToast,
  } = useApp();

  const [activeRequest, setActiveRequest] = useState<SupportRequest | null>(null);
  const [modalMode, setModalMode] = useState<DecisionModalMode>(null);
  const [editedAmount, setEditedAmount] = useState('');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState('');

  const pending = useMemo(
    () =>
      state.requests
        .filter((r) => r.status === 'Pending Approval')
        .sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0)),
    [state.requests]
  );

  const recentDecisions = useMemo(
    () =>
      state.requests
        .filter((r) => r.approval)
        .sort(
          (a, b) =>
            new Date(b.approval?.decidedAt ?? 0).getTime() -
            new Date(a.approval?.decidedAt ?? 0).getTime()
        )
        .slice(0, 8),
    [state.requests]
  );

  const openModal = (req: SupportRequest, mode: DecisionModalMode) => {
    setActiveRequest(req);
    setModalMode(mode);
    setEditedAmount(String(req.proposedAction?.amount ?? req.amount ?? ''));
    setComment('');
    setFormError('');
  };

  const closeModal = () => {
    setActiveRequest(null);
    setModalMode(null);
    setComment('');
    setFormError('');
  };

  const handleQuickApprove = (req: SupportRequest) => {
    const res = approveRequest(req.id, `Approved by ${permissions.role} after verifying evidence.`);
    if (!res.ok) {
      pushToast({ title: 'Approval blocked', description: res.error, variant: 'error' });
    }
  };

  const handleSubmitDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest || !modalMode) return;
    if (!comment.trim()) {
      setFormError(
        modalMode === 'reject'
          ? 'Please add a comment explaining why this request is rejected.'
          : 'Please add a comment explaining why the amount was edited.'
      );
      return;
    }

    if (modalMode === 'reject') {
      const res = rejectRequest(activeRequest.id, comment);
      if (!res.ok) {
        setFormError(res.error ?? 'Could not reject request.');
        return;
      }
      closeModal();
      return;
    }

    const parsed = Number(editedAmount.replace(/[$,\s]/g, ''));
    if (Number.isNaN(parsed) || parsed <= 0) {
      setFormError('Enter a valid amount greater than $0.');
      return;
    }
    const res = editAndApproveRequest(activeRequest.id, parsed, comment);
    if (!res.ok) {
      setFormError(res.error ?? 'Could not update approval.');
      return;
    }
    closeModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Approvals</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Review proposed actions, verify evidence, and approve, edit, or reject.
          </p>
        </div>
        <Badge tone={permissions.role === 'Agent' ? 'neutral' : 'accent'}>
          <ShieldCheck className="h-3.5 w-3.5" />
          {permissions.role === 'Admin'
            ? 'Admin: can approve any amount'
            : permissions.role === 'Manager'
            ? 'Manager: can approve up to $1,000'
            : 'Agent: read-only access'}
        </Badge>
      </div>

      {permissions.role === 'Agent' && (
        <div className="rounded-2xl border border-border-default bg-surface-subtle/70 px-4 py-3 text-sm text-ink-muted flex items-center gap-2.5">
          <Lock className="h-4 w-4 shrink-0 text-ink-subtle" />
          <span>
            You are signed in as <strong>Agent</strong>. You can view pending approvals and add internal notes on request pages, but only Managers (up to $1,000) and Admins (any amount) can decide.
          </span>
        </div>
      )}

      {/* Pending Queue */}
      {pending.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
            title="All caught up"
            description="No requests are currently waiting for approval. New requests over your auto-refund limit will appear here."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {pending.map((req) => {
            const amount = req.proposedAction?.amount ?? req.amount ?? 0;
            const requiresAdmin = req.proposedAction?.requiredRole === 'Admin' || amount > 1000;
            const allowed = permissions.canApprove(amount) && (!requiresAdmin || permissions.role === 'Admin');

            return (
              <Card key={req.id} className="overflow-hidden">
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/requests/${req.id}`}
                          className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1 tabular-nums"
                        >
                          {req.id}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                        <PriorityBadge priority={req.priority} />
                        <Badge tone={requiresAdmin ? 'danger' : 'warning'}>
                          {requiresAdmin ? 'Requires Admin (> $1,000)' : 'Manager or Admin'}
                        </Badge>
                        <span className="text-xs text-ink-subtle">{formatRelativeTime(req.createdAt)}</span>
                      </div>
                      <h2 className="mt-1.5 text-base font-semibold text-ink">{req.subject}</h2>
                      <p className="text-xs text-ink-subtle mt-0.5">
                        {req.customerName} ({req.customerEmail}) · Order {req.orderId ?? '—'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-ink-subtle">Proposed refund</p>
                      <p className="text-2xl font-bold text-ink tabular-nums">
                        {formatCurrency(amount)}
                      </p>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-border-default bg-surface-subtle/50 p-4 space-y-2">
                      <p className="text-xs font-semibold text-ink">Proposed action & matching rule</p>
                      <p className="text-sm text-ink-muted">
                        {req.proposedAction?.label ?? `Refund ${formatCurrency(amount)}`}
                      </p>
                      <div className="pt-1">
                        <Badge tone="neutral">
                          Rule: {req.proposedAction?.matchingRuleName ?? 'Manual review'}
                        </Badge>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border-default bg-surface-subtle/50 p-4 space-y-2">
                      <p className="text-xs font-semibold text-ink">Verified evidence</p>
                      <ul className="space-y-1.5 text-xs text-ink-muted">
                        {(req.proposedAction?.evidence ?? []).map((ev, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
                            <span>{ev}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-3 border-t border-border-default flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-ink-subtle">
                      {!allowed ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-medium">
                          <Lock className="h-3.5 w-3.5" />
                          {permissions.role === 'Agent'
                            ? 'Switch role to Manager or Admin to act on this approval.'
                            : 'Above $1,000 limit — switch role to Admin to approve, edit, or reject.'}
                        </span>
                      ) : (
                        <span>Every decision requires a record in the Audit log.</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!allowed}
                        onClick={() => openModal(req, 'reject')}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!allowed}
                        onClick={() => openModal(req, 'edit')}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button size="sm" disabled={!allowed} onClick={() => handleQuickApprove(req)}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Recent Decisions */}
      <Card>
        <CardHeader
          title="Recent approval decisions"
          description="Audited history of approved, edited, and rejected items."
        />
        {recentDecisions.length === 0 ? (
          <p className="px-6 pb-6 text-sm text-ink-subtle">No decisions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-y border-border-default bg-surface-subtle/60 text-xs font-semibold text-ink-subtle">
                  <th className="py-2.5 pl-6 pr-3">Request</th>
                  <th className="py-2.5 px-3">Decision</th>
                  <th className="py-2.5 px-3">Reviewer</th>
                  <th className="py-2.5 px-3">Comment</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {recentDecisions.map((req) => (
                  <tr key={req.id} className="hover:bg-surface-subtle/40">
                    <td className="py-3 pl-6 pr-3 whitespace-nowrap">
                      <Link to={`/requests/${req.id}`} className="font-semibold text-xs text-accent hover:underline">
                        {req.id}
                      </Link>
                      <p className="text-xs text-ink-muted">{formatCurrency(req.amount)}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs">
                      <p className="font-medium text-ink">{req.approval?.decidedByName}</p>
                      <p className="text-ink-subtle">{req.approval?.decidedByRole}</p>
                    </td>
                    <td className="py-3 px-3 text-xs text-ink-muted max-w-md">
                      {req.approval?.comment}
                    </td>
                    <td className="py-3 pl-3 pr-6 whitespace-nowrap text-right text-xs text-ink-subtle">
                      {formatDateTime(req.approval?.decidedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Edit / Reject Modal (comment strictly required!) */}
      <Modal
        open={Boolean(modalMode && activeRequest)}
        onClose={closeModal}
        title={
          modalMode === 'edit'
            ? `Edit & approve ${activeRequest?.id ?? ''}`
            : `Reject ${activeRequest?.id ?? ''}`
        }
        description={
          modalMode === 'edit'
            ? 'Adjust the refund amount and leave a required comment for the audit log.'
            : 'Explain why this request is rejected. A comment is required.'
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={closeModal}>
              Cancel
            </Button>
            <Button
              variant={modalMode === 'reject' ? 'danger' : 'primary'}
              onClick={handleSubmitDecision}
            >
              {modalMode === 'reject' ? 'Confirm rejection' : 'Save & approve'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitDecision} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-500/10 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          {modalMode === 'edit' && (
            <div>
              <label htmlFor="edit-amount" className="block text-xs font-medium text-ink mb-1">
                New refund amount ($)
              </label>
              <input
                id="edit-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={editedAmount}
                onChange={(e) => setEditedAmount(e.target.value)}
                className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
              {permissions.role === 'Manager' && (
                <p className="mt-1 text-[11px] text-ink-subtle">
                  Manager limit: up to $1,000.00.
                </p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="decision-comment" className="block text-xs font-medium text-ink mb-1">
              Comment <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="decision-comment"
              rows={3}
              required
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setFormError('');
              }}
              placeholder={
                modalMode === 'reject'
                  ? 'e.g., Outside 30-day return window; offered warranty repair.'
                  : 'e.g., Partial refund excluding expedited shipping fee.'
              }
              className="w-full rounded-lg border border-border-default bg-surface p-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
