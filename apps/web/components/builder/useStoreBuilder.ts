"use client";

import { useCallback, useEffect, useState } from "react";
import {
  currencyForLocale,
  type GenerationStage,
  type Locale,
  type StoreCategoryId,
  type StoreDefinition,
  type StoreStatus,
} from "@dukkanify/core";
import {
  ApiError,
  generateStoreStream,
  getStore,
  regenerateSection,
  saveStore,
  setStoreStatus,
  subscribeToStore,
  type SavedStore,
} from "@/lib/api";
import { revalidateStorefront } from "@/app/builder/actions";
import { toStoreDefinition } from "@/lib/mapStore";
import { useHistory } from "./useHistory";
import { resolvePage } from "./InlineEditor";

/** Identity of the persisted store, plus the two things the definition can't carry. */
interface PersistedStore {
  id: string;
  slug: string;
  status: StoreStatus;
  /**
   * The optimistic-concurrency token: echoed back on the next save so the API
   * can refuse a write that would overwrite another tab's edit.
   */
  updatedAt: string;
}

/**
 * Everything the builder does, minus how it looks.
 *
 * Split out from `BuilderClient` because the two concerns change for different
 * reasons and at different rates: the panel's layout is design work, while what
 * follows is a small state machine with real invariants — a definition in
 * memory, a token proving what the server last told us, section ids that go
 * stale on every save, and a dirty flag that gates AI rewriting. Those are
 * worth reading without three hundred lines of JSX in between.
 */
