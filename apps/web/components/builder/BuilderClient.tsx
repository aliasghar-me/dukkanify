"use client";

import { useEffect, useState } from "react";
import {
  PROMPT_MAX_LENGTH,
  t as resolveText,
  storeCategoryById,
  type GenerationStage,
  type Locale,
  type StoreCategoryId,
} from "@dukkanify/core";
import { useStoreBuilder } from "./useStoreBuilder";
import { promptState } from "./promptLimits";
import { CategoryChooser } from "./CategoryChooser";
import { BuilderTopBar } from "./BuilderTopBar";
import { PreviewFrame } from "./PreviewFrame";
import { InlineEditor } from "./InlineEditor";
import { VersionHistory } from "./VersionHistory";
import { ConflictPrompt } from "./panels/ConflictPrompt";
import { LiveChangeNotice } from "./panels/LiveChangeNotice";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { getMe, type AuthUser } from "@/lib/api";
import type { TranslationKey } from "@/lib/i18n/dictionaries";

/** Milestone → dictionary key. The stage itself is a contract value, not copy. */
const STAGE_KEYS: Partial<Record<GenerationStage, TranslationKey>> = {
  generation_started: "stage.started",
  theme_generated: "stage.theme",
  categories_generated: "stage.categories",
  products_generated: "stage.products",
  pages_generated: "stage.pages",
  validating: "stage.validating",
  generation_completed: "stage.completed",
};

/**
 * Language choices offered in the panel.
 *
 * "Auto" sends no market at all, so the model reads one out of the description
 * — "for students in the US" should produce dollars. The other two are pins for
 * a merchant who wants a specific market whatever they wrote, and they are the
 * two this product is positioned around.
 */
const MARKET_PINS: ReadonlyArray<{
  id: Locale | "auto";
  key: TranslationKey;
  flag: string;
}> = [
  // The flag is a hint, not the label: a flag alone names a country rather
  // than a language, and it is unreadable to a screen reader. "Auto" is
  // translated; the two language names are not — a language names itself.
  { id: "auto", key: "builder.marketAuto", flag: "\u2726" },
  { id: "en-AE", key: "nav.languageEnglish", flag: "\uD83C\uDDEC\uD83C\uDDE7" },
  { id: "ar-AE", key: "nav.languageArabic", flag: "\uD83C\uDDE6\uD83C\uDDEA" },
];

/**
 * The builder screen.
 *
 * Three states, in the order a merchant meets them: choose a trade, describe
 * the shop, then edit what came back beside a live preview. The first gets the
 * whole canvas because it is the first thing anyone sees here; the other two
 * share the panel-and-preview split.
 *
 * Presentation only — behaviour lives in `useStoreBuilder`. The preview and the
 * public storefront share one `StoreRenderer`, which is why "live" needs no
 * special machinery: an edit produces a new definition and the same renderer
 * draws it.
 */
