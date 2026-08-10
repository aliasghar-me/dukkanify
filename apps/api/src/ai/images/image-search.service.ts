import { Injectable, Logger } from "@nestjs/common";
import { pick, type LocalizedText } from "@dukkanify/core";

/**
 * Finds real photographs for generated products, at generation time.
 *
 * Why this exists: the storefront used a curated catalogue of about twenty-five
 * subjects, all of them Arab commerce, fashion or food. It covered a perfume
 * house well and had literally nothing for a gaming store, a toy shop, a
 * furniture brand or a car-accessories store — so those trades rendered eight
 * grey gradients and looked unfinished. A fixed catalogue cannot keep up with
 * ten trades in eleven markets; the search has to happen when the store does.
 *
 * Openverse is the source: it indexes openly-licensed photography, needs no API
 * key, and can be filtered to commercial-use licences. Results are the model's
 * *categories*, not its product names — a search for "Oud" returns oud, while a
 * search for "Sultan's Midnight Reserve" returns nothing useful.
 *
 * Three rules keep this from becoming the thing it replaced:
 *
 *  1. **It may never fail a generation.** Every fetch is time-boxed and every
 *     error is swallowed. A store with no photographs is a working store; a
 *     store that 500s because a third party was slow is not.
 *  2. **Irrelevant is worse than absent.** An earlier attempt at live search put
 *     a cow on a luxury fragrance storefront. A result must mention the query
 *     in its own metadata, and anything matching the denylist is dropped, so a
 *     miss returns nothing rather than something.
 *  3. **One search per category, not per product.** Eight products across four
 *     categories is four requests, and the photographs are then dealt out so no
 *     two products in a category collide.
 */

const ENDPOINT = "https://api.openverse.org/v1/images/";

/** Total wall-clock budget for all lookups in one generation. */
const TOTAL_BUDGET_MS = 6_000;
/** Per-request timeout; several run concurrently inside the total budget. */
const PER_REQUEST_MS = 3_500;
/** How many candidates to consider per category before filtering. */
const PAGE_SIZE = 12;

/**
 * Words that must never appear in a photograph shown on a merchant's
 * storefront. Auditing the previous curated catalogue turned up champagne,
 * a bar interior and sunbathers filed under "water" — this is the same class of
 * mistake, caught before the image is ever stored rather than after.
 */
const DENYLIST = [
  "alcohol",
  "beer",
  "wine",
  "whisky",
  "whiskey",
  "vodka",
  "champagne",
  "cocktail",
  "bar",
  "pub",
  "brewery",
  "pork",
  "bacon",
  "bikini",
  "swimsuit",
  "swimwear",
  "lingerie",
  "nude",
  "nudity",
  "topless",
  "christmas",
  "xmas",
  "santa",
  "easter",
  "halloween",
  "church",
  "cross",
  "gun",
  "weapon",
  "rifle",
  "cigarette",
  "smoking",
  "tobacco",
  "casino",
  "gambling",
];

/** Generic words that carry no subject, so they cannot vouch for relevance. */
const WEAK = new Set([
  "premium",
  "luxury",
  "collection",
  "set",
  "sets",
  "gift",
  "gifts",
  "accessories",
  "products",
  "items",
  "other",
  "misc",
  "new",
  "best",
  "our",
  "the",
  "and",
]);

interface OpenverseResult {
  readonly url?: string;
  readonly title?: string;
  readonly tags?: ReadonlyArray<{ readonly name?: string }>;
  readonly license?: string;
}

@Injectable()
export class ImageSearchService {
  private readonly logger = new Logger(ImageSearchService.name);

  /**
   * Cached across generations in this process. The same subjects recur
   * constantly — every perfume store asks for "Oud" — and re-asking a third
   * party the same question is both slower and ruder than remembering.
   * Per-process and unbounded in principle, but the key space is the set of
   * category names merchants actually use, which is small.
   */
  private readonly cache = new Map<string, string[]>();

