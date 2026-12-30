export function LoadingState({ label = 'Loading workspace data…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 gap-3" role="status" aria-live="polite">
      <div className="h-7 w-7 rounded-full border-2 border-accent border-t-transparent animate-spin" />
      <p className="text-sm text-ink-subtle">{label}</p>
    </div>
  );
}
