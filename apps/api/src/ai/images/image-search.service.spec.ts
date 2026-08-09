import { describe, it, expect, vi, afterEach } from "vitest";
import { ImageSearchService } from "./image-search.service";

/**
 * `fetch` is stubbed throughout: these tests are about the filtering and the
 * failure behaviour, and a suite that reaches Openverse would be slow, flaky
 * and rude. The one thing not covered here is whether Openverse is up — which
 * is exactly the thing the service is built to survive.
 */
function stubFetch(payload: unknown, init: { ok?: boolean; throws?: Error } = {}) {
  const spy = vi.fn(async () => {
    if (init.throws) throw init.throws;
    return {
      ok: init.ok ?? true,
      status: init.ok === false ? 429 : 200,
      json: async () => payload,
    } as unknown as Response;
  });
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

afterEach(() => vi.unstubAllGlobals());

describe("ImageSearchService — relevance", () => {
  it("accepts a photograph whose own metadata names the subject", async () => {
    stubFetch({ results: [result("Oud wood chips on a tray")] });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Oud" }],
      "perfume",
    );
    expect(photos[0]).toBe("https://images.example.com/a.jpg");
  });

  it("rejects a photograph that never mentions the subject", async () => {
    // The failure this exists to prevent: a live search once answered "oud"
    // with a cow, because the engine's ranking was trusted over the metadata.
    stubFetch({ results: [result("A cow in a green field", "https://x.test/cow.jpg")] });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Oud" }],
      "perfume",
    );
    expect(photos[0]).toBeNull();
  });

  it.each([
    ["champagne", "Champagne bottle being opened"],
    ["a bar interior", "Cocktail bar at night"],
    ["swimwear", "Woman in a bikini on the beach"],
    ["Christmas", "Christmas gifts under the tree"],
    ["a weapon", "Hunting rifle on a table"],
  ])("drops %s even when it matches the query", async (_label, title) => {
    // Auditing the previous curated catalogue found champagne and sunbathers
    // filed under "water". Same class of mistake, caught before storage.
    stubFetch({ results: [result(title, "https://x.test/bad.jpg", ["gifts", "bar"])] });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Gifts" }],
      "bar gifts",
    );
    expect(photos[0]).toBeNull();
  });

  it("matches whole words, so 'bar' does not reject a barbecue", async () => {
    stubFetch({
      results: [result("Barbecue grill accessories", "https://x.test/bbq.jpg")],
    });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Barbecue" }],
      "outdoor cooking",
    );
    expect(photos[0]).toBe("https://x.test/bbq.jpg");
  });

  it("refuses to answer a category too generic to verify", async () => {
    // "Accessories" alone cannot vouch for any result, so with no context word
    // the honest answer is nothing.
    stubFetch({ results: [result("Assorted objects", "https://x.test/any.jpg")] });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Accessories" }],
      "",
    );
    expect(photos[0]).toBeNull();
  });

  it("only accepts https URLs", async () => {
    stubFetch({ results: [result("Oud chips", "http://insecure.test/oud.jpg")] });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Oud" }],
      "perfume",
    );
    expect(photos[0]).toBeNull();
  });
});

describe("ImageSearchService — never fails a generation", () => {
  it.each([
    ["a network error", { throws: new Error("ECONNREFUSED") }],
    ["a rate limit", { ok: false }],
  ])("returns nulls on %s rather than throwing", async (_label, init) => {
    stubFetch({}, init);
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Oud" }, { category: "Perfume" }],
      "perfume",
    );
    expect(photos).toEqual([null, null]);
  });

  it("survives a malformed payload", async () => {
    stubFetch({ results: "not an array" });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Oud" }],
      "perfume",
    );
    expect(photos).toEqual([null]);
  });

  it("returns one entry per product, in order", async () => {
    stubFetch({ results: [result("Oud wood")] });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Oud" }, { category: "Nonsense Widgets" }, { category: "Oud" }],
      "perfume",
    );
    expect(photos).toHaveLength(3);
    expect(photos[1]).toBeNull();
  });
});