export function useStoreBuilder(storeId?: string) {
  /**
   * The market the merchant pinned, or "auto".
   *
   * "auto" is the default and sends no locale or currency at all, which lets
   * the model read the market out of the description — "for students in the
   * US" should not produce dirhams. Pinning is for the merchant who wants a
   * specific one regardless of what they wrote.
   *
   * Typed from the contract rather than the two values the toggle offers: a
   * store loaded from the API can carry any supported locale.
   */
  const [market, setMarket] = useState<Locale | "auto">("auto");
  const [progress, setProgress] = useState<GenerationStage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Bumped whenever a write appends a version, so history reloads. */
  const [savedAt, setSavedAt] = useState(0);
  /** Which page the preview is showing. Undefined means the home page. */
  const [pageSlug, setPageSlug] = useState<string | undefined>();
  const [saved, setSaved] = useState<PersistedStore | null>(null);
  /** Set when a save was refused as stale; cleared by either resolution. */
  const [conflict, setConflict] = useState<string | null>(null);
  /**
   * Persisted section ids, by page slug, in section order.
   *
   * Re-read on every load and save, because `save` replaces child rows
   * wholesale and mints new ids each time.
   */
  const [sectionIds, setSectionIds] = useState<Record<string, string[]>>({});
  /** True when the in-memory store has edits the server has not seen. */
  const [dirty, setDirty] = useState(false);
  /** Index of the section currently being rewritten by the AI. */
  const [rewriting, setRewriting] = useState<number | null>(null);
  /** Set when another client changed this store while it is open here. */
  const [changedElsewhere, setChangedElsewhere] = useState(false);

  // History powers live preview + undo/redo (bonus). Editing state updates the
  // preview instantly with no page refresh.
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
   * Record what the server now holds. Called from every path that receives a
   * fresh `SavedStore`, so identity, token and section ids never drift apart.
   */
  const adopt = useCallback((persisted: SavedStore) => {
    setSaved({
      id: persisted.id,
      slug: persisted.slug,
      status: persisted.status,
      updatedAt: persisted.updatedAt,
    });
    setSectionIds(
      Object.fromEntries(
        persisted.pages.map((page) => [page.slug, page.sections.map((s) => s.id)]),
      ),
    );
    setDirty(false);
    // This client is now level with the server, whoever last wrote.
    setChangedElsewhere(false);
  }, []);

  /** Any edit — typed, undone or redone — leaves the server behind. */
  const edit = useCallback(
    (next: StoreDefinition, coalesceKey?: string) => {
      setDirty(true);
      setStore(next, coalesceKey);
    },
    [setStore],
  );

  const undoEdit = useCallback(() => {
    setDirty(true);
    undo();
  }, [undo]);

  const redoEdit = useCallback(() => {
    setDirty(true);
    redo();
  }, [redo]);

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
        const persisted = await getStore(storeId);
        if (cancelled) return;
        reset(toStoreDefinition(persisted));
        adopt(persisted);
        // An existing store already has a market; keep generating into it.
        setMarket(persisted.locale);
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
  }, [storeId, reset, adopt]);

  /**
   * Follow another client's changes to this store.
   *
   * Deliberately does *not* pull the change in automatically: doing so would
   * throw away whatever is being typed here. It raises a flag, and the merchant
   * decides — the same choice the 409 conflict offers, only offered before the
   * work is done rather than after.
   *
   * A save from this tab produces an event too; `adopt` clears the flag, so the
   * banner does not appear in response to the user's own action.
   */
  useEffect(() => {
    if (!saved?.id) return;
    const ours = saved.updatedAt;
    return subscribeToStore(saved.id, (event) => {
      // The echo of this tab's own write quotes the version we already hold.
      if (event.updatedAt === ours) return;
      setChangedElsewhere(true);
    });
    // Re-subscribing on every `updatedAt` change is intentional: the closure has
    // to compare against the version this tab currently holds, not the one it
    // held when the store was first opened.
  }, [saved?.id, saved?.updatedAt]);

  const generate = useCallback(
    async (prompt: string, category?: StoreCategoryId) => {
      setBusy(true);
      setError(null);
      setProgress([]);
      try {
        // Omitted entirely rather than sent as a default: absent means "infer",
        // and a default indistinguishable from a choice is what used to price
        // every store in dirhams.
        const pin =
          market === "auto"
            ? {}
            : { locale: market, currency: currencyForLocale(market) };
        await generateStoreStream({ prompt, category, ...pin }, (e) => {
          setProgress((p) => [...p, e.stage]);
          if (e.stage === "generation_completed" && e.store) {
            reset(e.store);
            // A fresh store: show its home page, not the previous store's About.
            setPageSlug(undefined);
            // Generation does not persist, so nothing about it is saved — and a
            // new store must not reuse the previous one's section ids.
            setSaved(null);
            setSectionIds({});
            setDirty(true);
          }
          if (e.stage === "generation_failed") setError(e.error ?? "Generation failed");
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Generation failed");
      } finally {
        setBusy(false);
      }
    },
    [market, reset],
  );

  /**
   * Persist the current definition.
   *
   * `force` drops the `expectedUpdatedAt` precondition. It is only ever reached
   * from the conflict prompt — a save is conditional by default, so the merchant
   * is asked before another tab's work is discarded rather than after.
   */
  const persist = useCallback(
    async (force = false) => {
      if (!store) return;
      setBusy(true);
      setError(null);
      setConflict(null);
      try {
        const result = await saveStore({
          storeId: saved?.id,
          label: saved ? "Edited store" : "Initial generation",
          store,
          expectedUpdatedAt: force ? undefined : saved?.updatedAt,
        });
        adopt(result);
        setSavedAt((n) => n + 1);
        // Only a live store has a cached public page to invalidate.
        if (result.status === "published") await revalidateStorefront(result.slug);
      } catch (err) {
        // A conflict is not an error to report and move on from — it is a
        // question. Retrying the identical request would fail identically.
        if (err instanceof ApiError && err.isConflict) {
          setConflict(err.message);
        } else {
          setError(err instanceof Error ? err.message : "Save failed");
        }
      } finally {
        setBusy(false);
      }
    },
    [store, saved, adopt],
  );

  /** Discard local edits and reload whatever the other tab saved. */
  const reloadLatest = useCallback(async () => {
    if (!saved) return;
    setBusy(true);
    setConflict(null);
    setError(null);
    try {
      const latest = await getStore(saved.id);
      reset(toStoreDefinition(latest));
      adopt(latest);
      setSavedAt((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reload that store");
    } finally {
      setBusy(false);
    }
  }, [saved, reset, adopt]);

  /**
   * Ask the AI to rewrite one section of the *saved* store.
   *
   * Cheaper and far less destructive than a full regenerate: everything the
   * merchant edited elsewhere survives, and the result lands in version history
   * like any other change, so it is undoable.
   */
  const rewriteSection = useCallback(
    async (sectionIndex: number) => {
      if (!saved || !store) return;
      const page = resolvePage(store, pageSlug);
      const sectionId = page ? sectionIds[page.slug]?.[sectionIndex] : undefined;
      if (!sectionId) {
        setError("Save the store before rewriting this section.");
        return;
      }

      setRewriting(sectionIndex);
      setError(null);
      try {
        const result = await regenerateSection(saved.id, sectionId);
        // A new server-side version, so this starts a fresh editing timeline.
        reset(toStoreDefinition(result));
        adopt(result);
        setSavedAt((n) => n + 1);
        if (result.status === "published") await revalidateStorefront(result.slug);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not rewrite that section");
      } finally {
        setRewriting(null);
      }
    },
    [saved, store, pageSlug, sectionIds, reset, adopt],
  );

  const restored = useCallback(
    (persisted: SavedStore) => {
      reset(toStoreDefinition(persisted));
      // A restore mints a new version, so the token and the section ids moved.
      adopt(persisted);
      setSavedAt((n) => n + 1);
    },
    [reset, adopt],
  );

  /**
   * Publishing is a separate call from saving: taking a store live is a
   * decision, not a side effect of editing it.
   */
  const togglePublished = useCallback(async () => {
    if (!saved) return;
    const next: StoreStatus = saved.status === "published" ? "draft" : "published";
    setBusy(true);
    setError(null);
    try {
      const result = await setStoreStatus(saved.id, next);
      adopt(result);
      // Both directions: unpublishing must evict the cached page too, or a store
      // the merchant just took down keeps serving to anyone who asks for it.
      await revalidateStorefront(result.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setBusy(false);
    }
  }, [saved, adopt]);

  return {
    store,
    saved,
    market,
    setMarket,
    pageSlug,
    setPageSlug,
    progress,
    busy,
    error,
    conflict,
    changedElsewhere,
    dirty,
    savedAt,
    canUndo,
    canRedo,
    edit,
    undo: undoEdit,
    redo: redoEdit,
    generate,
    persist,
    reloadLatest,
    rewriteSection,
    restored,
    togglePublished,
    /** Why AI rewriting is unavailable, or undefined when it is available. */
    rewriteUnavailableReason: !saved
      ? "Save the store to rewrite a section with AI."
      : dirty
        ? "Save your changes first — rewriting works on the saved store."
        : undefined,
    rewriting,
  };
}
