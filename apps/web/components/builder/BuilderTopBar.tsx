"use client";

import Link from "next/link";
import type { StoreStatus } from "@dukkanify/core";
import { Button } from "@/components/ui/button";

/**
 * The builder's one persistent surface.
 *
 * Everything here was previously at the bottom of a four-hundred-pixel scroll
 * in the left panel — undo, redo, save, publish — which put the most-used
 * controls furthest from the hand, and there was no way back to the dashboard
 * at all. Lifecycle actions are not editing tools; they belong to the document,
 * so they sit above it and never move.
 *
 * Deliberately not a card: it is the edge of the application, so it is a
 * hairline and a tone change rather than a floating panel.
 */
export function BuilderTopBar({
  storeName,
  status,
  slug,
  dirty,
  busy,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  onTogglePublished,
  saved,
}: {
  storeName?: string;
  status?: StoreStatus;
  slug?: string;
  dirty: boolean;
  busy: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onTogglePublished: () => void;
  /** Whether the store exists on the server yet. */
  saved: boolean;
}) {
  const live = status === "published";

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-pistachio/15 bg-oud px-3 text-sand sm:px-4">
      <Link
        href="/dashboard"
        className="group flex shrink-0 items-center gap-1.5 rounded px-1.5 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-sand/60 transition-colors hover:text-sand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <span aria-hidden className="transition-transform group-hover:-translate-x-0.5">
          ←
        </span>
        <span className="hidden sm:inline">Dashboard</span>
      </Link>

      <span aria-hidden className="h-5 w-px shrink-0 bg-pistachio/20" />

      {/* The store's identity, not the app's. Once something is being built,
          its name is the most useful thing to have on screen. */}
      <div className="flex min-w-0 items-baseline gap-2">
        <h1 className="truncate font-display text-sm text-sand sm:text-base">
          {storeName ?? "Dukkanify Builder"}
        </h1>
        {storeName && (
          <span
            className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] ${
              live ? "text-pistachio" : "text-sand/40"
            }`}
          >
            {live ? "Live" : saved ? "Draft" : "Unsaved"}
          </span>
        )}
      </div>

      <div className="ms-auto flex shrink-0 items-center gap-1.5">
        {/* Unsaved work is stated once, quietly, next to the button that
            resolves it — rather than as a banner competing with the preview. */}
        {dirty && saved && (
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-gold/80 sm:inline">
            Unsaved changes
          </span>
        )}

        {live && slug && (
          <Link
            href={`/store/${slug}`}
            target="_blank"
            className="hidden rounded px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-sand/60 underline-offset-4 transition-colors hover:text-sand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold md:inline"
          >
            View live ↗
          </Link>
        )}

        <div className="flex items-center rounded-md border border-pistachio/20">
          <IconButton label="Undo" disabled={!canUndo} onClick={onUndo}>
            ↶
          </IconButton>
          <span aria-hidden className="h-5 w-px bg-pistachio/20" />
          <IconButton label="Redo" disabled={!canRedo} onClick={onRedo}>
            ↷
          </IconButton>
        </div>

        <Button
          onClick={onSave}
          disabled={busy}
          variant="success"
          size="sm"
          className="px-3"
        >
          {saved ? "Save" : "Save store"}
        </Button>

        {saved && (
          <Button
            onClick={onTogglePublished}
            disabled={busy}
            variant="outline"
            size="sm"
            className="hidden border-pistachio/25 bg-transparent px-3 text-sand hover:bg-sand/10 hover:text-sand sm:inline-flex"
          >
            {live ? "Unpublish" : "Publish"}
          </Button>
        )}
      </div>
    </header>
  );
}

/**
 * Undo and redo as a joined pair.
 *
 * Two glyphs sharing one border reads as a single control with two directions,
 * which is what it is — and it costs a fraction of the width two labelled
 * buttons took at the bottom of the panel.
 */
function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="px-2.5 py-1.5 text-base leading-none text-sand/70 transition-colors hover:bg-sand/10 hover:text-sand disabled:cursor-not-allowed disabled:text-sand/20 disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      {children}
    </button>
  );
}
