import { describe, it, expect } from "vitest";
import { assignPhotos, photoFor, subjectFor } from "./photoFor";
import { PHOTO_CATALOGUE } from "./photo-catalogue";

/**
 * An eight-product grid where five share one subject.
 *
 * This is the shape of the original regression: under the previous
 * per-product hash, four of five same-subject products landed on the same
 * photograph and the grid read as broken. It was written against the water
 * store GPT-4o generated at the time; it moved to rings when the water pool
 * was pruned down to a single usable photograph, because the property under
 * test is "one subject, no repeats while the pool allows it" and that needs a
 * pool deeper than the group.
 */
const ONE_SUBJECT_GRID = [
  { category: "Rings", imageSeed: "crystal-solitaire" },
  { category: "Rings", imageSeed: "desert-oasis-band" },
  { category: "Rings", imageSeed: "al-amal-eternity" },
  { category: "Rings", imageSeed: "emirates-signet" },
  { category: "Necklaces", imageSeed: "royal-gift-set" },
  { category: "Bracelets", imageSeed: "corporate-prestige-pack" },
  { category: "Necklaces", imageSeed: "luxury-collection" },
  { category: "Rings", imageSeed: "arabesque-blend" },
];

/**
 * The lookup, not the network.
 *
 * Every URL in the catalogue was verified to serve an image when the catalogue
 * was generated; re-checking that here would make the suite depend on a third
 * party being up. What can break silently is the *matching* — a category the
 * generator emits that resolves to nothing, or to the wrong subject — so that
 * is what is tested.
 */
describe("subject matching", () => {
  it.each([
    ["Oud", "oud"],
    ["Perfume", "perfume"],
    ["Rings", "ring"],
    ["Necklaces", "necklace"],
    ["Abayas", "dress"],
    ["Kaftans", "dress"],
    ["Scarves", "scarf"],
    ["Beans", "coffee"],
    ["Still Water", "water"],
    ["Sparkling Water", "water"],
    ["Glass Bottles", "water"],
    ["Cleansers", "skincare"],
    ["Gift Boxes", "gift"],
  ])("maps the generated category %j to %j", (category, subject) => {
    expect(subjectFor(category)).toBe(subject);
  });

  it("no longer claims to have photographs of dates", () => {
    // "date" was removed outright. Every photograph filed under it turned out
    // to be the other sense of the word — a calendar, couples at dinner, a man
    // pouring wine — none of them the fruit, and the last of those is not
    // something to put on an Emirati storefront. A gradient is the honest
    // answer until real date photography is curated.
    expect(subjectFor("Dates")).toBeNull();
    expect(photoFor("Dates", "seed-1")).toBeNull();
  });

  it("returns a gradient rather than crashing on a subject with no photographs", () => {
    // The lookup used a non-null assertion, so pruning a subject to empty
    // turned every storefront selling it into a runtime crash. Pruning the
    // catalogue is routine; crashing on it must not be.
    const grid = [{ category: "Dates", imageSeed: "a" }];
    expect(assignPhotos(grid)).toEqual([null]);
  });

  it("reads the head noun, not the adjective", () => {
    // "Luxury Water Gifts" is a gift; "Glass Bottle Collection" is a bottle.
    expect(subjectFor("Luxury Water Gifts")).toBe("gift");
    expect(subjectFor("Premium Corporate Gifting")).toBe("gift");
  });

  it("returns null rather than something irrelevant", () => {
    // The failure that motivated the catalogue: a live search answered "oud"
    // with a cow. No match must mean the gradient, never a wrong photo.
    expect(subjectFor("Quantum Widgets")).toBeNull();
    expect(photoFor("Quantum Widgets", "seed-1")).toBeNull();
  });

  it("ignores packaging words that describe no subject", () => {
    expect(subjectFor("Premium Collection")).toBeNull();
  });
});

