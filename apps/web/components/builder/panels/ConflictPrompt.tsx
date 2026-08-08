"use client";

import { Button } from "@/components/ui/button";

/**
 * Shown when a save was refused because the store moved on in another tab.
 *
 * It offers a choice rather than a retry, because retrying the identical
 * request would fail identically. Both outcomes are recoverable: whichever
 * version loses is still in version history, which is what makes "Overwrite"
 * safe enough to offer at all.
 */
export function ConflictPrompt({
  message,
  busy,
  onReload,
  onOverwrite,
}: {
  message: string;
  busy: boolean;
  onReload: () => void;
  onOverwrite: () => void;
}) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-md border border-amber-400/40 bg-amber-400/10 p-3"
    >
      <p className="text-sm text-amber-100">{message}</p>
      <p className="text-xs text-amber-100/70">
        Reload to take the other version and lose your unsaved edits, or overwrite to keep
        yours. The version you replace stays in history either way.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={onReload}
          disabled={busy}
          size="sm"
          variant="outline"
          className="flex-1 border-sand/20 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
        >
          Reload theirs
        </Button>
        <Button
          onClick={onOverwrite}
          disabled={busy}
          size="sm"
          variant="gold"
          className="flex-1"
        >
          Overwrite
        </Button>
      </div>
    </div>
  );
}
