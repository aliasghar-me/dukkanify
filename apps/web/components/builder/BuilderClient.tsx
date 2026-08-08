"use client";

import { useState } from "react";
import type { GenerationStage } from "@dukkanify/core";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { useStoreBuilder } from "./useStoreBuilder";
import { InlineEditor } from "./InlineEditor";
import { VersionHistory } from "./VersionHistory";
import { ConflictPrompt } from "./panels/ConflictPrompt";
import { LiveChangeNotice } from "./panels/LiveChangeNotice";
import { PublishPanel } from "./panels/PublishPanel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const STAGE_LABELS: Partial<Record<GenerationStage, string>> = {
  generation_started: "Understanding your request",
  theme_generated: "Creating visual identity",
  categories_generated: "Curating categories",
  products_generated: "Generating products",
  pages_generated: "Building pages",
  validating: "Validating the store",
  generation_completed: "Store ready",
};

const EXAMPLE =
  "Create a luxury perfume store for UAE customers. Use an Emirati-inspired premium aesthetic. Include Oud, Perfume, Bukhoor and Gifts. Use AED pricing.";

/**
 * Starting points, in the merchant's own vocabulary.
 *
 * A bare textarea asks someone to invent the shape of a good prompt before they
 * have seen one work. These are the categories this market actually sells, and
 * pressing one fills the box so the next click is Generate.
 */
const SUGGESTIONS = [
  [
    "Abaya atelier",
    "A modern abaya house in Abu Dhabi with a refined, minimal identity.",
  ],
  [
    "Specialty coffee",
    "A specialty coffee roaster in Dubai with a warm, crafted identity.",
  ],
  [
    "Premium dates",
    "A premium Emirati dates and gifting brand with an elegant identity.",
  ],
  [
    "Arabic skincare",
    "An Arabic botanical skincare brand with a calm, natural identity.",
  ],
] as const;

/**
 * The builder screen: prompt, editor and live preview.
 *
 * Presentation only — every piece of behaviour lives in `useStoreBuilder`, so
 * what remains here reads as the layout it is. The preview and the public
 * storefront share one `StoreRenderer`, which is why "live" needs no special
 * machinery: an edit produces a new definition and the same renderer draws it.
 */