describe("photo selection", () => {
  it("is stable for a product across renders", () => {
    // The grid must not reshuffle between renders or on navigation.
    expect(photoFor("Rings", "lulwa-3")).toBe(photoFor("Rings", "lulwa-3"));
  });

  it("differs between products in the same category", () => {
    const seeds = ["lulwa-0", "lulwa-1", "lulwa-2", "lulwa-3"];
    const chosen = new Set(seeds.map((s) => photoFor("Rings", s)));
    // Eight identical photographs was the first attempt's defining failure.
    expect(chosen.size).toBeGreaterThan(1);
  });

  it("only ever returns a URL from the catalogue", () => {
    const all = new Set(Object.values(PHOTO_CATALOGUE).flat());
    const url = photoFor("Necklaces", "x-7");
    expect(url).not.toBeNull();
    expect(all.has(url!)).toBe(true);
  });
});

describe("assignPhotos — distribution across a grid", () => {
  it("gives every product in one subject a different photograph", () => {
    // The regression: four of five same-subject products were identical.
    const photos = assignPhotos(ONE_SUBJECT_GRID);
    const rings = [0, 1, 2, 3, 7].map((i) => photos[i]);

    expect(new Set(rings).size).toBe(5);
  });

  it("never repeats until a subject's pool is exhausted", () => {
    // More products than photographs: repeats only once there is nothing else
    // to show. The expected count is read from the catalogue rather than
    // written down, so curating the pool does not falsify the test.
    const products = Array.from({ length: 9 }, (_, i) => ({
      category: "Rings",
      imageSeed: `ring-${i}`,
    }));
    const photos = assignPhotos(products);
    const pool = PHOTO_CATALOGUE.ring!.length;

    expect(new Set(photos).size).toBe(Math.min(pool, products.length));
  });

  it("is stable across calls", () => {
    // The grid must not reshuffle between renders.
    expect(assignPhotos(ONE_SUBJECT_GRID)).toEqual(assignPhotos(ONE_SUBJECT_GRID));
  });

  it("gives two stores of the same trade different opening photographs", () => {
    const other = ONE_SUBJECT_GRID.map((p, i) => ({ ...p, imageSeed: `other-${i}` }));
    expect(assignPhotos(ONE_SUBJECT_GRID)[0]).not.toBe(assignPhotos(other)[0]);
  });

  it("returns null for products whose subject is unknown", () => {
    const photos = assignPhotos([
      { category: "Quantum Widgets", imageSeed: "q-1" },
      { category: "Rings", imageSeed: "r-1" },
    ]);
    expect(photos[0]).toBeNull();
    expect(photos[1]).not.toBeNull();
  });

  it("returns one entry per product, in order", () => {
    expect(assignPhotos(ONE_SUBJECT_GRID)).toHaveLength(ONE_SUBJECT_GRID.length);
    expect(assignPhotos([])).toEqual([]);
  });
});

describe("catalogue integrity", () => {
  it("has no empty subject, so no category resolves to nothing", () => {
    const empty = Object.entries(PHOTO_CATALOGUE)
      .filter(([, urls]) => urls.length === 0)
      .map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it("stores absolute https URLs", () => {
    for (const url of Object.values(PHOTO_CATALOGUE).flat()) {
      expect(url).toMatch(/^https:\/\//);
    }
  });
});

describe("Arabic categories resolve to photographs", () => {
  it.each([
    ["العود", "oud"],
    ["عود", "oud"],
    ["العطور", "perfume"],
    ["البخور", "bukhoor"],
    ["الهدايا", "gift"],
    ["المجوهرات", "jewellery"],
    ["القهوة", "coffee"],
  ])("maps %j to %j", (category, subject) => {
    // The normaliser stripped every non-[a-z] character, so an Arabic category
    // reduced to an empty string and every product on an Arabic storefront
    // fell through to the gradient — the storefront looked unfinished in one
    // language and finished in the other.
    expect(subjectFor(category)).toBe(subject);
  });

  it("finds the head noun at the front, where Arabic puts it", () => {
    // English puts it last ("Luxury Water Gifts" is about gifts); Arabic puts
    // it first. Both orders are tried.
    expect(subjectFor("عطور فاخرة")).toBe("perfume");
  });

  it("still reads English head-last", () => {
    expect(subjectFor("Luxury Water Gifts")).toBe("gift");
  });

  it("gives an Arabic grid real photographs rather than gradients", () => {
    const grid = [
      { category: "العود", imageSeed: "a" },
      { category: "العطور", imageSeed: "b" },
      { category: "البخور", imageSeed: "c" },
    ];
    expect(assignPhotos(grid).every((p) => typeof p === "string")).toBe(true);
  });
});
