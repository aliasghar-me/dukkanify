/**
 * Route-level loading UI. Next.js shows this while a server component's data
 * fetch is in flight, so a slow API produces a skeleton rather than a frozen
 * page with no feedback.
 */
export default function Loading() {
  return (
    <div
      className="grid min-h-screen place-items-center bg-sand"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-4">
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-oud/20 border-t-gold"
          aria-hidden
        />
        <p className="text-sm text-neutral-500">Loading…</p>
      </div>
    </div>
  );
}
