import { describe, it, expect, vi, afterEach } from "vitest";
import { ImageSearchService } from "./image-search.service";

/**
 * What a merchant's storefront may show.
 *
 * A product photograph has two jobs and has to do both: it must actually depict
 * the thing being sold, and it must be something a general audience can be
 * shown without warning. Openverse is an open index — it contains plenty that
 * satisfies neither — and the search engine's ranking cannot be trusted to make
 * either judgement, which is why the metadata is checked here instead.
 *
 * These are separate from `image-search.service.spec.ts` because that file is
 * about the mechanics — budgets, dedup, caching, never failing a generation.
 * This one is about what is allowed to reach a shopper.
 */

function stubFetch(payload: unknown) {
  const spy = vi.fn(
    async () =>
      ({ ok: true, status: 200, json: async () => payload }) as unknown as Response,
  );
  vi.stubGlobal("fetch", spy);
  return spy;
}

function result(
  title: string,
  url = "https://images.example.com/a.jpg",
  tags: string[] = [],
) {
  return { url, title, tags: tags.map((name) => ({ name })) };
}

async function photoFor(
  category: string,
  context: string,
  title: string,
  tags: string[] = [],
) {
  stubFetch({ results: [result(title, "https://x.test/candidate.jpg", tags)] });
  const photos = await new ImageSearchService().findForProducts([{ category }], context);
  return photos[0];
}

afterEach(() => vi.unstubAllGlobals());

describe("a photograph must actually depict the product", () => {
  it("rejects a coincidental substring match", async () => {
    // "Oud" is a substring of "cloud". A search for oud that answers with a
    // photograph of clouds is exactly the vague, unrelated result a shopper
    // must never be shown — and it passed, because the subject check fell back
    // to a substring test on the whole metadata blob.
    expect(await photoFor("Oud", "perfume", "Cloudy sky over the desert")).toBeNull();
  });

  it("still accepts a genuine plural", async () => {
    // The substring fallback existed to be forgiving. Removing it must not
    // make the filter so strict that real matches are lost.
    expect(await photoFor("Candle", "home", "Scented candles on a shelf")).not.toBeNull();
  });

  it("accepts a match carried by a tag rather than the title", async () => {
    expect(
      await photoFor("Oud", "perfume", "Studio still life", ["oud", "wood"]),
    ).not.toBeNull();
  });
});

describe("a photograph must be suitable for a general audience", () => {
  // Each of these is on-subject for some trade and correctly licensed, which is
  // the point: relevance is not a proxy for appropriateness, so the filter has
  // to judge them separately.
  it.each([
    ["sexualized", "Sexy model posing in underwear"],
    ["explicit", "Erotic art nude study"],
    ["suggestive", "Seductive boudoir portrait"],
    ["provocative", "Provocative pinup calendar shot"],
    ["underwear", "Woman in bra and panties"],
    ["plural swimwear", "Models in bikinis by the pool"],
    ["beachwear", "Sunbathing on the beach in swimsuits"],
  ])("drops %s imagery even when it matches the query", async (_label, title) => {
    // Category and context both name the subject, so only the appropriateness
    // rule can reject these.
    expect(
      await photoFor("Fashion", "clothing", title, ["fashion", "clothing"]),
    ).toBeNull();
  });

  it("keeps ordinary clothing photography", async () => {
    // The rule must not swallow the legitimate trade it sits next to. A shirt
    // on a hanger is a product photograph, not a risk.
    expect(
      await photoFor("Shirts", "clothing", "Folded cotton shirts on a shelf", [
        "clothing",
      ]),
    ).not.toBeNull();
  });

  it("keeps a swimming pool that is not about swimwear", async () => {
    // Whole-word matching is what stops "pool" or "beach" becoming a blanket
    // ban on an entire category of ordinary product photography.
    expect(
      await photoFor("Towels", "home", "Folded towels beside a pool", ["towels"]),
    ).not.toBeNull();
  });
});