  /**
   * One photograph per product, aligned by index. `null` where nothing
   * suitable was found — the caller keeps its existing fallbacks for those.
   */
  async findForProducts(
    products: ReadonlyArray<{ category: LocalizedText }>,
    context: string,
  ): Promise<(string | null)[]> {
    // Always searched in English. Openverse indexes English metadata, so an
    // Arabic query is not a worse query — it is a query against text the index
    // barely holds, and it returned nothing at all for every Arabic category
    // tried. Bilingual categories mean an Arabic store can finally be searched
    // with the same words an English one is, instead of falling through to
    // gradients for being Arabic.
    const keyFor = (product: { category: LocalizedText }) => pick(product.category, "en");

    const categories = [...new Set(products.map(keyFor))];
    const deadline = Date.now() + TOTAL_BUDGET_MS;

    const found = new Map<string, string[]>();
    await Promise.all(
      categories.map(async (category) => {
        const photos = await this.search(category, context, deadline);
        if (photos.length > 0) found.set(category, photos);
      }),
    );

    // Deal them out so no two products share a photograph while an unused one
    // remains. Per-category cursors are not enough: two nearby categories often
    // return the same top result — "Interior Detailing" and "Exterior
    // Detailing" both landed on one photo — and the grid then looks broken.
    const cursor = new Map<string, number>();
    const used = new Set<string>();

    return products.map((product) => {
      const key = keyFor(product);
      const photos = found.get(key);
      if (!photos || photos.length === 0) return null;

      const start = cursor.get(key) ?? 0;
      for (let step = 0; step < photos.length; step++) {
        const candidate = photos[(start + step) % photos.length];
        if (candidate && !used.has(candidate)) {
          cursor.set(key, start + step + 1);
          used.add(candidate);
          return candidate;
        }
      }
      // Every photograph for this shelf is already on the page. Repeating one
      // is worse than falling through to the catalogue and the gradient.
      return null;
    });
  }

  private async search(
    category: string,
    context: string,
    deadline: number,
  ): Promise<string[]> {
    const key = category.trim().toLowerCase();
    const cached = this.cache.get(key);
    if (cached) return cached;
    if (Date.now() >= deadline) return [];

    // The context word ("perfume", "gaming") disambiguates a category that is
    // meaningless alone: "Accessories" on its own returns anything at all.
    const query = [category, context].filter(Boolean).join(" ").slice(0, 80);

    // category=photograph matters more than it sounds. Without it the index
    // leans heavily on public-domain scans, and a perfume store came back
    // illustrated with botanical plates and 1920s magazine advertisements —
    // on-subject, correctly licensed, and unmistakably not product photography.
    const url =
      `${ENDPOINT}?q=${encodeURIComponent(query)}` +
      `&license_type=commercial&mature=false&category=photograph` +
      `&page_size=${PAGE_SIZE}`;

    const results = await this.fetchJson(url, deadline);
    const photos = results
      .filter((r) => this.isRelevant(r, category, context))
      .map((r) => r.url)
      .filter((u): u is string => typeof u === "string" && u.startsWith("https://"));

    // A miss is cached too: it is a real answer, and re-asking on every
    // generation would spend the whole budget rediscovering the same nothing.
    this.cache.set(key, photos);
    return photos;
  }

  private async fetchJson(url: string, deadline: number): Promise<OpenverseResult[]> {
    const budget = Math.min(PER_REQUEST_MS, deadline - Date.now());
    if (budget <= 0) return [];

    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), budget);
    try {
      const res = await fetch(url, {
        signal: abort.signal,
        headers: { "User-Agent": "Dukkanify/1.0 (store builder)" },
      });
      if (!res.ok) {
        // 429 in particular is expected under load and is not an error worth
        // failing a store over.
        this.logger.debug(`Image search returned ${res.status}`);
        return [];
      }
      const body: unknown = await res.json();
      const results = (body as { results?: unknown })?.results;
      return Array.isArray(results) ? (results as OpenverseResult[]) : [];
    } catch (error) {
      // Timeout, DNS, TLS, malformed JSON — all the same to the caller.
      this.logger.debug(
        `Image search failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * A result earns its place by mentioning the subject in its own metadata.
   * Trusting the search engine's ranking is what produced the cow.
   */
  private isRelevant(
    result: OpenverseResult,
    category: string,
    context: string,
  ): boolean {
    const haystack = [result.title ?? "", ...(result.tags ?? []).map((t) => t.name ?? "")]
      .join(" ")
      .toLowerCase();

    if (haystack.length === 0) return false;

    // Whole-word matching: "bar" must not reject "barbecue", and "gun" must not
    // reject "burgundy". Substring matching made the denylist reject far more
    // than it was meant to.
    const words = new Set(haystack.split(/[^a-z]+/).filter(Boolean));
    if (DENYLIST.some((banned) => words.has(banned))) return false;

    const subjectWords = `${category} ${context}`
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 2 && !WEAK.has(w));

    // Nothing specific was asked for, so nothing can vouch for the answer.
    if (subjectWords.length === 0) return false;

    return subjectWords.some(
      (word) => words.has(word) || words.has(`${word}s`) || haystack.includes(word),
    );
  }
}
