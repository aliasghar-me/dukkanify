import { describe, it, expect } from "vitest";
import { photoFor, subjectFor } from "./photoFor";
import { PHOTO_CATALOGUE } from "./photo-catalogue";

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
