"use client";

import { useState } from "react";
import {
  LANGUAGES,
  languageOf,
  type Language,
  type StoreDefinition,
} from "@dukkanify/core";
import { useTranslation } from "@/components/i18n/LocaleProvider";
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
  const { t } = useTranslation();
  // Which language the text fields edit. Defaults to the store's own, because
  // that is the copy the merchant just generated and is looking at; the toggle
  // is how the other half is reached. It is editor state, not store state — a
  // store has both languages regardless of which one is on screen.
  const [language, setLanguage] = useState<Language>(languageOf(store.locale));

  return (
    <div className="space-y-3">
      {/* Above the fields rather than inside a group: it changes what every
          field below it means, so it cannot sit in one of them. */}
      <div
        className="flex items-center gap-2 rounded-md bg-ink/40 p-3"
        role="radiogroup"
        aria-label={t("builder.storeLanguage")}
      >
        <span className="text-xs uppercase tracking-widest text-pistachio/80">
          {t("builder.storeLanguage")}
        </span>
        <div className="ms-auto flex gap-1">
          {LANGUAGES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={language === option}
              onClick={() => setLanguage(option)}
              className={`rounded px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                language === option
                  ? "bg-pistachio/20 font-medium text-sand"
                  : "text-sand/60 hover:bg-sand/10 hover:text-sand"
              }`}
            >
              {/* A language names itself; "Arabic" in English helps only the
                  people who do not need this control. */}
              {option === "ar" ? "العربية" : "English"}
            </button>
          ))}
        </div>
      </div>

      <StoreFields store={store} onChange={onChange} language={language} />
      <ThemeFields store={store} onChange={onChange} />
      {page && (
        <PageFields
          store={store}
          page={page}
          onChange={onChange}
          regeneration={regeneration}
          language={language}
        />
      )}
      <ProductFields store={store} onChange={onChange} language={language} />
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
