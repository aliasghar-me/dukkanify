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

/**
 * The four steps, in the order a merchant meets them.
 *
 * Deliberately not four cards. A step sequence is the one thing on this page
 * with a genuine order, and identical boxes in a row communicate "these are
 * peers" — the opposite. The numerals hang in the margin at display size and a
 * single rule runs behind them, so the order is carried by the composition and
 * the eye is pulled down the spine rather than across a grid.
 */
const STEPS = [
  ["marketing.step1Title", "marketing.step1Body"],
  ["marketing.step2Title", "marketing.step2Body"],
  ["marketing.step3Title", "marketing.step3Body"],
  ["marketing.step4Title", "marketing.step4Body"],
] as const satisfies ReadonlyArray<readonly [TranslationKey, TranslationKey]>;

/**
 * Four facts, three of which are numbers.
 *
 * Numbers are the only claims on this page a reader can check against the
 * product in a minute, so they are set as objects rather than sentences.
 */
const FACTS = [
  ["10", "marketing.aboutStat1"],
  ["8", "marketing.aboutStat2"],
  ["2", "marketing.aboutStat3"],
] as const satisfies ReadonlyArray<readonly [string, TranslationKey]>;

const PHONE = "+971 50 440 5855";
const PHONE_HREF = "+971504405855";
const EMAIL = "info@dukkanify.com";

