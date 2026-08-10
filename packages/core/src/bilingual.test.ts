import { describe, it, expect } from "vitest";
import { parseStoreDefinition } from "./schema";
import { pick, t } from "./localized";

/**
 * The contract's bilingual behaviour.
 *
 * Kept apart from schema.test.ts deliberately: these exercise one property —
 * that a field may carry two languages and that the rules hold in each of them
 * independently — and the interesting cases are the asymmetric ones, where a
 * store is correct in English and broken in Arabic.
 */

/** A minimal valid store. Single-language, which must stay valid forever. */
function validStore() {
  return {
    name: "Noor",
    slug: "noor",
    description: "Arabian perfumery inspired by the Emirates.",
    locale: "en-AE",
    direction: "ltr",
    currency: "AED",
    theme: {
      palette: {
        primary: "#C8A24B",
        secondary: "#1B1B1B",
        background: "#FFFFFF",
        foreground: "#111111",
        accent: "#8A6D3B",
      },
      typography: { headingFont: "Playfair Display", bodyFont: "Inter" },
      radius: "md",
    },
    // Spread across the three categories the home page lists, because a listed
    // category nothing is filed under is itself a validation failure.
    products: Array.from({ length: 8 }, (_, i) => ({
      name: `Product ${i + 1}`,
      description: "A refined fragrance.",
      priceMinor: 7900,
      category: ["Perfume", "Oud", "Gifts"][i % 3],
      imageSeed: `seed-${i}`,
    })),
    pages: [
      {
        type: "home",
        title: "Home",
        slug: "home",
        sections: [
          {
            type: "hero",
            headline: "Discover Arabian Perfumery",
            subheadline: "Timeless fragrances.",
            ctaLabel: "Explore",
          },
          { type: "categories", title: "Shop", categories: ["Perfume", "Oud", "Gifts"] },
          { type: "products", title: "Featured" },
        ],
      },
      {
        type: "about",
        title: "About",
        slug: "about",
        sections: [{ type: "richText", title: "About", body: "Our story." }],
      },
      {
        type: "contact",
        title: "Contact",
        slug: "contact",
        sections: [
          {
            type: "contact",
            title: "Contact",
            email: "hello@noor.ae",
            phone: "+971 4 000 0000",
            address: "Dubai, UAE",
          },
        ],
      },
    ],
  } as unknown as Record<string, unknown>;
}

/** Spreads the eight products across the three listed categories. */
function shelved(store: Record<string, unknown>, categories: unknown[]) {
  const products = store.products as Array<Record<string, unknown>>;
  products.forEach((p, i) => {
    p.category = categories[i % categories.length];
  });
  return store;
}

describe("the contract accepts both a plain string and a language pair", () => {
  it("still accepts a wholly single-language store", () => {
    // Every store generated before bilingual support is this shape, and the
    // production rows migrated to JSONB are literally JSON strings. If this
    // ever fails, existing stores have stopped loading.
    const parsed = parseStoreDefinition(validStore());
    expect(parsed.ok).toBe(true);
  });

  it("accepts pairs, and preserves both halves through parsing", () => {
    const store = validStore();
    store.name = { en: "Noor", ar: "نور" };

    const parsed = parseStoreDefinition(store);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(t(parsed.store.name, "en")).toBe("Noor");
    expect(t(parsed.store.name, "ar")).toBe("نور");
  });

  it("applies the length limit to each language, not just the first", () => {
    // A 120-character cap that held only for English would be no cap at all —
    // the Arabic half reaches exactly the same headline slot.
    const store = validStore();
    const pages = store.pages as Array<Record<string, unknown>>;
    const sections = pages[0]!.sections as Array<Record<string, unknown>>;
    sections[0]!.headline = { en: "Fine", ar: "ب".repeat(121) };

    expect(parseStoreDefinition(store).ok).toBe(false);
  });

  it("rejects a half-filled pair", () => {
    // `{en}` with no `ar` is neither a string nor a pair. Accepting it would
    // put `undefined` where a renderer expects text.
    const store = validStore();
    store.name = { en: "Noor" };

    expect(parseStoreDefinition(store).ok).toBe(false);
  });
});

describe("the dead-category rule holds in each language separately", () => {
  it("accepts a bilingual store whose categories agree in both languages", () => {
    const categories = [
      { en: "Perfume", ar: "عطور" },
      { en: "Oud", ar: "عود" },
      { en: "Gifts", ar: "هدايا" },
    ];
    const store = shelved(validStore(), categories);
    const pages = store.pages as Array<Record<string, unknown>>;
    const sections = pages[0]!.sections as Array<Record<string, unknown>>;
    sections[1]!.categories = categories;

    const parsed = parseStoreDefinition(store);
    expect(parsed.ok).toBe(true);
  });

  it("rejects a store that is correct in English and dead in Arabic", () => {
    // The case a store-wide check cannot see: every English name matches, so
    // the English storefront browses fine, while the Arabic shopper clicks
    // "هدايا" and finds an empty shelf.
    const productCategories = [
      { en: "Perfume", ar: "عطور" },
      { en: "Oud", ar: "عود" },
      { en: "Gifts", ar: "هدايا" },
    ];
    const store = shelved(validStore(), productCategories);
    const pages = store.pages as Array<Record<string, unknown>>;
    const sections = pages[0]!.sections as Array<Record<string, unknown>>;
    sections[1]!.categories = [
      { en: "Perfume", ar: "عطور" },
      { en: "Oud", ar: "عود" },
      // Same English, different Arabic — a dead link in one language only.
      { en: "Gifts", ar: "الهدايا الفاخرة" },
    ];

    const parsed = parseStoreDefinition(store);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.issues.some((i) => i.message.includes("in ar"))).toBe(true);
  });
});

describe("resolution helpers", () => {
  it("falls back to the language that exists rather than rendering nothing", () => {
    // A half-translated store should show the sentence it has. This is what
    // keeps migrated single-language production rows rendering.
    expect(t("only one", "ar")).toBe("only one");
    expect(t({ en: "English", ar: "" }, "ar")).toBe("English");
  });

  it("pick and t agree, since the schema's checks depend on it", () => {
    const value = { en: "Oud", ar: "عود" };
    expect(pick(value, "ar")).toBe(t(value, "ar"));
  });
});
