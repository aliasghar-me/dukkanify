import { describe, it, expect } from "vitest";
import { parseStoreDefinition, slugify, StoreDefinitionSchema } from "./schema";

/** A minimal valid store used as a baseline the tests mutate. */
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
    products: Array.from({ length: 8 }, (_, i) => ({
      name: `Product ${i + 1}`,
      description: "A refined fragrance.",
      priceMinor: 7900,
      category: "Perfume",
      imageSeed: `seed-${i}`,
    })),
    pages: [
      {
        type: "home",
        title: "Home",
        slug: "home",
        sections: [
          { type: "hero", headline: "Discover Arabian Perfumery", subheadline: "Timeless fragrances.", ctaLabel: "Explore" },
          { type: "products", title: "Featured" },
        ],
      },
      { type: "about", title: "About", slug: "about", sections: [{ type: "richText", title: "About", body: "Our story." }] },
      {
        type: "contact",
        title: "Contact",
        slug: "contact",
        sections: [{ type: "contact", title: "Contact", email: "hi@noor.ae", phone: "+9715000000", address: "Dubai" }],
      },
    ],
  };
}

describe("StoreDefinition contract", () => {
  it("accepts a well-formed store", () => {
    const res = parseStoreDefinition(validStore());
    expect(res.ok).toBe(true);
  });

  it("rejects a store without exactly 8 products", () => {
    const s = validStore();
    s.products = s.products.slice(0, 7);
    const res = parseStoreDefinition(s);
    expect(res.ok).toBe(false);
  });

  it("rejects negative / non-integer prices", () => {
    const s = validStore();
    s.products[0]!.priceMinor = -1;
    expect(parseStoreDefinition(s).ok).toBe(false);
  });

  it("rejects a locale/direction mismatch", () => {
    const s = validStore();
    s.locale = "ar-AE"; // should now require rtl
    const res = parseStoreDefinition(s);
    expect(res.ok).toBe(false);
  });

  it("rejects a home page missing a hero", () => {
    const s = validStore();
    s.pages[0]!.sections = [{ type: "products", title: "Featured" } as never];
    expect(parseStoreDefinition(s).ok).toBe(false);
  });

  it("rejects unknown section types (no arbitrary shapes)", () => {
    const s = validStore();
    (s.pages[0]!.sections as unknown[]).push({ type: "iframe", src: "evil" });
    expect(StoreDefinitionSchema.safeParse(s).success).toBe(false);
  });
});

describe("slugify", () => {
  it("produces url-safe slugs", () => {
    expect(slugify("Noor Perfumes — UAE!")).toBe("noor-perfumes-uae");
  });
  it("never returns empty", () => {
    expect(slugify("!!!")).toBe("store");
  });
});