export function BuilderClient({ storeId }: { storeId?: string }) {
  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState<StoreCategoryId | null>(null);
  const { t, locale } = useTranslation();
  const builder = useStoreBuilder(storeId);
  /**
   * Only for the account menu, so signing out is possible without going back
   * to the dashboard first. Deliberately swallowed on failure: no account menu
   * is a small loss, a builder that refuses to load over it is not.
   */
  const [user, setUser] = useState<AuthUser | null>(null);
  useEffect(() => {
    void getMe()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);
  const { store, saved, busy } = builder;

  // Opening an existing store goes straight to editing: it already has a trade,
  // and `store` is briefly null while it loads, which would otherwise flash the
  // chooser over a store the merchant already made.
  if (!store && !storeId && !category) {
    return (
      <div className="min-h-screen bg-oud">
        <CategoryChooser onSelect={setCategory} />
      </div>
    );
  }

  const chosen = category ? storeCategoryById(category) : undefined;

  // Bounds live in `promptLimits`, which the suite can reach — a DOM-free test
  // environment cannot click this button, so the rule it enforces has to be
  // testable somewhere that is not this component.
  const {
    length: promptLength,
    tooLong: promptTooLong,
    overBy: promptOverBy,
    canGenerate,
  } = promptState(prompt, busy);

  return (
    <div className="flex h-screen flex-col bg-oud">
      <BuilderTopBar
        // Builder chrome, so it follows the interface language like the
        // dashboard list does — not the store's own. The preview beneath it
        // still renders the storefront in the store's language.
        storeName={store ? resolveText(store.name, locale) : undefined}
        status={saved?.status}
        slug={saved?.slug}
        dirty={builder.dirty}
        busy={busy}
        canUndo={builder.canUndo}
        canRedo={builder.canRedo}
        onUndo={builder.undo}
        onRedo={builder.redo}
        onSave={() => void builder.persist()}
        onTogglePublished={() => void builder.togglePublished()}
        saved={Boolean(saved)}
        user={user ? { name: user.name, email: user.email } : undefined}
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-auto lg:grid-cols-[minmax(0,380px)_1fr] lg:overflow-hidden">
        {/* ── Control panel ─────────────────────────────────────────── */}
        <aside className="space-y-6 border-b border-pistachio/15 p-4 text-sand sm:p-6 lg:overflow-y-auto lg:border-b-0 lg:border-r">
          {/* Only while there is nothing to edit. Once a store exists the top
              bar names it, and repeating the product's name and tagline here
              spends the top of the panel on something already read — which is
              what pushed the editing tools below the fold. */}
          {!store && (
            <div>
              {chosen ? (
                <>
                  <button
                    type="button"
                    onClick={() => setCategory(null)}
                    className="font-mono text-[11px] uppercase tracking-[0.2em] text-pistachio/70 transition-colors hover:text-pistachio focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  >
                    ← {t("builder.allCategories")}
                  </button>
                  <h1 className="mt-2 font-display text-xl font-semibold text-sand">
                    {locale === "ar" ? chosen.nameAr : chosen.name}
                  </h1>
                  <p className="mt-1 text-sm text-sand/65">
                    {t("builder.describeStore")}
                  </p>
                </>
              ) : (
                <>
                  {/* Saffron is the action colour and is spent on buttons, so the
                    heading is set in plaster and carries its weight
                    typographically. */}
                  <h1 className="font-display text-xl font-semibold text-sand">
                    {t("builder.untitled")}
                  </h1>
                  <p className="mt-1 text-sm text-sand/65">{t("builder.tagline")}</p>
                </>
              )}
            </div>
          )}

          <PromptPanel open={!store}>
            <label
              htmlFor="store-prompt"
              className="font-mono text-xs uppercase tracking-[0.2em] text-pistachio"
            >
              {t("builder.prompt")}
            </label>
            <Textarea
              id="store-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={5}
              placeholder={
                (locale === "ar" ? chosen?.examplesAr[0] : chosen?.examples[0]) ??
                t("builder.describeStore")
              }
              aria-invalid={promptTooLong}
              aria-describedby="store-prompt-count"
              className="border-pistachio/25 bg-sand/10 text-sand placeholder:text-sand/40"
            />
            {/* Deliberately not a `maxLength`: silently swallowing the tail of a
                pasted brief loses work the merchant cannot see going. Showing the
                overage and refusing to send says the same thing and keeps the
                text, so they choose what to cut. */}
            <p
              id="store-prompt-count"
              className={`text-end font-mono text-xs ${
                promptTooLong ? "text-rose-300" : "text-sand/45"
              }`}
            >
              {promptLength.toLocaleString(locale)} /{" "}
              {PROMPT_MAX_LENGTH.toLocaleString(locale)}
            </p>

            {/* A counter turning red is a hint, not an error. Someone who has
                pasted a long brief and found Generate dead needs to be told, in
                a sentence, that the length is the reason and how much has to
                go — otherwise the disabled button reads as the app being
                broken. Same treatment as a generation failure below, because to
                the merchant it is the same class of event: the thing they asked
                for did not happen and here is why. */}
            {promptTooLong && (
              <p
                role="alert"
                className="rounded border border-rose-300/40 bg-rose-400/10 p-2 text-sm text-rose-100"
              >
                {t("builder.promptTooLong")}{" "}
                <span className="font-mono">{promptOverBy.toLocaleString(locale)}</span>{" "}
                {t("builder.promptOverBy")}
              </p>
            )}
            {/* Saffron belongs to Generate alone. A selected toggle painted the
                same colour makes two things compete to be the thing you press. */}
            <div
              className="flex gap-2 text-sm"
              role="group"
              aria-label={t("builder.storeLanguage")}
            >
              {MARKET_PINS.map((pin) => (
                <Button
                  key={pin.id}
                  size="sm"
                  variant="outline"
                  aria-pressed={builder.market === pin.id}
                  onClick={() => builder.setMarket(pin.id)}
                  className={
                    builder.market === pin.id
                      ? "border-pistachio bg-pistachio/15 text-sand"
                      : "border-pistachio/25 bg-transparent text-sand/60 hover:bg-sand/10 hover:text-sand"
                  }
                >
                  <span aria-hidden className="me-1.5">
                    {pin.flag}
                  </span>
                  {t(pin.key)}
                </Button>
              ))}
            </div>
            <Button
              onClick={() => void builder.generate(prompt, category ?? undefined)}
              disabled={!canGenerate}
              variant="gold"
              className="w-full"
            >
              {busy ? t("builder.generating") : t("builder.generate")}
            </Button>

            {/* Examples, never templates: pressing one fills the box and the model
                still does the interpreting. They exist because a bare textarea
                asks someone to invent the shape of a good prompt before they have
                seen one work. */}
            {!store && chosen && (
              <div className="pt-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-pistachio/70">
                  {t("builder.orStartFrom")}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {(locale === "ar" ? chosen.examplesAr : chosen.examples).map(
                    (example) => (
                      <li key={example}>
                        <button
                          type="button"
                          onClick={() => setPrompt(example)}
                          className="w-full rounded border border-pistachio/20 px-2.5 py-2 text-start text-xs leading-relaxed text-sand/70 transition-colors hover:border-pistachio/45 hover:bg-sand/10 hover:text-sand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                        >
                          {example}
                        </button>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            )}
          </PromptPanel>

          {/* Progress is transient. Seven permanent ticks were a third of the
              panel describing something that already finished. */}
          {busy && builder.progress.length > 0 && (
            <ul className="space-y-1 text-sm" aria-live="polite">
              {builder.progress.map((s, i) => (
                <li key={i} className="text-sand/80">
                  {STAGE_KEYS[s] ? `✓ ${t(STAGE_KEYS[s])}` : s}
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
        <main className="min-h-0 bg-ink lg:overflow-hidden">
          {store ? (
            <PreviewFrame
              store={store}
              pageSlug={builder.pageSlug}
              onNavigate={builder.setPageSlug}
              slug={saved?.slug}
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
                    <li
                      key={part}
                      className="rounded border border-pistachio/20 px-2 py-1"
                    >
                      {part}
                    </li>
                  ),
                )}
              </ul>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

/**
 * The prompt block, which folds away once there is a store to edit.
 *
 * It used to hold the top four hundred pixels of the panel forever — a
 * textarea, three language buttons and a Generate button, all of them spent —
 * pushing the actual editing tools below the fold on every screen. After the
 * first generation the merchant's job changes from describing to adjusting, so
 * the panel should change with it.
 *
 * A `details` rather than bespoke state: the disclosure is native, keyboard
 * accessible and remembers nothing, which is right — reopening it is a
 * deliberate act of starting over.
 */
function PromptPanel({ open, children }: { open: boolean; children: React.ReactNode }) {
  const { t } = useTranslation();

  if (open) return <div className="space-y-2">{children}</div>;

  return (
    <details className="group border-b border-pistachio/15 pb-4">
      <summary className="cursor-pointer list-none font-mono text-[11px] uppercase tracking-[0.2em] text-sand/45 transition-colors hover:text-sand/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
        <span aria-hidden className="me-1.5 inline-block group-open:rotate-90">
          ›
        </span>
        {t("builder.startOver")}
      </summary>
      <div className="mt-3 space-y-2">{children}</div>
    </details>
  );
}
