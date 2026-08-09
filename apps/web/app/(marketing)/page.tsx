import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { getUiLocale } from "@/lib/i18n/locale";
import { DICTIONARIES, type TranslationKey } from "@/lib/i18n/dictionaries";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { SHOWCASE_STORE, SHOWCASE_STORE_AR } from "./showcase-store";

/**
 * The landing page.
 *
 * Its single job: convince a Gulf merchant that one sentence becomes a real
 * shop, and get them to press one button.
 *
 * The hero is the argument, not a decoration of it. This product's actual
 * claim — the one Shopify does not make and the one the whole codebase is
 * built around — is that a store is written in two directions at once. So the
 * hero is the prompt itself, set at display size in English reading left to
 * right, then mirrored across an axis into Arabic reading right to left. The
 * `dir` attributes are real, not styling: the page demonstrates the thing it
 * is selling.
 *
 * Everything below that is deliberately quiet. One bold moment, executed
 * properly, beats five competing ones.
 *
 * Server component, no client JavaScript: the sequence is CSS keyframes.
 */

/**
 * What one prompt produces. Not a feature list — the literal output.
 *
 * Keys rather than strings: this list is read in whichever language the
 * visitor chose, and the categories line no longer names oud and bukhoor,
 * because the builder generates ten trades and this page should not imply one.
 */
const OUTPUT = [
  ["marketing.outTheme", "marketing.outThemeDesc"],
  ["marketing.outHero", "marketing.outHeroDesc"],
  ["marketing.outCategories", "marketing.outCategoriesDesc"],
  ["marketing.outProducts", "marketing.outProductsDesc"],
  ["marketing.outPages", "marketing.outPagesDesc"],
  ["marketing.outDirection", "marketing.outDirectionDesc"],
] as const satisfies ReadonlyArray<readonly [TranslationKey, TranslationKey]>;

