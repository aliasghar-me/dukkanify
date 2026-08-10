import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  supportsArabic,
  parseStoreDefinition,
  correctPalette,
  defaultCulturalContext,
  directionForLocale,
  isHexColor,
  LANGUAGES,
  LocalizedTextSchema,
  pick,
  slugify,
  storeCategoryById,
  SectionSchema,
  type GenerationInput,
  type Language,
  type StoreDefinition,
  type GenerationEvent,
  type SectionDef,
} from "@dukkanify/core";
import { AI_PROVIDER, type AiProvider } from "./providers/ai-provider.interface";
import { PromptService } from "./prompt/prompt.service";
import { AiInvalidOutputError } from "./ai.errors";
import { isAppError } from "../common/errors/app-error";
import { MetricsService } from "../common/observability/metrics.service";
import { ImageSearchService } from "./images/image-search.service";

/**
 * The generation pipeline — the heart of the system.
 *
 *   prompt → provider → extract JSON → validate (Zod) → [repair once] → store
 *
 * The model's output is untrusted text. We never eval it, never render it as
 * markup — we parse it, validate it against the contract, and give it exactly
 * one chance to self-correct on failure. If it still fails, we throw rather than
 * persist a malformed store. That is the reliability guarantee the whole product
 * rests on.
 */
@Injectable()
export class AiGenerationService {
  private readonly logger = new Logger(AiGenerationService.name);

  constructor(
    @Inject(AI_PROVIDER) private readonly provider: AiProvider,
    private readonly prompts: PromptService,
    private readonly metrics: MetricsService,
    private readonly images: ImageSearchService,
  ) {}

  /** One-shot generation used by POST /generate. */
  async generate(input: GenerationInput): Promise<StoreDefinition> {
    const startedAt = Date.now();
    this.metrics.increment("generation_started");

    try {
      const store = await this.run(input);
      this.metrics.increment("generation_completed");
      this.metrics.observe("ai generation", Date.now() - startedAt);
      return store;
    } catch (error) {
      this.metrics.increment("generation_failed");
      this.metrics.observe("ai generation (failed)", Date.now() - startedAt);
      throw error;
    }
  }

  private async run(input: GenerationInput): Promise<StoreDefinition> {
    const ctx = defaultCulturalContext({
      locale: input.locale,
      currency: input.currency,
    });
    // `ctx` always holds a locale and a currency, so it cannot answer whether
    // the merchant actually chose them. That distinction decides whether the
    // model is told its market or asked to read one out of the request.
    const market =
      input.locale !== undefined || input.currency !== undefined ? "pinned" : "inferred";
    const system = this.prompts.buildSystemPrompt(ctx, {
      category: input.category,
      market,
    });

    // Attempt 1
    let raw = await this.provider.complete({
      system,
      user: this.prompts.buildUserPrompt(input),
      json: true,
    });
    let parsed = this.parse(raw);
    if (parsed.ok) return this.withPhotos(this.normalise(parsed.store, input), input);

    // Attempt 2 — a single repair pass with the concrete validation errors.
    // One, not a loop: a model that cannot satisfy the schema twice is unlikely
    // to on the fifth try, and an unbounded repair loop is an unbounded bill.
    this.logger.warn(`Generation failed validation, repairing: ${parsed.issues}`);
    raw = await this.provider.complete({
      system,
      user: this.prompts.buildRepairPrompt(raw, parsed.issues),
      json: true,
    });
    parsed = this.parse(raw);
    if (parsed.ok) return this.withPhotos(this.normalise(parsed.store, input), input);

    // Nothing is persisted on this path — the caller never receives a partial
    // or half-valid store.
    throw new AiInvalidOutputError(parsed.issues, 2);
  }