export default async function LandingPage() {
  const locale = await getUiLocale();
  const t = (key: TranslationKey) => DICTIONARIES[locale][key];
  // The demo shop follows the interface: an English page showing an Arabic
  // store (or the reverse) reads as a page that forgot to finish translating.
  const showcase = locale === "ar" ? SHOWCASE_STORE_AR : SHOWCASE_STORE;
  // Bricolage Grotesque carries no Arabic, and IBM Plex Mono carries it badly —
  // a Latin mono rendering Arabic comes out loosely spaced and hard to read.
  // The hero already drops both for `ar`; these are the same rule applied to
  // the sections added since. Short mono LABELS stay: a two-word label survives
  // the fallback, a sentence does not.
  const display = locale === "ar" ? "" : "font-display";
  const monoProse = locale === "ar" ? "" : "font-mono";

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
          <a href="#about" className="hidden hover:text-sand lg:inline">
            {t("marketing.aboutLabel")}
          </a>
          <a href="#contact" className="hidden hover:text-sand lg:inline">
            {t("marketing.contactLabel")}
          </a>

          <div className="text-pistachio">
            <LanguageSwitcher />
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

        {/* Was `mt-12`, which left the "we build" label stranded above a void —
            a label with nothing under it reads as a section that failed to
            render rather than as a lead-in. The gap now matches the one above
            the label, so the two belong to each other. */}
        <div
          className="rise mt-6 flex flex-wrap items-center gap-4"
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
            {/* The clip used to land wherever it landed, which cut the product
                grid through the middle of a row of photographs and read as a
                rendering fault rather than a window. Fading the last few
                percent says "this continues" instead, and it holds whatever
                height the content happens to be. */}
            <div
              className="h-[430px] w-[504px] overflow-hidden sm:h-[560px] sm:w-[696px] lg:h-[700px] lg:w-[936px]"
              style={{
                maskImage:
                  "linear-gradient(to bottom, #000 calc(100% - 72px), transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, #000 calc(100% - 72px), transparent 100%)",
              }}
            >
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

      {/* ── How a shop actually gets made ─────────────────────────────
          The steps run down a single spine rather than across a row of
          equal boxes. Order is the entire content of this section, and four
          identical cards say "peers" — which is the one thing these are not. */}
      <section id="how" className="px-5 py-16 sm:px-8 sm:py-24">
        {/* Split rather than stacked. Stacked, the steps ran down the left and
            left half the viewport empty beside them, which reads as an
            unfinished column rather than as whitespace. The heading holds the
            left, the sequence holds the right, and the page keeps its measure. */}
        <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-pistachio">
              {t("marketing.stepsLabel")}
            </h2>
            <p
              className={`mt-4 text-2xl font-semibold leading-snug text-sand sm:text-3xl ${display}`}
            >
              {t("marketing.stepsTitle")}
            </p>

            <div className="mt-8 hidden flex-wrap items-center gap-4 lg:flex">
              <Button asChild variant="gold" size="lg">
                <Link href="/dashboard">{t("nav.createStore")}</Link>
              </Button>
            </div>
            <p
              className={`mt-4 hidden max-w-[30ch] text-xs leading-relaxed text-pistachio/70 lg:block ${monoProse}`}
            >
              {t("marketing.stepsFoot")}
            </p>
          </div>

          <ol className="border-s border-pistachio/20">
            {STEPS.map(([title, body], i) => (
              <li
                key={title}
                className="relative grid gap-x-6 gap-y-2 ps-6 pb-10 last:pb-0 sm:grid-cols-[auto_1fr] sm:ps-10"
              >
                {/* Sits on the rule rather than beside it, so the spine reads
                    as threaded through the numbers instead of fencing them. */}
                <span
                  aria-hidden="true"
                  className="absolute -start-px top-0 h-8 w-px bg-gold"
                />
                <span className="font-mono text-3xl leading-none text-pistachio/35 sm:text-4xl">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="sm:pt-1">
                  <h3 className={`text-lg font-semibold text-sand sm:text-xl ${display}`}>
                    {t(title)}
                  </h3>
                  <p className="mt-2 max-w-prose leading-relaxed text-sand/70">
                    {t(body)}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          {/* Below the sequence on narrow screens, beside the heading on wide
              ones: the action should sit where the eye finishes, and that is a
              different place in each composition. */}
          <div className="flex flex-wrap items-center gap-4 ps-6 sm:ps-10 lg:hidden">
            <Button asChild variant="gold" size="lg">
              <Link href="/dashboard">{t("nav.createStore")}</Link>
            </Button>
            <p className={`text-xs text-pistachio/70 ${monoProse}`}>
              {t("marketing.stepsFoot")}
            </p>
          </div>
        </div>
      </section>

      {/* ── The claim a technical reader will want tested ────────────── */}
      <section
        id="pipeline"
        className="border-t border-pistachio/15 px-5 py-16 sm:px-8 sm:py-24"
      >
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

      {/* ── Who is asking ─────────────────────────────────────────────
          Recessed into the ink ground so it reads as a different register
          from the pitch above it: this is the company talking, not the
          product demonstrating itself. */}
      <section
        id="about"
        className="border-t border-pistachio/15 bg-ink px-5 py-16 sm:px-8 sm:py-24"
      >
        <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-pistachio">
              {t("marketing.aboutLabel")}
            </h2>
            <p
              className={`mt-4 text-2xl font-semibold leading-snug text-sand sm:text-3xl ${display}`}
            >
              {t("marketing.aboutTitle")}
            </p>
            <p className="mt-6 max-w-prose leading-relaxed text-sand/70">
              {t("marketing.aboutBody1")}
            </p>
            <p className="mt-4 max-w-prose leading-relaxed text-sand/70">
              {t("marketing.aboutBody2")}
            </p>
          </div>

          {/* Numbers as objects. Three a reader can check against the product
              in a minute, and one that is simply where we are. */}
          <dl className="grid grid-cols-2 gap-x-8 gap-y-8 self-start lg:mt-14">
            {FACTS.map(([value, label]) => (
              <div key={label} className="border-t border-pistachio/20 pt-4">
                <dt className="font-display text-4xl font-semibold leading-none text-sand sm:text-5xl">
                  {value}
                </dt>
                <dd className="mt-2 font-mono text-[11px] uppercase tracking-[0.18em] text-pistachio/80">
                  {t(label)}
                </dd>
              </div>
            ))}
            <div className="border-t border-pistachio/20 pt-4">
              <dt
                className={`text-2xl font-semibold leading-none text-gold sm:text-3xl ${display}`}
              >
                {t("marketing.aboutStat4Value")}
              </dt>
              <dd className="mt-2 font-mono text-[11px] uppercase tracking-[0.18em] text-pistachio/80">
                {t("marketing.aboutStat4")}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ── Contact ───────────────────────────────────────────────────
          A footer that can be used, not a copyright line. Real `tel:` and
          `mailto:` so a phone does the obvious thing with them. */}
      <footer
        id="contact"
        className="border-t border-pistachio/15 px-5 py-14 sm:px-8 sm:py-16"
      >
        <div className="mx-auto max-w-5xl">
          <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-pistachio">
            {t("marketing.contactLabel")}
          </h2>

          <div className="mt-8 grid gap-8 sm:grid-cols-3">
            <div className="border-t border-pistachio/20 pt-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-pistachio/70">
                {t("marketing.contactVisit")}
              </p>
              <address className="mt-2 not-italic leading-relaxed text-sand/80">
                {t("marketing.contactAddress")}
              </address>
            </div>

            <div className="border-t border-pistachio/20 pt-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-pistachio/70">
                {t("marketing.contactCall")}
              </p>
              {/* `dir="ltr"` on the number itself: a leading "+" inside an
                  Arabic paragraph gets reordered by the bidi algorithm and the
                  country code ends up on the wrong end. */}
              <a
                href={`tel:${PHONE_HREF}`}
                dir="ltr"
                className="mt-2 inline-block font-mono text-sand/90 underline-offset-4 transition-colors hover:text-gold hover:underline"
              >
                {PHONE}
              </a>
            </div>

            <div className="border-t border-pistachio/20 pt-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-pistachio/70">
                {t("marketing.contactEmail")}
              </p>
              <a
                href={`mailto:${EMAIL}`}
                dir="ltr"
                className="mt-2 inline-block font-mono text-sand/90 underline-offset-4 transition-colors hover:text-gold hover:underline"
              >
                {EMAIL}
              </a>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-pistachio/15 pt-6">
            <p className="font-mono text-xs tracking-wide text-pistachio/60">
              {t("marketing.footer")}
            </p>
            <p className="font-mono text-xs tracking-wide text-pistachio/40">
              {t("marketing.footerRights")}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
