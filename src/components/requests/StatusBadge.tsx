import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Badge, type BadgeTone } from '../ui/Badge';
import type { RequestPriority, RequestStatus } from '../../types';

const statusMeta: Record<RequestStatus, { tone: BadgeTone; icon: typeof CheckCircle2; label: string }> = {
  Processing: { tone: 'info', icon: Loader2, label: 'Processing' },
  'Auto-Resolved': { tone: 'accent', icon: Sparkles, label: 'Auto-Resolved' },
  'Pending Approval': { tone: 'warning', icon: Clock, label: 'Pending Approval' },
  Approved: { tone: 'success', icon: CheckCircle2, label: 'Approved' },
  Rejected: { tone: 'danger', icon: XCircle, label: 'Rejected' },
  Escalated: { tone: 'danger', icon: ShieldAlert, label: 'Escalated' },
  'Needs Info': { tone: 'neutral', icon: HelpCircle, label: 'Needs Info' },
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const meta = statusMeta[status] ?? statusMeta['Needs Info'];
  const Icon = meta.icon;
  return (
    <Badge tone={meta.tone}>
      <Icon className={`h-3 w-3 ${status === 'Processing' ? 'animate-spin' : ''}`} aria-hidden="true" />
      {meta.label}
    </Badge>
  );
}

const priorityMeta: Record<RequestPriority, { tone: BadgeTone; label: string }> = {
  Low: { tone: 'neutral', label: 'Low' },
  Medium: { tone: 'info', label: 'Medium' },
  High: { tone: 'warning', label: 'High' },
  Urgent: { tone: 'danger', label: 'Urgent' },
};

export function PriorityBadge({ priority }: { priority: RequestPriority }) {
  const meta = priorityMeta[priority];
  return (
    <Badge tone={meta.tone}>
      {priority === 'Urgent' && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
      {meta.label}
    </Badge>
  );
}
