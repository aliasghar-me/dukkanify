"use client";

import type { StoreDefinition } from "@dukkanify/core";
import { StoreFields } from "./editor/StoreFields";
import { ThemeFields } from "./editor/ThemeFields";
import { PageFields, type SectionRegeneration } from "./editor/PageFields";
import { ProductFields } from "./editor/ProductFields";

/**
 * The inline editor.
 *
 * Every control produces a NEW StoreDefinition and hands it to `onChange`, which
 * updates the live preview immediately and records one undo step. Because the
 * store is plain validated data, editing is an immutable update — no DOM
 * surgery, no AI round-trip, and undo/redo comes for free.
 *
 * This file is composition only. Each group of fields lives in `editor/`,
 * mirroring the shape of the contract: store, theme, page (whose sections are
 * driven by the discriminated union) and products. A section type added to
 * SectionSchema and not handled in `SectionFields` is a compile error, so the
 * editor cannot silently fall behind the schema.
 */
export function InlineEditor({
  store,
  onChange,
  pageSlug,
  regeneration,
}: {
  store: StoreDefinition;
  /**
   * `coalesceKey` identifies the field being edited, so a run of keystrokes in
   * one input collapses into a single undo step. See useHistory.
   */
  onChange: (next: StoreDefinition, coalesceKey?: string) => void;
  /** Which page's sections to edit. Defaults to the home page. */
  pageSlug?: string;
  /** AI rewriting of one section, when the store is in a state that allows it. */
  regeneration?: SectionRegeneration;
}) {
  const page = resolvePage(store, pageSlug);

  return (
    <div className="space-y-3">
      <StoreFields store={store} onChange={onChange} />
      <ThemeFields store={store} onChange={onChange} />
      {page && (
        <PageFields
          store={store}
          page={page}
          onChange={onChange}
          regeneration={regeneration}
        />
      )}
      <ProductFields store={store} onChange={onChange} />
    </div>
  );
}

/**
 * Which page the editor and the preview are both looking at.
 *
 * Exported because the builder needs the identical answer to map a section
 * *index* back to its persisted id — two different answers would rewrite the
 * wrong section.
 */
export function resolvePage(store: StoreDefinition, pageSlug?: string) {
  const home = store.pages.find((p) => p.type === "home") ?? store.pages[0];
  return pageSlug ? (store.pages.find((p) => p.slug === pageSlug) ?? home) : home;
}