  /**
   * Streaming variant used by POST /generate/stream (SSE). Emits coarse
   * progress events so the UI can render "✓ Creating visual identity" steps.
   * We stream milestones, not raw tokens — the client renders the storefront
   * from the final validated object, so partial JSON is never shown.
   */
  async *generateStream(input: GenerationInput): AsyncGenerator<GenerationEvent> {
    yield { stage: "generation_started", message: "Understanding your request" };
    try {
      const store = await this.generate(input);
      yield { stage: "theme_generated", message: "Created a visual identity" };
      yield { stage: "categories_generated", message: "Curated product categories" };
      yield { stage: "products_generated", message: "Generated 8 products" };
      yield { stage: "pages_generated", message: "Built store pages" };
      yield { stage: "validating", message: "Validating the store" };
      yield {
        stage: "generation_completed",
        message: "Your store is ready",
        store,
      };
    } catch (error) {
      // The stream must always terminate with a failure event, or the client's
      // loading state never clears — the single most common way a streaming UI
      // "hangs". Only the safe public message crosses the wire.
      yield {
        stage: "generation_failed",
        message: "Generation failed",
        code: isAppError(error) ? error.kind : "internal_error",
        error: isAppError(error)
          ? error.publicMessage
          : "Something went wrong while generating your store. Please try again.",
      };
      if (!isAppError(error)) {
        this.logger.error(
          "Unexpected generation failure",
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  /**
   * Regenerate a single section, under the same one-repair bound as a full
   * generation. Returns a validated section of the *same* type — see
   * `AiSectionTypeChangedError` for why that is enforced rather than trusted.
   */
  async regenerateSection(params: {
    current: SectionDef;
    storeName: string;
    storeDescription: string;
    locale: StoreDefinition["locale"];
    currency: StoreDefinition["currency"];
    instruction?: string;
  }): Promise<SectionDef> {
    const startedAt = Date.now();
    this.metrics.increment("section_regeneration_started");

    const ctx = defaultCulturalContext({
      locale: params.locale,
      currency: params.currency,
    });
    const system = this.prompts.buildSectionSystemPrompt({
      ctx,
      storeName: params.storeName,
      storeDescription: params.storeDescription,
      sectionType: params.current.type,
    });
    const user = this.prompts.buildSectionUserPrompt({
      current: params.current,
      instruction: params.instruction,
    });

    try {
      let raw = await this.provider.complete({ system, user, json: true });
      let parsed = this.parseSection(raw, params.current.type);

      if (!parsed.ok) {
        this.logger.warn(`Section regeneration failed validation: ${parsed.issues}`);
        raw = await this.provider.complete({
          system,
          user: this.prompts.buildRepairPrompt(raw, parsed.issues),
          json: true,
        });
        parsed = this.parseSection(raw, params.current.type);
      }

      if (!parsed.ok) throw new AiInvalidOutputError(parsed.issues, 2);

      this.metrics.increment("section_regeneration_completed");
      this.metrics.observe("ai section regeneration", Date.now() - startedAt);
      return parsed.section;
    } catch (error) {
      this.metrics.increment("section_regeneration_failed");
      throw error;
    }
  }

  private parseSection(
    raw: string,
    expectedType: SectionDef["type"],
  ): { ok: true; section: SectionDef } | { ok: false; issues: string } {
    const json = this.extractJson(raw);
    if (json === null) return { ok: false, issues: "no JSON object found in output" };

    const result = SectionSchema.safeParse(json);
    if (!result.success) {
      const issues = result.error.issues
        .map((i) => `${i.path.join(".") || "<root>"}: ${i.message}`)
        .join("; ");
      return { ok: false, issues };
    }

    // A valid section of the wrong type is still wrong: it would swap the
    // renderer and the editor out from under a client that asked for new copy.
    // Reported as a validation issue so the one repair attempt can fix it.
    if (result.data.type !== expectedType) {
      return {
        ok: false,
        issues: `type: expected "${expectedType}", received "${result.data.type}"`,
      };
    }

    return { ok: true, section: result.data };
  }

  /** Extract a JSON object from the model text (tolerates stray fences/prose). */
  private parse(
    raw: string,
  ): { ok: true; store: StoreDefinition } | { ok: false; issues: string } {
    const json = this.extractJson(raw);
    if (json === null) return { ok: false, issues: "no JSON object found in output" };
    // Both healers run before validation, and for the same reason: they fix
    // classes of defect that arithmetic can settle exactly, so the one repair
    // pass stays available for the things only the model can fix.
    const result = parseStoreDefinition(correctThemePalette(dropUnsoldCategories(json)));
    if (result.ok) return { ok: true, store: result.store };
    const issues = result.issues
      .map((i) => `${i.path.join(".") || "<root>"}: ${i.message}`)
      .join("; ");
    return { ok: false, issues };
  }

  private extractJson(raw: string): unknown {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
    const candidate = fenced?.[1] ?? raw;
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return null;
    try {
      return JSON.parse(candidate.slice(start, end + 1));
    } catch {
      return null;
    }
  }

  /**
   * Attaches real photographs, found while the store is being built.
   *
   * Best-effort by construction: the search is time-boxed and swallows its own
   * failures, and a product that gets nothing keeps `imageUrl` undefined so the
   * renderer falls through to the curated catalogue and then the gradient. A
   * slow third party must not be able to fail a generation.
   *
   * The trade is passed as context because a category like "Accessories" is
   * unsearchable alone — it means something completely different in a gaming
   * store and a jewellery house. It has to be a *word*, not a sentence: the
   * store description was tried first and turned every query into eighty
   * characters of marketing prose, which matched nothing at all.
   */
  private async withPhotos(
    store: StoreDefinition,
    input: GenerationInput,
  ): Promise<StoreDefinition> {
    const startedAt = Date.now();
    try {
      const found = await this.images.findForProducts(
        store.products,
        tradeHint(input.category),
      );
      const matched = found.filter(Boolean).length;
      this.metrics.observe("product image search", Date.now() - startedAt);
      this.logger.debug(`Found ${matched}/${store.products.length} product photographs`);

      return {
        ...store,
        products: store.products.map((product, index) => {
          const url = found[index];
          // Never overwrite a URL the model supplied and the contract accepted.
          if (product.imageUrl || !url) return product;
          return { ...product, imageUrl: url };
        }),
      };
    } catch (error) {
      // Defence in depth: findForProducts already swallows everything, but a
      // store must not depend on that staying true.
      this.logger.warn(
        `Image search skipped: ${error instanceof Error ? error.message : String(error)}`,
      );
      return store;
    }
  }

  /**
   * Final safety net. A merchant who pinned a market outranks the model; a
   * merchant who did not keeps whatever market the model read out of their
   * request. Direction is always re-derived rather than trusted, and the slug
   * is re-slugified.
   *
   * Overwriting unconditionally is what used to price a London coffee brand in
   * dirhams: the default flowed in as an explicit choice and won.
   */
  private normalise(store: StoreDefinition, input: GenerationInput): StoreDefinition {
    const locale = input.locale ?? store.locale;
    // Derived from the language, so ar-SA and ur-PK are right-to-left too —
    // comparing against "ar-AE" alone silently broke the moment the locale
    // list grew past the two the builder first offered.
    const direction = directionForLocale(locale);
    return {
      ...store,
      // The model does not get a vote on photographs. Asked for an imageUrl it
      // invents one — via.placeholder.com and dummyimage.com came back on every
      // product of a gaming store — and those pass a URL check, satisfy the
      // contract, and then block the real search from filling the field. It
      // cannot know a URL that resolves to a picture of the thing, so it is not
      // asked to guess: the field is cleared here and owned by image search.
      products: store.products.map(({ imageUrl: _invented, ...product }) => product),
      // Derived from the English name when the model supplied no slug of its
      // own. `slugify` keeps `[a-z0-9-]`, so an Arabic name reduces to the
      // empty string and every Arabic store would contend for the same
      // fallback slug — the English half is the only half a URL can carry.
      slug: slugify(store.slug || pick(store.name, "en")),
      locale,
      currency: input.currency ?? store.currency,
      direction,
      theme: direction === "rtl" ? withArabicFonts(store.theme) : store.theme,
    };
  }
}

/**
 * Forces an Arabic-capable type stack on an RTL store.
 *
 * The schema can't express this: `direction` is overwritten during
 * normalisation, so at validation time the model's font choice and the final
 * locale haven't met yet. Left alone, a model that picks Playfair Display for an
 * `ar-AE` store produces a page with no Arabic glyphs — the browser silently
 * falls back and the storefront renders in a font nobody chose.
 *
 * A Latin family is replaced; a family that already covers Arabic is kept, so
 * the model's taste survives wherever it is actually usable.
 */
function withArabicFonts(theme: StoreDefinition["theme"]): StoreDefinition["theme"] {
  const { headingFont, bodyFont } = theme.typography;
  if (supportsArabic(headingFont) && supportsArabic(bodyFont)) return theme;

  return {
    ...theme,
    typography: {
      headingFont: supportsArabic(headingFont) ? headingFont : "Cairo",
      bodyFont: supportsArabic(bodyFont) ? bodyFont : "Tajawal",
    },
  };
}

/**
 * Removes categories nothing is filed under, before validation sees them.
 *
 * The contract forbids a categories section advertising a category no product
 * belongs to — it is a nav link to an empty shelf. The model breaks that rule
 * often enough to matter: a Riyadh jewellery house listed "Gifts" and sold no
 * gift, twice in a row, so the store was refused and the merchant got an error
 * for a defect three characters wide.
 *
 * Re-prompting to delete a string is the wrong tool. It costs a round trip, it
 * doubles latency, and it can fail again. This is a mechanical inconsistency
 * with exactly one correct resolution, so it is resolved here and the schema
 * rule stays as the guarantee rather than the mechanism.
 *
 * Deliberately conservative: nothing is invented, only dropped, and a section
 * that would fall below the schema's category minimum is left untouched so the
 * validator still rejects it. Malformed input is passed straight through —
 * this is not the place that decides what a valid store looks like.
 */
/**
 * One or two plain words naming the trade, for use in an image query.
 *
 * "Electronics & Gadgets" becomes "electronics", "Perfume & Fragrance" becomes
 * "perfume". Empty when the merchant chose no category, in which case the
 * product category has to stand on its own.
 */
function tradeHint(category: GenerationInput["category"]): string {
  if (!category) return "";
  const name = storeCategoryById(category)?.name ?? "";
  return name.split("&")[0]?.trim().toLowerCase() ?? "";
}

/** Mirrors the floor in CategoriesSection; healing below it is not healing. */
const MIN_CATEGORIES = 3;

/**
 * A category is only "sold" if it matches a product in EVERY language.
 *
 * This used to compare raw strings, which silently stopped working the moment
 * categories became bilingual: `product.category` was an object, nothing matched,
 * and the healer degraded to a no-op that pushed every dead-category generation
 * into the repair pass. Matching per language also mirrors the contract's own
 * rule — a category live in English and dead in Arabic is still a dead link, to
 * the shopper who reads Arabic.
 */
function isSoldInEveryLanguage(
  category: unknown,
  sold: Record<Language, Set<string>>,
): boolean {
  const parsed = LocalizedTextSchema.safeParse(category);
  if (!parsed.success) return false;
  return LANGUAGES.every((language) => sold[language].has(pick(parsed.data, language)));
}

function dropUnsoldCategories(json: unknown): unknown {
  if (typeof json !== "object" || json === null) return json;
  const store = json as Record<string, unknown>;
  if (!Array.isArray(store.products) || !Array.isArray(store.pages)) return json;

  const categories = store.products
    .map((p) => (p as Record<string, unknown>)?.category)
    .map((c) => LocalizedTextSchema.safeParse(c))
    .flatMap((parsed) => (parsed.success ? [parsed.data] : []));

  const sold = {
    en: new Set(categories.map((c) => pick(c, "en"))),
    ar: new Set(categories.map((c) => pick(c, "ar"))),
  } satisfies Record<Language, Set<string>>;

  const pages = store.pages.map((page) => {
    const p = page as Record<string, unknown>;
    if (!Array.isArray(p.sections)) return page;

    const sections = p.sections.map((section) => {
      const s = section as Record<string, unknown>;
      if (s?.type !== "categories" || !Array.isArray(s.categories)) return section;

      const kept = s.categories.filter((c) => isSoldInEveryLanguage(c, sold));
      if (kept.length === s.categories.length || kept.length < MIN_CATEGORIES)
        return section;
      return { ...s, categories: kept };
    });

    return { ...p, sections };
  });

  return { ...store, pages };
}

/**
 * Nudges a generated palette to the contrast the contract demands.
 *
 * Runs before validation because after it is too late: a failing palette costs
 * the single repair pass, and a second miss throws the whole generation away —
 * a merchant losing their store because an accent was 2.2:1 instead of 3:1.
 * Two of three real production stores failed that check, so this is the common
 * path, not an edge case.
 *
 * The shape guard is deliberately strict: anything that is not three readable
 * hex strings is passed through untouched, so a malformed theme still reaches
 * the validator and is reported properly rather than being half-repaired here.
 * This is not the place that decides what a valid store looks like.
 */
function correctThemePalette(json: unknown): unknown {
  if (typeof json !== "object" || json === null) return json;
  const store = json as Record<string, unknown>;

  const theme = store.theme;
  if (typeof theme !== "object" || theme === null) return json;
  const themeRecord = theme as Record<string, unknown>;

  const palette = themeRecord.palette;
  if (typeof palette !== "object" || palette === null) return json;
  const p = palette as Record<string, unknown>;

  if (!isHexColor(p.background) || !isHexColor(p.foreground) || !isHexColor(p.accent)) {
    return json;
  }

  const corrected = correctPalette({
    // primary and secondary are passed through by `correctPalette`, but it
    // needs the whole shape; anything unreadable here is irrelevant to it.
    primary: isHexColor(p.primary) ? p.primary : p.background,
    secondary: isHexColor(p.secondary) ? p.secondary : p.background,
    background: p.background,
    foreground: p.foreground,
    accent: p.accent,
  });

  if (corrected.foreground === p.foreground && corrected.accent === p.accent) {
    return json;
  }

  return {
    ...store,
    theme: {
      ...themeRecord,
      palette: {
        ...p,
        foreground: corrected.foreground,
        accent: corrected.accent,
      },
    },
  };
}