export default async function LandingPage() {
  const locale = await getUiLocale();
  const t = (key: TranslationKey) => DICTIONARIES[locale][key];
  // The demo shop follows the interface: an English page showing an Arabic
  // store (or the reverse) reads as a page that forgot to finish translating.
  const showcase = locale === "ar" ? SHOWCASE_STORE_AR : SHOWCASE_STORE;

  return (
    <div className="min-h-screen bg-oud text-sand">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
        {/* One wordmark, in the language being read. It used to set both forms
            side by side, which showed off the bilingual typography and left
            every visitor reading half a brand. The Kufi is still here — it is
            simply what "Dukkanify" looks like in Arabic. */}
        <Link href="/" className="flex items-baseline gap-3">
          {locale === "ar" ? (
            <span className="font-kufi text-xl text-sand">{t("nav.brand")}</span>
          ) : (
            <span className="font-display text-lg font-semibold tracking-tight text-sand">
              {t("nav.brand")}
            </span>
          )}
        </Link>

        <nav
          aria-label="Main"
          className="flex items-center gap-4 font-mono text-xs uppercase tracking-widest text-pistachio"
        >
          <a href="#how" className="hidden hover:text-sand sm:inline">
            {t("nav.howItWorks")}
          </a>
          <a href="#output" className="hidden hover:text-sand sm:inline">
            {t("nav.showcase")}
          </a>

          <div className="text-pistachio">
            <LanguageSwitcher compact />
          </div>

          {/* A returning merchant needs a way back in that is not phrased as
              starting something new. Quiet by design — saffron stays on the one
              action the page is actually asking a visitor to take. */}
          <Link href="/dashboard" className="hover:text-sand">
            {t("nav.login")}
          </Link>
          <Button asChild variant="gold" size="sm">
            <Link href="/dashboard">{t("nav.createStore")}</Link>
          </Button>
        </nav>
      </header>

      {/* ── The signature: one sentence, both directions ─────────────── */}
      <section className="mx-auto max-w-5xl px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-16">
        <p
          className="rise font-mono text-xs uppercase tracking-[0.25em] text-pistachio"
          style={{ animationDelay: "0ms" }}
        >
          {t("marketing.youWrite")}
        </p>

        <p
          className={`rise mt-5 font-semibold leading-[1.1] tracking-tight text-sand ${
            locale === "ar"
              ? "text-[1.75rem] leading-[1.5] sm:text-4xl lg:text-5xl"
              : "font-display text-[2rem] sm:text-5xl lg:text-6xl"
          }`}
          style={{ animationDelay: "120ms" }}
        >
          “{t("marketing.examplePrompt")}”
          {/* A rule, not a glyph. `▌` at display size renders as a solid block
              the width of a character and reads as a broken font rather than a
              cursor — caught by looking at it. */}
          <span
            aria-hidden="true"
            className="caret ms-2 inline-block h-[0.8em] w-[3px] translate-y-[0.05em] bg-gold align-baseline"
          />
        </p>

        {/* The axis. The page turns around here, and so does the reading. */}
        <div
          className="draw my-8 h-px w-full bg-pistachio/40 sm:my-10"
          style={{ animationDelay: "620ms" }}
          aria-hidden="true"
        />

        {/* This was the same sentence again in the other script — the page's
            signature, and the reason the interface read as bilingual. One
            language now, so the rule leads into what the sentence *produces*
            instead of into a translation of itself. */}
        <p
          className="rise font-mono text-xs uppercase tracking-[0.25em] text-pistachio"
          style={{ animationDelay: "820ms" }}
        >
          {t("marketing.weBuild")}
        </p>

        <div
          className="rise mt-12 flex flex-wrap items-center gap-4"
          style={{ animationDelay: "1000ms" }}
        >
          <Button asChild variant="gold" size="lg">
            {/* Through the dashboard rather than straight at the OAuth endpoint,
                so an install without Google credentials lands on the sign-in
                screen that knows what is actually available. */}
            <Link href="/dashboard">{t("nav.createStore")}</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="border-pistachio/30 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
          >
            <Link href="/builder">{t("marketing.watchBuild")}</Link>
          </Button>
          <p className="font-mono text-xs text-pistachio/70">{t("marketing.noCard")}</p>
        </div>
      </section>

      {/* ── The answer: the shop that sentence produced ───────────────
          Not a screenshot and not a mockup — the same StoreRenderer the
          builder preview and the public storefront use, fed a typed
          StoreDefinition. The page's claim is demonstrated rather than
          asserted, and if the renderer regresses, this regresses with it.

          Full-bleed and edge-anchored: the storefront runs off the right of
          the viewport the way a real window would, so it reads as a live
          artefact sitting in the page rather than an image centred in a card. */}
      <section aria-labelledby="result" className="relative">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-t border-pistachio/20 pt-6">
            <h2
              id="result"
              className="font-mono text-xs uppercase tracking-[0.25em] text-pistachio"
            >
              {t("marketing.secondsLater")}
            </h2>
            <p className="font-mono text-xs text-pistachio/60">
              {t("marketing.storeSummary")}
            </p>
          </div>
        </div>

        {/* The frame is a window, not a card: one hairline, no shadow stack,
            and the content is clipped rather than padded.

            A transformed element keeps its *unscaled* layout size, so the frame
            has to be told the post-scale width explicitly or it reserves the
            full 1200px and leaves dead space beside the content. Each width
            below is 1200 x its own scale; the heights end just past a full row
            of products so the crop reads as a window rather than a mistake. */}
        <div className="mx-auto mt-8 w-fit max-w-full px-5 sm:px-8">
          <div className="overflow-hidden rounded border border-pistachio/25 bg-white">
            <div className="h-[430px] w-[504px] overflow-hidden sm:h-[560px] sm:w-[696px] lg:h-[700px] lg:w-[936px]">
              <div className="w-[1200px] origin-top-left scale-[0.42] sm:scale-[0.58] lg:scale-[0.78]">
                <StoreRenderer store={showcase} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── What the sentence produces ───────────────────────────────── */}
      <section
        id="output"
        className="border-t border-pistachio/15 bg-ink px-5 py-16 sm:px-8 sm:py-20"
      >
        <div className="mx-auto max-w-5xl">
          <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-pistachio">
            {t("marketing.youGet")}
          </h2>
          <dl className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {OUTPUT.map(([term, detail]) => (
              <div key={term} className="border-t border-pistachio/20 pt-4">
                <dt className="font-display text-lg font-semibold text-sand">
                  {t(term)}
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-sand/65">{t(detail)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── The claim a technical reader will want tested ────────────── */}
      <section id="how" className="px-5 py-16 sm:px-8 sm:py-24">
        <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <h2 className="font-display text-2xl font-semibold leading-snug text-sand sm:text-3xl">
              {t("marketing.claimTitle")}{" "}
              <span className="text-gold">{t("marketing.claimTitleAccent")}</span>.
            </h2>
            <p className="mt-5 max-w-prose leading-relaxed text-sand/70">
              {t("marketing.claimBody1")}
            </p>
            <p className="mt-4 max-w-prose leading-relaxed text-sand/70">
              {t("marketing.claimBody2")}
            </p>
          </div>

          {/* A well, not a card: the pipeline recessed into the ground. */}
          <figure className="rounded border border-pistachio/20 bg-ink p-5 sm:p-6">
            <figcaption className="font-mono text-[11px] uppercase tracking-[0.2em] text-pistachio">
              {t("marketing.pipelineTitle")}
            </figcaption>
            <ol className="mt-5 space-y-3 font-mono text-[13px] leading-relaxed text-sand/80">
              <li>{t("marketing.pipeline1")}</li>
              <li className="text-pistachio">{t("marketing.pipeline2")}</li>
              <li>{t("marketing.pipeline3")}</li>
              <li className="text-pistachio">{t("marketing.pipeline4")}</li>
              <li>{t("marketing.pipeline5")}</li>
            </ol>
            <p className="mt-5 border-t border-pistachio/20 pt-4 text-xs leading-relaxed text-sand/50">
              {t("marketing.pipelineNote")}
            </p>
          </figure>
        </div>
      </section>

      <footer className="border-t border-pistachio/15 px-5 py-10 text-center sm:px-8">
        <p className="font-mono text-xs tracking-wide text-pistachio/60">
          {t("marketing.footer")}
        </p>
      </footer>
    </div>
  );
}
