"use client";

import Link from "next/link";
import type { StoreStatus } from "@dukkanify/core";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { AccountMenu } from "@/components/shell/AccountMenu";
import { useTranslation } from "@/components/i18n/LocaleProvider";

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
  user,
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
  /** Shown in the account menu, so signing out is possible from here too. */
  user?: { name: string; email?: string };
}) {
  const { t } = useTranslation();
  const live = status === "published";

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-pistachio/15 bg-oud px-3 text-sand sm:px-4">
      {/* A labelled control, not a lone arrow. The first version was an arrow
          and a 60%-opacity mono caption, and it was reported as "no back
          button" — which is the right verdict for something nobody can read.
          It is a bordered button now, at body size, with the destination
          named. The arrow is decoration on top of the word, never instead. */}
      <Link
        href="/dashboard"
        className="group flex shrink-0 items-center gap-2 rounded-md border border-pistachio/30 px-2.5 py-1.5 text-sm text-sand transition-colors hover:border-pistachio/60 hover:bg-sand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <span
          aria-hidden
          className="transition-transform group-hover:-translate-x-0.5 rtl:rotate-180"
        >
          ←
        </span>
        <span className="hidden sm:inline">{t("builder.backToDashboard")}</span>
      </Link>

      <span aria-hidden className="hidden h-5 w-px shrink-0 bg-pistachio/20 lg:block" />

      {/* Breadcrumb, so the merchant can see where they are rather than infer
          it. The store's own name, never a fixed one. */}
      <nav aria-label="Breadcrumb" className="hidden min-w-0 lg:block">
        <ol className="flex items-baseline gap-1.5 text-sm">
          <li className="shrink-0 text-sand/45">{t("nav.dashboard")}</li>
          <li aria-hidden className="text-sand/25 rtl:rotate-180">
            /
          </li>
          <li className="min-w-0">
            <span className="truncate font-display text-sand">
              {storeName ?? t("builder.untitled")}
            </span>
          </li>
          {storeName && (
            <>
              <li aria-hidden className="text-sand/25 rtl:rotate-180">
                /
              </li>
              <li className="shrink-0 text-sand/45">{t("builder.breadcrumbEditor")}</li>
            </>
          )}
        </ol>
      </nav>

      {/* Narrow screens get the name alone: a three-level breadcrumb in 375px
          is a scrollbar, not context. */}
      <div className="flex min-w-0 items-baseline gap-2 lg:hidden">
        <h1 className="truncate font-display text-sm text-sand">
          {storeName ?? t("builder.untitled")}
        </h1>
        {storeName && (
          <span
            className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] ${
              live ? "text-pistachio" : "text-sand/40"
            }`}
          >
            {live
              ? t("builder.statusLive")
              : saved
                ? t("builder.statusDraft")
                : t("builder.statusUnsaved")}
          </span>
        )}
      </div>

      <div className="ms-auto flex shrink-0 items-center gap-1.5">
        {/* Unsaved work is stated once, quietly, next to the button that
            resolves it — rather than as a banner competing with the preview. */}
        {dirty && saved && (
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-gold/80 sm:inline">
            {t("builder.unsavedChanges")}
          </span>
        )}

        {live && slug && (
          <Link
            href={`/store/${slug}`}
            target="_blank"
            className="hidden rounded px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-sand/60 underline-offset-4 transition-colors hover:text-sand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold md:inline"
          >
            {t("builder.viewLive")} ↗
          </Link>
        )}

        <div className="flex items-center rounded-md border border-pistachio/20">
          <IconButton label={t("builder.undo")} disabled={!canUndo} onClick={onUndo}>
            ↶
          </IconButton>
          <span aria-hidden className="h-5 w-px bg-pistachio/20" />
          <IconButton label={t("builder.redo")} disabled={!canRedo} onClick={onRedo}>
            ↷
          </IconButton>
        </div>

        <span aria-hidden className="mx-0.5 hidden h-5 w-px bg-pistachio/20 md:block" />
        <div className="hidden text-sand md:block">
          <LanguageSwitcher compact />
        </div>
        {/* The same component the shell uses. The builder keeps its own bar —
            a full-bleed editor needs save and publish in reach — but the
            account, brand and language pieces are shared, not re-implemented. */}
        {user && (
          <div className="hidden lg:block">
            <AccountMenu name={user.name} email={user.email} />
          </div>
        )}

        <Button
          onClick={onSave}
          disabled={busy}
          variant="success"
          size="sm"
          className="px-3"
        >
          {saved ? t("builder.save") : t("builder.saveStore")}
        </Button>

        {saved && (
          <Button
            onClick={onTogglePublished}
            disabled={busy}
            variant="outline"
            size="sm"
            className="hidden border-pistachio/25 bg-transparent px-3 text-sand hover:bg-sand/10 hover:text-sand sm:inline-flex"
          >
            {live ? t("builder.unpublish") : t("builder.publish")}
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
