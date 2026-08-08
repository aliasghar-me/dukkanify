"use client";

import { useState, useCallback, useEffect } from "react";
import type { StoreDefinition, GenerationStage, StoreStatus } from "@dukkanify/core";
import { generateStoreStream, getStore, saveStore, setStoreStatus } from "@/lib/api";
import { revalidateStorefront } from "@/app/builder/actions";
import { toStoreDefinition } from "@/lib/mapStore";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { useHistory } from "./useHistory";
import { InlineEditor } from "./InlineEditor";
import { VersionHistory } from "./VersionHistory";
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

export function BuilderClient({ storeId }: { storeId?: string }) {
  const [prompt, setPrompt] = useState(EXAMPLE);
  const [locale, setLocale] = useState<"en-AE" | "ar-AE">("en-AE");
  const [progress, setProgress] = useState<GenerationStage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Bumped whenever a save writes a new version, so history reloads. */
  const [savedAt, setSavedAt] = useState(0);
  /** Which page the preview is showing. Undefined means the home page. */
  const [pageSlug, setPageSlug] = useState<string | undefined>();
  /** Identity of the persisted store, once saved. `null` while unsaved. */
  const [saved, setSaved] = useState<{
    id: string;
    slug: string;
    status: StoreStatus;
  } | null>(null);

  // History powers live preview + undo/redo (bonus). Editing setState updates
  // the preview instantly with no page refresh.
  const {
    state: store,
    set: setStore,
    undo,
    redo,
    canUndo,
    canRedo,
    reset,
  } = useHistory<StoreDefinition | null>(null);

  /**
   * Reopen an existing store for editing. The API returns relational rows, so
   * they are mapped back through the same `toStoreDefinition` the public
   * storefront uses — the builder and the storefront never diverge on how a
   * persisted store becomes a StoreDefinition.
   *
   * `reset` rather than `set`: this is the start of a new editing timeline, so
   * undo must not walk back into the previous store's history.
   */
  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;

    (async () => {
      setBusy(true);
      setError(null);
      try {
        const store = await getStore(storeId);
        if (cancelled) return;
        reset(toStoreDefinition(store));
        setSaved({ id: store.id, slug: store.slug, status: store.status });
        setLocale(store.locale);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load that store");
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [storeId, reset]);

  const generate = useCallback(async () => {
    setBusy(true);
    setError(null);
    setProgress([]);
    try {
      await generateStoreStream({ prompt, locale, currency: "AED" }, (e) => {
        setProgress((p) => [...p, e.stage]);
        if (e.stage === "generation_completed" && e.store) {
          reset(e.store);
          // A fresh store: show its home page, not the previous store's About.
          setPageSlug(undefined);
        }
        if (e.stage === "generation_failed") setError(e.error ?? "Generation failed");
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  }, [prompt, locale, reset]);

  const persist = useCallback(async () => {
    if (!store) return;
    setBusy(true);
    setError(null);
    try {
      const result = await saveStore({
        storeId: saved?.id,
        label: saved ? "Edited store" : "Initial generation",
        store,
      });
      setSaved({ id: result.id, slug: result.slug, status: result.status });
      setSavedAt((n) => n + 1);
      // Only a live store has a cached public page to invalidate.
      if (result.status === "published") await revalidateStorefront(result.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }, [store, saved]);

  /**
   * Publishing is a separate call from saving: taking a store live is a decision,
   * not a side effect of editing it.
   */
  const togglePublished = useCallback(async () => {
    if (!saved) return;
    const next: StoreStatus = saved.status === "published" ? "draft" : "published";
    setBusy(true);
    setError(null);
    try {
      const result = await setStoreStatus(saved.id, next);
      setSaved({ id: result.id, slug: result.slug, status: result.status });
      // Both directions: unpublishing must evict the cached page too, or a store
      // the merchant just took down keeps serving to anyone who asks for it.
      await revalidateStorefront(result.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setBusy(false);
    }
  }, [saved]);

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[380px_1fr]">
      {/* ── Control panel ─────────────────────────────────────────── */}
      <aside className="space-y-6 border-r bg-oud p-6 text-sand">
        <div>
          <h1 className="text-xl font-bold text-gold">Dukkanify Builder</h1>
          <p className="mt-1 text-sm text-sand/70">
            Describe your shop. The AI produces a validated store; you edit it live.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-xs uppercase tracking-widest text-sand/60">Prompt</label>
          <Textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={5}
            className="border-sand/20 bg-sand/10 text-sand placeholder:text-sand/40"
          />
          <div className="flex gap-2 text-sm">
            {(["en-AE", "ar-AE"] as const).map((l) => (
              <Button
                key={l}
                size="sm"
                variant={locale === l ? "gold" : "outline"}
                onClick={() => setLocale(l)}
                className={
                  locale === l
                    ? ""
                    : "border-sand/20 bg-transparent text-sand/70 hover:bg-sand/10 hover:text-sand"
                }
              >
                {l === "en-AE" ? "English" : "العربية"}
              </Button>
            ))}
          </div>
          <Button
            onClick={generate}
            disabled={busy || prompt.trim().length < 8}
            variant="gold"
            className="w-full"
          >
            {busy ? "Generating…" : "Generate store"}
          </Button>
        </div>

        {progress.length > 0 && (
          <ul className="space-y-1 text-sm">
            {progress.map((s, i) => (
              <li key={i} className="text-sand/80">
                {STAGE_LABELS[s] ? `✓ ${STAGE_LABELS[s]}` : s}
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p className="rounded bg-red-500/20 p-2 text-sm text-red-200">{error}</p>
        )}

        {store && (
          <>
            <InlineEditor store={store} onChange={setStore} pageSlug={pageSlug} />
            <div className="flex gap-2">
              <Button
                onClick={undo}
                disabled={!canUndo}
                variant="outline"
                className="flex-1 border-sand/20 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
              >
                Undo
              </Button>
              <Button
                onClick={redo}
                disabled={!canRedo}
                variant="outline"
                className="flex-1 border-sand/20 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
              >
                Redo
              </Button>
            </div>
            <Button
              onClick={persist}
              disabled={busy}
              variant="success"
              className="w-full"
            >
              {saved ? "Save changes" : "Save store"}
            </Button>

            {saved && (
              <div className="space-y-2 rounded-md border border-sand/15 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-sand/60">Status</span>
                  <span
                    className={
                      saved.status === "published" ? "text-emerald-300" : "text-sand/70"
                    }
                  >
                    {saved.status}
                  </span>
                </div>
                <Button
                  onClick={togglePublished}
                  disabled={busy}
                  variant={saved.status === "published" ? "outline" : "gold"}
                  className={
                    saved.status === "published"
                      ? "w-full border-sand/20 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
                      : "w-full"
                  }
                >
                  {saved.status === "published" ? "Unpublish" : "Publish store"}
                </Button>
                {saved.status === "published" && (
                  <a
                    href={`/store/${saved.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-center text-xs text-gold underline"
                  >
                    View live storefront →
                  </a>
                )}
              </div>
            )}

            {saved && (
              <VersionHistory
                storeId={saved.id}
                refreshKey={savedAt}
                // A restore appends a new version, so it starts a fresh editing
                // timeline — `reset`, not `set`.
                onRestored={(restored) => {
                  reset(restored);
                  setSavedAt((n) => n + 1);
                }}
              />
            )}
          </>
        )}
      </aside>

      {/* ── Live preview ──────────────────────────────────────────── */}
      <main className="overflow-auto bg-neutral-100">
        {store ? (
          <StoreRenderer
            store={store}
            pageSlug={pageSlug}
            // No linkBase: an unsaved store has no public URL, so the nav
            // switches pages in memory instead of navigating away and losing
            // unsaved edits.
            onNavigate={setPageSlug}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-neutral-400">
            Your generated storefront will appear here.
          </div>
        )}
      </main>
    </div>
  );
}
