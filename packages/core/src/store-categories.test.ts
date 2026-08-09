import { describe, it, expect } from "vitest";
import {
  STORE_CATEGORIES,
  STORE_CATEGORY_IDS,
  storeCategoryById,
} from "./store-categories";
import { GenerationInputSchema } from "./schema";

/**
 * The platform categories are a closed set the model may not touch. These tests
 * exist to keep them closed — the failure they guard against is someone adding
 * an eleventh, or the ids drifting away from the schema enum that validates
 * them, either of which quietly turns a fixed taxonomy into a suggestion.
 */
describe("platform categories", () => {
  it("has exactly ten", () => {
    expect(STORE_CATEGORIES).toHaveLength(10);
    expect(STORE_CATEGORY_IDS).toHaveLength(10);
  });

  it("keeps the id list and the definitions in step", () => {
    // Two sources that can disagree is the bug; this is what stops it.
    expect(STORE_CATEGORIES.map((c) => c.id)).toEqual([...STORE_CATEGORY_IDS]);
  });

  it("has unique ids", () => {
    expect(new Set(STORE_CATEGORY_IDS).size).toBe(STORE_CATEGORY_IDS.length);
  });

  it("gives every category what a selection card needs", () => {
    for (const category of STORE_CATEGORIES) {
      expect(category.name.length).toBeGreaterThan(3);
      expect(category.description.length).toBeGreaterThan(10);
      expect(category.icon.length).toBeGreaterThan(0);
      // Three starting points, because an empty textarea asks a merchant to
      // invent the shape of a good prompt before seeing one work.
      expect(category.examples.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("covers the trades the brief names", () => {
    const names = STORE_CATEGORIES.map((c) => c.name).join(" | ");
    for (const trade of [
      "Fashion & Clothing",
      "Beauty & Skincare",
      "Perfume & Fragrance",
      "Food & Beverages",
      "Electronics & Gadgets",
      "Home & Furniture",
      "Jewelry & Accessories",
      "Sports & Fitness",
      "Kids & Toys",
      "Automotive",
    ]) {
      expect(names).toContain(trade);
    }
  });

  it("looks up by id and refuses an unknown one", () => {
    expect(storeCategoryById("beauty")?.name).toBe("Beauty & Skincare");
    // "wellness", "gifts" and "services" were platform categories in an earlier
    // revision of the brief and are not any more; an id that used to be valid
    // must fail like any other unknown one.
    expect(storeCategoryById("wellness")).toBeUndefined();
    expect(storeCategoryById("perfume")).toBeUndefined();
  });
});

describe("generation input — platform category", () => {
  it("accepts one of the ten", () => {
    const result = GenerationInputSchema.safeParse({
      prompt: "Create a luxury perfume store for UAE customers.",
      category: "beauty",
    });
    expect(result.success).toBe(true);
  });

  it("stays optional, so the prompt-only path keeps working", () => {
    const result = GenerationInputSchema.safeParse({
      prompt: "Create a luxury perfume store for UAE customers.",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a category outside the ten", () => {
    // The set is closed on purpose: "perfume" is something a store *sells*, not
    // a Dukkanify category, and allowing it would collapse the two layers.
    const result = GenerationInputSchema.safeParse({
      prompt: "Create a luxury perfume store for UAE customers.",
      category: "perfume",
    });
    expect(result.success).toBe(false);
  });
});

describe("platform categories — Arabic", () => {
  const ARABIC = /[؀-ۿ]/;

  it("gives every category an Arabic name and description", () => {
    // The builder's first screen is ten category cards. Left in English they
    // were sixty-five English words sitting inside a right-to-left Arabic
    // interface — the single largest block of untranslated copy in the app.
    for (const category of STORE_CATEGORIES) {
      expect(ARABIC.test(category.nameAr), `${category.id} name`).toBe(true);
      expect(ARABIC.test(category.descriptionAr), `${category.id} description`).toBe(
        true,
      );
    }
  });

  it("gives every category the same number of prompt seeds in both languages", () => {
    // The seeds fill the prompt box, so an Arabic merchant pressing one should
    // get an Arabic-market store rather than an English sentence.
    for (const category of STORE_CATEGORIES) {
      expect(category.examplesAr).toHaveLength(category.examples.length);
      for (const example of category.examplesAr) {
        expect(ARABIC.test(example), `${category.id} seed`).toBe(true);
      }
    }
  });

  it("keeps the ids and icons language-neutral", () => {
    // Only the wording is translated: the id is a contract value and the icon
    // is a glyph, and translating either would break lookups or the grid.
    for (const category of STORE_CATEGORIES) {
      expect(category.id).toMatch(/^[a-z]+$/);
      expect(ARABIC.test(category.icon)).toBe(false);
    }
  });
});
