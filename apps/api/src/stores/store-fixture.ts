import type { SectionDef } from "@dukkanify/core";

/**
 * A relational store that satisfies the contract, for tests.
 *
 * Lives in its own file because both the mapper suite and the regeneration
 * suite need one, and a store that is *valid* is not a two-line literal — eight
 * products, three pages, and a home page carrying both a hero and a products
 * section are all schema requirements.
 */
export function relationalStore(
  overrides: {
    heroSectionId?: string;
    sections?: Array<{ id: string; content: SectionDef }>;
  } = {},
) {
  const heroId = overrides.heroSectionId ?? "section-hero";

  const homeSections = overrides.sections ?? [
    {
      id: heroId,
      content: {
        type: "hero",
        headline: "Scents of the desert",
        subheadline: "Oud, bukhoor and attar, blended in the Emirates.",
        ctaLabel: "Shop now",
      } satisfies SectionDef,
    },
    { id: "section-products", content: { type: "products", title: "Our range" } },
  ];

  return {
    id: "store-1",
    ownerId: "user-a",
    name: "Noor Perfumes",
    slug: "noor-perfumes",
    description: "A luxury oud and perfume house for the UAE.",
    locale: "en-AE",
    direction: "ltr",
    currency: "AED",
    status: "draft",
    updatedAt: new Date("2026-08-08T09:00:00.000Z"),
    theme: {
      palette: {
        primary: "#3B2A20",
        secondary: "#C8A24B",
        background: "#F7F1E8",
        foreground: "#241A14",
        accent: "#8C6A3F",
      },
      typography: { headingFont: "Playfair Display", bodyFont: "Inter" },
      radius: "md",
    },
    products: Array.from({ length: 8 }, (_, i) => ({
      name: `Attar No. ${i + 1}`,
      description: "A warm, resinous blend with a long dry-down.",
      priceMinor: 7900 + i * 100,
      category: "Perfume",
      imageSeed: `attar-${i + 1}`,
    })),
    pages: [
      { type: "home", title: "Home", slug: "home", sections: homeSections },
      {
        type: "about",
        title: "About",
        slug: "about",
        sections: [
          {
            id: "section-about",
            content: {
              type: "richText",
              title: "Our story",
              body: "Founded in Dubai.",
            } satisfies SectionDef,
          },
        ],
      },
      {
        type: "contact",
        title: "Contact",
        slug: "contact",
        sections: [
          {
            id: "section-contact",
            content: {
              type: "contact",
              title: "Talk to us",
              email: "hello@noor.ae",
              phone: "+971 4 000 0000",
              address: "Al Saqr Business Tower, Dubai",
            } satisfies SectionDef,
          },
        ],
      },
    ],
  };
}