export function BuilderClient({ storeId }: { storeId?: string }) {
  const [prompt, setPrompt] = useState(EXAMPLE);
  const builder = useStoreBuilder(storeId);
  const { store, saved, busy } = builder;

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[minmax(0,380px)_1fr]">
      {/* ── Control panel ─────────────────────────────────────────── */}
      <aside className="space-y-6 border-b bg-oud p-4 text-sand sm:p-6 lg:border-b-0 lg:border-r">
        <div>
          {/* Saffron is the action colour and is spent on buttons, so the
              heading is set in plaster and carries its weight typographically. */}
          <h1 className="font-display text-xl font-semibold text-sand">
            Dukkanify Builder
          </h1>
          <p className="mt-1 text-sm text-sand/65">
            Describe your shop. The AI produces a validated store; you edit it live.
          </p>
        </div>

        <div className="space-y-2">
          <label className="font-mono text-xs uppercase tracking-[0.2em] text-pistachio">
            Prompt
          </label>
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={5}
            className="border-pistachio/25 bg-sand/10 text-sand placeholder:text-sand/40"
          />
          {/* Saffron belongs to Generate alone. A selected toggle painted the
              same colour makes two things compete to be the thing you press. */}
          <div className="flex gap-2 text-sm" role="group" aria-label="Store language">
            {(["en-AE", "ar-AE"] as const).map((l) => (
              <Button
                key={l}
                size="sm"
                variant="outline"
                aria-pressed={builder.locale === l}
                onClick={() => builder.setLocale(l)}
                className={
                  builder.locale === l
                    ? "border-pistachio bg-pistachio/15 text-sand"
                    : "border-pistachio/25 bg-transparent text-sand/60 hover:bg-sand/10 hover:text-sand"
                }
              >
                {l === "en-AE" ? "English" : "العربية"}
              </Button>
            ))}
          </div>
          <Button
            onClick={() => void builder.generate(prompt)}
            disabled={busy || prompt.trim().length < 8}
            variant="gold"
            className="w-full"
          >
            {busy ? "Generating…" : "Generate store"}
          </Button>

          {!store && (
            <div className="pt-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-pistachio/70">
                Or start from
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SUGGESTIONS.map(([label, text]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setPrompt(text)}
                    className="rounded border border-pistachio/25 px-2.5 py-1 text-xs text-sand/75 transition-colors hover:border-pistachio/50 hover:bg-sand/10 hover:text-sand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {builder.progress.length > 0 && (
          <ul className="space-y-1 text-sm" aria-live="polite">
            {builder.progress.map((s, i) => (
              <li key={i} className="text-sand/80">
                {STAGE_LABELS[s] ? `✓ ${STAGE_LABELS[s]}` : s}
              </li>
            ))}
          </ul>
        )}

        {builder.error && (
          <p
            role="alert"
            className="rounded border border-rose-300/40 bg-rose-400/10 p-2 text-sm text-rose-100"
          >
            {builder.error}
          </p>
        )}

        {store && (
          <>
            <InlineEditor
              store={store}
              onChange={builder.edit}
              pageSlug={builder.pageSlug}
              regeneration={{
                busyIndex: builder.rewriting,
                unavailableReason: builder.rewriteUnavailableReason,
                onRegenerate: (index) => void builder.rewriteSection(index),
              }}
            />

            <div className="flex gap-2">
              <Button
                onClick={builder.undo}
                disabled={!builder.canUndo}
                variant="outline"
                className="flex-1 border-pistachio/25 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
              >
                Undo
              </Button>
              <Button
                onClick={builder.redo}
                disabled={!builder.canRedo}
                variant="outline"
                className="flex-1 border-pistachio/25 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
              >
                Redo
              </Button>
            </div>

            <Button
              onClick={() => void builder.persist()}
              disabled={busy}
              variant="success"
              className="w-full"
            >
              {saved ? "Save changes" : "Save store"}
            </Button>

            {builder.changedElsewhere && !builder.conflict && (
              <LiveChangeNotice
                busy={busy}
                hasLocalEdits={builder.dirty}
                onReload={() => void builder.reloadLatest()}
              />
            )}

            {builder.conflict && (
              <ConflictPrompt
                message={builder.conflict}
                busy={busy}
                onReload={() => void builder.reloadLatest()}
                onOverwrite={() => void builder.persist(true)}
              />
            )}

            {saved && (
              <PublishPanel
                status={saved.status}
                slug={saved.slug}
                busy={busy}
                onToggle={() => void builder.togglePublished()}
              />
            )}

            {saved && (
              <VersionHistory
                storeId={saved.id}
                refreshKey={builder.savedAt}
                onRestored={builder.restored}
              />
            )}
          </>
        )}
      </aside>

      {/* ── Live preview ──────────────────────────────────────────── */}
      {/* A dark stage rather than a light one: the preview is a storefront with
          its own background, and setting it against the deepest tone in the
          palette makes it read as a screen the merchant is looking at. */}
      <main className="overflow-auto bg-ink">
        {store ? (
          <StoreRenderer
            store={store}
            pageSlug={builder.pageSlug}
            // No linkBase: an unsaved store has no public URL, so the nav
            // switches pages in memory instead of navigating away and losing
            // unsaved edits.
            onNavigate={builder.setPageSlug}
          />
        ) : (
          /* The empty state names what is about to arrive, so the pane reads as
             a stage waiting for a store rather than a region that failed to
             load. */
          <div className="flex h-full min-h-[60vh] flex-col items-center justify-center gap-6 p-8 text-center">
            <p className="max-w-sm font-display text-xl text-sand/80">
              Your storefront appears here, the moment it is generated.
            </p>
            <ul className="flex flex-wrap justify-center gap-x-3 gap-y-2 font-mono text-[11px] uppercase tracking-[0.18em] text-pistachio/70">
              {["Theme", "Hero", "Categories", "8 products", "About", "Contact"].map(
                (part) => (
                  <li key={part} className="rounded border border-pistachio/20 px-2 py-1">
                    {part}
                  </li>
                ),
              )}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
