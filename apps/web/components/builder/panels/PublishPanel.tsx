"use client";

import type { StoreStatus } from "@dukkanify/core";
import { Button } from "@/components/ui/button";

/**
 * Publish state and its one control.
 *
 * Separate from saving on purpose: taking a store live is a decision, not a
 * side effect of editing it, and the API enforces the same split.
 */
export function PublishPanel({
  status,
  slug,
  busy,
  onToggle,
}: {
  status: StoreStatus;
  slug: string;
  busy: boolean;
  onToggle: () => void;
}) {
  const live = status === "published";

  return (
    <div className="space-y-2 rounded-md border border-sand/15 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-sand/60">Status</span>
        <span className={live ? "text-emerald-300" : "text-sand/70"}>{status}</span>
      </div>
      <Button
        onClick={onToggle}
        disabled={busy}
        variant={live ? "outline" : "gold"}
        className={
          live
            ? "w-full border-sand/20 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
            : "w-full"
        }
      >
        {live ? "Unpublish" : "Publish store"}
      </Button>
      {live && (
        <a
          href={`/store/${slug}`}
          target="_blank"
          rel="noreferrer"
          className="block text-center text-xs text-gold underline"
        >
          View live storefront →
        </a>
      )}
    </div>
  );
}
