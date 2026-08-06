"use client";

import { useState, useCallback } from "react";
import type { StoreDefinition, GenerationStage } from "@dukkanify/core";
import { generateStoreStream, saveStore } from "@/lib/api";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { useHistory } from "./useHistory";
import { InlineEditor } from "./InlineEditor";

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

export function BuilderClient() {
  const [prompt, setPrompt] = useState(EXAMPLE);
  const [locale, setLocale] = useState<"en-AE" | "ar-AE">("en-AE");
  const [progress, setProgress] = useState<GenerationStage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | undefined>();

  // History powers live preview + undo/redo (bonus). Editing setState updates
  // the preview instantly with no page refresh.
  const { state: store, set: setStore, undo, redo, canUndo, canRedo, reset } =
    useHistory<StoreDefinition | null>(null);

  const generate = useCallback(async () => {
    setBusy(true);
    setError(null);
    setProgress([]);
    try {
      await generateStoreStream({ prompt, locale, currency: "AED" }, (e) => {
        setProgress((p) => [...p, e.stage]);
        if (e.stage === "generation_completed" && e.store) reset(e.store);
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
    try {
      const result = (await saveStore({
        storeId: savedId,
        label: savedId ? "Edited store" : "Initial generation",
        store,
      })) as { id: string };
      setSavedId(result.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }, [store, savedId]);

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
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={5}
            className="w-full rounded-md bg-sand/10 p-3 text-sm text-sand outline-none ring-gold/50 focus:ring-2"
          />
          <div className="flex gap-2 text-sm">
            {(["en-AE", "ar-AE"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLocale(l)}
                className={`rounded px-3 py-1 ${
                  locale === l ? "bg-gold text-oud" : "bg-sand/10 text-sand/70"
                }`}
              >
                {l === "en-AE" ? "English" : "العربية"}
              </button>
            ))}
          </div>
          <button
            onClick={generate}
            disabled={busy || prompt.trim().length < 8}
            className="w-full rounded-md bg-gold py-2.5 font-medium text-oud disabled:opacity-50"
          >
            {busy ? "Generating…" : "Generate store"}
          </button>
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

        {error && <p className="rounded bg-red-500/20 p-2 text-sm text-red-200">{error}</p>}

        {store && (
          <>
            <InlineEditor store={store} onChange={setStore} />
            <div className="flex gap-2">
              <button onClick={undo} disabled={!canUndo} className="flex-1 rounded bg-sand/10 py-2 text-sm disabled:opacity-40">
                Undo
              </button>
              <button onClick={redo} disabled={!canRedo} className="flex-1 rounded bg-sand/10 py-2 text-sm disabled:opacity-40">
                Redo
              </button>
            </div>
            <button onClick={persist} disabled={busy} className="w-full rounded-md bg-emerald-500 py-2.5 font-medium text-white disabled:opacity-50">
              {savedId ? "Save changes" : "Save store"}
            </button>
            {savedId && <p className="text-xs text-sand/60">Saved. Store id: {savedId}</p>}
          </>
        )}
      </aside>

      {/* ── Live preview ──────────────────────────────────────────── */}
      <main className="overflow-auto bg-neutral-100">
        {store ? (
          <StoreRenderer store={store} />
        ) : (
          <div className="flex h-full items-center justify-center text-neutral-400">
            Your generated storefront will appear here.
          </div>
        )}
      </main>
    </div>
  );
}
