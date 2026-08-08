import { describe, it, expect } from "vitest";
import { parseStoreDefinition } from "@dukkanify/core";
import type { SectionDef } from "@dukkanify/core";
import { toStoreDefinition } from "./mapStore";

/**
 * The relational payload the API returns for one store. Deliberately built to
 * satisfy the contract — eight products, three pages, a home page carrying both
 * a hero and a products section — so the round-trip assertion below means
 * something.
 */
function apiStore() {
  return {
    name: "Noor Perfumes",
    slug: "noor-perfumes",
    description: "A luxury oud and perfume house for the UAE.",
    locale: "ar-AE" as const,
    direction: "rtl" as const,
    currency: "AED" as const,
    theme: {
      palette: {
        primary: "#3B2A20",
        secondary: "#C8A24B",
        background: "#F7F1E8",
        foreground: "#241A14",
        accent: "#8C6A3F",
      },
      typography: { headingFont: "Cairo" as const, bodyFont: "Tajawal" as const },
      radius: "md" as const,
    },
    products: Array.from({ length: 8 }, (_, i) => ({
      name: `عطر رقم ${i + 1}`,
      description: "مزيج دافئ من العود.",
      priceMinor: 7900 + i * 100,
      category: "Perfume",
      imageSeed: `attar-${i + 1}`,
    })),
    pages: [
      {
        type: "home" as const,
        title: "الرئيسية",
        slug: "home",
        sections: [
          {
            id: "section-hero",
            content: {
              type: "hero",
              headline: "عطور الصحراء",
              subheadline: "عود وبخور من الإمارات.",
              ctaLabel: "تسوق الآن",
            } satisfies SectionDef,
          },
          {
            id: "section-products",
            content: { type: "products", title: "منتجاتنا" } satisfies SectionDef,
          },
        ],
      },
      {
        type: "about" as const,
        title: "من نحن",
        slug: "about",
        sections: [
          {
            id: "section-about",
            content: {
              type: "richText",
              title: "قصتنا",
              body: "تأسست في دبي.",
            } satisfies SectionDef,
          },
        ],
      },
      {
        type: "contact" as const,
        title: "اتصل بنا",
        slug: "contact",
        sections: [
          {
            id: "section-contact",
            content: {
              type: "contact",
              title: "تواصل معنا",
              email: "hello@noor.ae",
              phone: "+971 4 000 0000",
              address: "برج الصقر، دبي",
            } satisfies SectionDef,
          },
        ],
      },
    ],
  };
}

describe("toStoreDefinition", () => {
  it("produces something that satisfies the contract", () => {
    const definition = toStoreDefinition(apiStore());

    // The point of the mapper: a persisted store re-enters the system through
    // the same schema the AI's output had to pass. If the round trip produced
    // something invalid, the builder could save a store it could never reload.
    const parsed = parseStoreDefinition(definition);
    expect(parsed.ok).toBe(true);
  });

  it("keeps sections in page order and unwraps their content", () => {
    const definition = toStoreDefinition(apiStore());

    expect(definition.pages.map((p) => p.type)).toEqual(["home", "about", "contact"]);
    expect(definition.pages[0]!.sections.map((s) => s.type)).toEqual([
      "hero",
      "products",
    ]);
  });

  it("drops persistence identity, which the contract does not carry", () => {
    const definition = toStoreDefinition(apiStore());

    // Section ids are a database concern. Letting one leak into the definition
    // would put it in every version snapshot and in the AI's prompts.
    expect(definition.pages[0]!.sections[0]).not.toHaveProperty("id");
  });

  it("preserves prices as integer minor units", () => {
    const definition = toStoreDefinition(apiStore());

    // A float here would fail schema validation on the next save — after the
    // merchant had already done the work.
    for (const product of definition.products) {
      expect(Number.isInteger(product.priceMinor)).toBe(true);
    }
    expect(definition.products[0]!.priceMinor).toBe(7900);
  });

  it("carries locale and direction through unchanged", () => {
    const definition = toStoreDefinition(apiStore());

    // These drive `dir` and `lang` on the storefront root; losing them renders
    // an Arabic store left-to-right.
    expect(definition.locale).toBe("ar-AE");
    expect(definition.direction).toBe("rtl");
  });
});