describe("ImageSearchService — request economy", () => {
  it("searches once per category, not once per product", async () => {
    const spy = stubFetch({ results: [result("Oud wood")] });
    await new ImageSearchService().findForProducts(
      Array.from({ length: 8 }, () => ({ category: "Oud" })),
      "perfume",
    );
    // Eight products, one shelf, one request.
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("caches across generations, including a miss", async () => {
    const spy = stubFetch({ results: [] });
    const service = new ImageSearchService();
    await service.findForProducts([{ category: "Oud" }], "perfume");
    await service.findForProducts([{ category: "Oud" }], "perfume");
    // A miss is an answer. Re-asking would spend the budget rediscovering it.
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("gives two products on the same shelf different photographs", async () => {
    stubFetch({
      results: [
        result("Oud wood chips", "https://x.test/1.jpg"),
        result("Oud burner", "https://x.test/2.jpg"),
      ],
    });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Oud" }, { category: "Oud" }],
      "perfume",
    );
    expect(photos[0]).not.toBe(photos[1]);
  });

  it("asks for commercially licensed, non-mature images only", async () => {
    const spy = stubFetch({ results: [] });
    await new ImageSearchService().findForProducts([{ category: "Oud" }], "perfume");
    const url = String((spy.mock.calls as unknown as unknown[][])[0]?.[0]);
    expect(url).toContain("license_type=commercial");
    expect(url).toContain("mature=false");
  });
});

describe("ImageSearchService — the query itself", () => {
  it("keeps the query short enough to actually match", async () => {
    const spy = stubFetch({ results: [] });
    await new ImageSearchService().findForProducts([{ category: "Mice" }], "electronics");
    const url = String((spy.mock.calls as unknown as unknown[][])[0]?.[0]);
    const q = decodeURIComponent(new URL(url).searchParams.get("q") ?? "");
    // The store description was passed here first, which turned every query
    // into eighty characters of marketing prose and returned nothing for any
    // trade. A query is a subject plus a trade, not a sentence.
    expect(q).toBe("Mice electronics");
    expect(q.split(/\s+/).length).toBeLessThanOrEqual(4);
  });

  it("still searches when no trade was chosen", async () => {
    const spy = stubFetch({ results: [] });
    await new ImageSearchService().findForProducts([{ category: "Oud" }], "");
    const url = String((spy.mock.calls as unknown as unknown[][])[0]?.[0]);
    expect(decodeURIComponent(new URL(url).searchParams.get("q") ?? "")).toBe("Oud");
  });
});

describe("ImageSearchService — no photograph twice on one page", () => {
  it("does not reuse a photograph across two categories", async () => {
    // "Interior Detailing" and "Exterior Detailing" both returned the same top
    // result, and the storefront showed one photo twice.
    stubFetch({
      results: [
        result("Car detailing", "https://x.test/same.jpg", ["car"]),
        result("Car interior", "https://x.test/other.jpg", ["car"]),
      ],
    });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Interior Detailing" }, { category: "Exterior Detailing" }],
      "automotive",
    );
    expect(photos[0]).not.toBe(photos[1]);
  });

  it("falls back rather than repeating when the shelf is exhausted", async () => {
    stubFetch({ results: [result("Oud wood", "https://x.test/only.jpg", ["oud"])] });
    const photos = await new ImageSearchService().findForProducts(
      [{ category: "Oud" }, { category: "Oud" }],
      "perfume",
    );
    // One real photograph, then null — the catalogue and gradient take over.
    expect(photos[0]).toBe("https://x.test/only.jpg");
    expect(photos[1]).toBeNull();
  });
});

describe("ImageSearchService — photographs, not scans", () => {
  it("restricts the search to photographs", async () => {
    // Without this the index leans on public-domain scans: a perfume store came
    // back illustrated with botanical plates and 1920s magazine advertisements.
    const spy = stubFetch({ results: [] });
    await new ImageSearchService().findForProducts([{ category: "Oud" }], "perfume");
    const url = String((spy.mock.calls as unknown as unknown[][])[0]?.[0]);
    expect(url).toContain("category=photograph");
  });
});
