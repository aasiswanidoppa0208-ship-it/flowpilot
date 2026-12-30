import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  MinusCircle,
  ShieldBan,
  XCircle,
} from 'lucide-react';
import type { AgentStep } from '../../types';
import { formatDateTime, cn } from '../../utils/format';

export function StepTimeline({ steps }: { steps: AgentStep[] }) {
  return (
    <ol className="relative space-y-0" aria-label="Agent execution timeline">
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        const iconWrap =
          step.status === 'passed'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
            : step.status === 'warning'
            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
            : step.status === 'blocked'
            ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
            : step.status === 'failed'
            ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
            : step.status === 'running'
            ? 'bg-accent-soft text-accent border-accent/40'
            : 'bg-surface-subtle text-ink-subtle border-border-default';

        const statusLabel =
          step.status === 'passed'
            ? 'Passed'
            : step.status === 'warning'
            ? 'Review'
            : step.status === 'blocked'
            ? 'Blocked'
            : step.status === 'failed'
            ? 'Flagged'
            : step.status === 'running'
            ? 'Running…'
            : step.status === 'skipped'
            ? 'Skipped'
            : 'Queued';

        const renderIcon = () => {
          if (step.status === 'passed') return <CheckCircle2 className="h-4 w-4" />;
          if (step.status === 'warning') return <AlertTriangle className="h-4 w-4" />;
          if (step.status === 'blocked') return <ShieldBan className="h-4 w-4" />;
          if (step.status === 'failed') return <XCircle className="h-4 w-4" />;
          if (step.status === 'running') return <Loader2 className="h-4 w-4 animate-spin" />;
          if (step.status === 'skipped') return <MinusCircle className="h-4 w-4" />;
          return <Clock className="h-4 w-4" />;
        };

        return (
          <li key={step.key} className="relative flex gap-4 pb-5 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute left-[15px] top-8 bottom-0 w-px bg-border-default"
              />
            )}
            <div
              className={cn(
                'relative z-10 h-8 w-8 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                iconWrap
              )}
            >
              {renderIcon()}
            </div>
            <div
              className={cn(
                'flex-1 min-w-0 rounded-xl border p-3.5 transition-all',
                step.status === 'running'
                  ? 'border-accent/40 bg-accent-soft/40'
                  : 'border-border-default bg-surface'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-ink-subtle tabular-nums">
                    {index + 1}.
                  </span>
                  <h4 className="text-sm font-semibold text-ink">{step.label}</h4>
                  <span className="inline-flex items-center rounded-md bg-surface-subtle border border-border-default px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                    {step.source}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-ink-subtle">
                  <span className="font-medium text-ink-muted">{statusLabel}</span>
                  <span>·</span>
                  <time dateTime={step.timestamp}>
                    {step.status === 'pending' ? 'Waiting' : formatDateTime(step.timestamp)}
                  </time>
                  {typeof step.durationMs === 'number' && step.status !== 'pending' && step.status !== 'running' && (
                    <span className="hidden sm:inline tabular-nums">({step.durationMs} ms)</span>
                  )}
                </div>
              </div>
              <p className="mt-1.5 text-sm text-ink-muted">
                {step.status === 'pending' ? 'Waiting for previous step to finish…' : step.reason}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-ink-subtle">Result:</span>
                <span className="font-medium text-ink">{step.result}</span>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
