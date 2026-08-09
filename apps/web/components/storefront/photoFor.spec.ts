import { describe, it, expect } from "vitest";
import { assignPhotos, photoFor, subjectFor } from "./photoFor";
import { PHOTO_CATALOGUE } from "./photo-catalogue";

/**
 * The eight products GPT-4o actually generated for the water-store prompt.
 * Five share the "water" subject, and under the previous per-product hash four
 * of those five landed on the same photograph — a grid of identical bottles.
 */
const WATER_STORE = [
  { category: "Premium Water", imageSeed: "crystal-spring-premium" },
  { category: "Mineral Water", imageSeed: "desert-oasis-mineral" },
  { category: "Alkaline Water", imageSeed: "al-amal-alkaline" },
  { category: "Sparkling Water", imageSeed: "emirates-sparkling" },
  { category: "Luxury Water Gifts", imageSeed: "royal-gift-set" },
  { category: "Corporate Water", imageSeed: "corporate-prestige-pack" },
  { category: "Luxury Water Gifts", imageSeed: "luxury-springs-collection" },
  { category: "Alkaline Water", imageSeed: "arabesque-alkaline-blend" },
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
    ["Dates", "date"],
    ["Cleansers", "skincare"],
    ["Gift Boxes", "gift"],
  ])("maps the generated category %j to %j", (category, subject) => {
    expect(subjectFor(category)).toBe(subject);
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
  it("gives every water product a different photograph", () => {
    // The regression: four of these five were identical. The water pool holds
    // six, so five distinct photographs is achievable and must happen.
    const photos = assignPhotos(WATER_STORE);
    const waterPhotos = [0, 1, 2, 3, 5].map((i) => photos[i]);

    expect(new Set(waterPhotos).size).toBe(5);
  });

  it("never repeats until a subject's pool is exhausted", () => {
    // Nine products, one subject, a pool of six: exactly three repeats, and
    // only because there is nothing else to show.
    const products = Array.from({ length: 9 }, (_, i) => ({
      category: "Mineral Water",
      imageSeed: `bottle-${i}`,
    }));
    const photos = assignPhotos(products);
    const pool = PHOTO_CATALOGUE.water!.length;

    expect(new Set(photos).size).toBe(Math.min(pool, products.length));
  });

  it("is stable across calls", () => {
    // The grid must not reshuffle between renders.
    expect(assignPhotos(WATER_STORE)).toEqual(assignPhotos(WATER_STORE));
  });

  it("gives two stores of the same trade different opening photographs", () => {
    const other = WATER_STORE.map((p, i) => ({ ...p, imageSeed: `other-${i}` }));
    expect(assignPhotos(WATER_STORE)[0]).not.toBe(assignPhotos(other)[0]);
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
    expect(assignPhotos(WATER_STORE)).toHaveLength(WATER_STORE.length);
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
