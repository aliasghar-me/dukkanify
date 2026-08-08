/**
 * Loading UI for the authenticated dashboard.
 *
 * Deliberately scoped to this segment rather than the app root. A `loading.tsx`
 * wraps its segment in a Suspense boundary, which makes the response stream —
 * and once the shell has been flushed the HTTP status is already committed, so
 * a later `notFound()` can no longer set 404. At the root that turned every
 * unknown storefront into a soft 404 (200 with "not found" markup), which search
 * engines index as a real page. The dashboard has no `notFound()` path, so the
 * skeleton is free here.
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
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    </div>
  );
}
