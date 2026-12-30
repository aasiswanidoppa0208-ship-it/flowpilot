import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Mail,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { PriorityBadge, StatusBadge } from '../components/requests/StatusBadge';
import { StepTimeline } from '../components/requests/StepTimeline';
import { formatCurrency, formatDateTime, formatRelativeTime } from '../utils/format';

export function RequestDetailPage() {
  const { id } = useParams();
  const { state, addNote, sendDraftReply, pushToast, permissions } = useApp();

  const request = state.requests.find((r) => r.id === id);

  const [noteInput, setNoteInput] = useState('');
  const [replyText, setReplyText] = useState(request?.draftReply ?? '');

  useEffect(() => {
    setReplyText(request?.draftReply ?? '');
  }, [request?.id, request?.draftReply]);

  if (!request) {
    return (
      <Card className="p-6">
        <EmptyState
          title="Request not found"
          description={`We couldn't find request "${id ?? ''}". It may have been cleared when the demo was reset.`}
          action={
            <Link to="/requests">
              <Button variant="outline">Back to requests</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    addNote(request.id, noteInput);
    setNoteInput('');
  };

  const handleCopyReply = async () => {
    try {
      await navigator.clipboard.writeText(replyText);
      pushToast({ title: 'Reply copied to clipboard', variant: 'success' });
    } catch {
      pushToast({ title: 'Copy failed', description: 'Select the text manually to copy.', variant: 'warning' });
    }
  };

  const handleSendReply = () => {
    if (!replyText.trim()) return;
    sendDraftReply(request.id, replyText);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/requests"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-subtle hover:text-ink mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to requests
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
              {request.subject}
            </h1>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
            <span className="font-semibold text-ink tabular-nums">{request.id}</span>
            <span>·</span>
            <span>{request.category}</span>
            <span>·</span>
            <span>{request.channel}</span>
            <span>·</span>
            <span>Owner: {request.ownerName}</span>
            <span>·</span>
            <span>{formatDateTime(request.createdAt)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={request.status} />
          <PriorityBadge priority={request.priority} />
          {request.status === 'Pending Approval' && (
            <Link to="/approvals">
              <Button size="sm">Review in Approvals</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Live Processing Banner */}
      {request.status === 'Processing' && (
        <div
          role="status"
          className="rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 flex items-center gap-3 text-sm text-ink"
        >
          <Sparkles className="h-4 w-4 text-accent animate-pulse shrink-0" />
          <span>
            <strong>FlowPilot agent is working through this request step by step…</strong> Check the timeline below as each tool responds.
          </span>
        </div>
      )}

      {/* Prompt-Injection Safety Banner */}
      {request.extracted.promptInjectionDetected && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 p-4 flex items-start gap-3"
        >
          <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-rose-900 dark:text-rose-200">
              Safety guard blocked suspicious instructions inside customer message
            </p>
            <p className="mt-1 text-xs text-rose-800 dark:text-rose-300">
              Text inside customer messages can never change workflow rules or user permissions. Detected:{' '}
              {request.extracted.promptInjectionFlags.join(' · ')}.
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Customer Message */}
          <Card>
            <CardHeader
              title="Customer message"
              description={`From ${request.customerName} (${request.customerEmail}) via ${request.channel}`}
            />
            <div className="px-6 pb-5">
              <div className="rounded-xl border border-border-default bg-surface-subtle/60 p-4 text-sm text-ink leading-relaxed whitespace-pre-wrap">
                {request.customerMessage}
              </div>
              {request.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {request.tags.map((tag) => (
                    <Badge key={tag} tone="neutral">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Agent Timeline */}
          <Card>
            <CardHeader
              title="Agent step timeline"
              description="Every check, data source, reason, result, and timestamp recorded in plain language."
            />
            <div className="px-6 pb-6">
              <StepTimeline steps={request.steps} />
            </div>
          </Card>

          {/* Drafted Customer Reply */}
          <Card>
            <CardHeader
              title="Drafted customer reply"
              description={
                request.replySentAt
                  ? `Sent ${formatRelativeTime(request.replySentAt)} (${formatDateTime(request.replySentAt)})`
                  : 'Generated automatically from the decision. Review or edit before sending.'
              }
              action={
                request.replySentAt && (
                  <Badge tone="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Sent
                  </Badge>
                )
              }
            />
            <div className="px-6 pb-5 space-y-3">
              {request.status === 'Processing' ? (
                <div className="rounded-xl border border-dashed border-border-strong p-4 text-xs text-ink-subtle flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Waiting for rule evaluation to finish before drafting reply…
                </div>
              ) : (
                <>
                  <textarea
                    rows={6}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    aria-label="Drafted customer reply"
                    className="w-full rounded-xl border border-border-default bg-surface p-3.5 text-sm text-ink leading-relaxed focus:border-accent focus:outline-none"
                    placeholder="No draft reply generated for this request."
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={handleCopyReply} disabled={!replyText.trim()}>
                      <Copy className="h-3.5 w-3.5" />
                      Copy reply
                    </Button>
                    <Button size="sm" onClick={handleSendReply} disabled={!replyText.trim() || Boolean(request.replySentAt)}>
                      <Send className="h-3.5 w-3.5" />
                      {request.replySentAt ? 'Already sent' : 'Send reply (demo)'}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Extracted Details */}
          <Card>
            <CardHeader title="Extracted details" description="Structured fields parsed by FlowPilot." />
            <dl className="px-6 pb-5 space-y-3 text-sm">
              {[
                { label: 'Intent', value: request.extracted.intent },
                { label: 'Order ID', value: request.extracted.orderId ?? 'Missing' },
                {
                  label: 'Requested amount',
                  value:
                    typeof request.amount === 'number'
                      ? formatCurrency(request.amount, request.extracted.currency)
                      : 'Missing',
                },
                { label: 'Reason', value: request.extracted.reason ?? '—' },
                { label: 'Customer email', value: request.extracted.customerEmail ?? 'Missing' },
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 border-b border-border-default pb-2.5 last:border-0 last:pb-0">
                  <dt className="text-xs text-ink-subtle shrink-0">{row.label}</dt>
                  <dd
                    className={`text-xs font-medium text-right break-all ${
                      row.value === 'Missing' ? 'text-amber-700 dark:text-amber-300' : 'text-ink'
                    }`}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
            {(request.extracted.missingFields.length > 0 || request.extracted.conflictingFields.length > 0) && (
              <div className="mx-6 mb-5 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                {request.extracted.missingFields.length > 0 && (
                  <p>
                    <strong>Missing:</strong> {request.extracted.missingFields.join(', ')}
                  </p>
                )}
                {request.extracted.conflictingFields.length > 0 && (
                  <p>
                    <strong>Conflict:</strong> {request.extracted.conflictingFields.join('; ')}
                  </p>
                )}
              </div>
            )}
          </Card>

          {/* Proposed Action / Decision */}
          {request.proposedAction && (
            <Card>
              <CardHeader
                title="Decision summary"
                description={request.proposedAction.matchingRuleName ?? 'Safety check'}
              />
              <div className="px-6 pb-5 space-y-3">
                <p className="text-sm font-medium text-ink">{request.proposedAction.label}</p>
                {request.proposedAction.requiredRole && (
                  <p className="text-xs text-ink-subtle">
                    Required role:{' '}
                    <span className="font-semibold text-ink">{request.proposedAction.requiredRole}</span>
                  </p>
                )}
                <ul className="space-y-1.5 text-xs text-ink-muted">
                  {request.proposedAction.evidence.map((ev, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
                      <span>{ev}</span>
                    </li>
                  ))}
                </ul>

                {request.approval && (
                  <div className="mt-3 pt-3 border-t border-border-default text-xs space-y-1">
                    <p className="font-semibold text-ink capitalize">
                      {request.approval.status} by {request.approval.decidedByName} ({request.approval.decidedByRole})
                    </p>
                    <p className="text-ink-subtle">{formatDateTime(request.approval.decidedAt)}</p>
                    {request.approval.comment && (
                      <p className="mt-1 rounded-lg bg-surface-subtle p-2.5 text-ink-muted italic">
                        “{request.approval.comment}”
                      </p>
                    )}
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Internal Notes (Agents can always add notes) */}
          <Card>
            <CardHeader
              title={`Internal notes (${request.notes.length})`}
              description="Visible to your team only — never sent to customers."
            />
            <div className="px-6 pb-5 space-y-3">
              {request.notes.length === 0 ? (
                <p className="text-xs text-ink-subtle">No notes yet. Add context for reviewers below.</p>
              ) : (
                <div className="space-y-2.5">
                  {request.notes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-xl border border-border-default bg-surface-subtle/60 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {note.authorName}{' '}
                          <span className="font-normal text-ink-subtle">({note.authorRole})</span>
                        </span>
                        <span className="text-ink-subtle">{formatRelativeTime(note.createdAt)}</span>
                      </div>
                      <p className="mt-1.5 text-ink-muted leading-relaxed">{note.content}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddNote} className="space-y-2 pt-2">
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={`Add a note as ${permissions.role}…`}
                  aria-label="Add internal note"
                  className="w-full rounded-lg border border-border-default bg-surface p-2.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
                <Button type="submit" size="sm" variant="secondary" disabled={!noteInput.trim()} className="w-full">
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Add note
                </Button>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
