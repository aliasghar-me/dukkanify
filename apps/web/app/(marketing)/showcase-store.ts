import type { StoreDefinition } from "@dukkanify/core";

/**
 * The store the landing page shows, typed as a real `StoreDefinition`.
 *
 * The page's claim is that a sentence becomes a shop. Asserting that in copy is
 * weaker than showing it, so the hero renders this through the same
 * `StoreRenderer` the builder preview and the public storefront use — not a
 * screenshot, not a mockup, the actual component. If the renderer breaks, the
 * marketing page breaks with it, which is the correct incentive.
 *
 * It is typed rather than loose data so it cannot drift from the contract: a
 * schema change that would invalidate this store is a compile error here.
 *
 * The content is merchandising, not lorem — eight named fragrances at plausible
 * Gulf retail prices, because irregular, believable copy is what makes an
 * interface look real. Prices are integer fils: AED 289.00 is 28900.
 */
export const SHOWCASE_STORE: StoreDefinition = {
  name: "NOOR",
  slug: "noor-fragrance",
  description:
    "Handcrafted fragrances inspired by the warmth of oud, the elegance of rose, and the spirit of modern Arabia.",
  locale: "en-AE",
  direction: "ltr",
  currency: "AED",
  theme: {
    palette: {
      primary: "#7A5C2E",
      secondary: "#2A2118",
      background: "#FBF8F3",
      foreground: "#1C160F",
      accent: "#B08D46",
    },
    typography: { headingFont: "Playfair Display", bodyFont: "Lato" },
    radius: "sm",
  },
  products: [
    ["Royal Oud", 28900, "Oud", "Aged Cambodian oud with saffron and warm amber."],
    ["Desert Rose", 24900, "Perfume", "Taif rose over dry cedar and pink pepper."],
    ["Majlis Noir", 31900, "Oud", "Smoked oud, black tea and a trace of leather."],
    ["Amber Nights", 27900, "Perfume", "Resinous amber, vanilla bean and tonka."],
    ["Oud Al Shams", 34900, "Oud", "Bright citrus opening over a deep oud heart."],
    ["White Musk", 22900, "Perfume", "Soft musk with orange blossom and clean cotton."],
    [
      "Heritage Gift Set",
      39900,
      "Gifts",
      "Three signature attars in a hand-finished box.",
    ],
    ["Signature Collection", 54900, "Gifts", "The full house, presented for gifting."],
  ].map(([name, priceMinor, category, description], i) => ({
    name: name as string,
    description: description as string,
    priceMinor: priceMinor as number,
    category: category as string,
    imageSeed: `noor-${i}`,
  })),
  pages: [
    {
      type: "home",
      title: "Home",
      slug: "home",
      sections: [
        {
          type: "hero",
          headline: "Discover the Essence of the Gulf",
          subheadline:
            "Handcrafted fragrances inspired by the warmth of oud and the elegance of rose.",
          ctaLabel: "Explore Collection",
        },
        {
          type: "categories",
          title: "Shop by category",
          categories: ["Oud", "Perfume", "Bukhoor", "Gifts"],
        },
        { type: "products", title: "The Collection" },
      ],
    },
    {
      type: "about",
      title: "Our Story",
      slug: "about",
      sections: [
        {
          type: "richText",
          title: "Our Story",
          body: "NOOR began in a small Deira workshop, blending attars by hand for a family that had done so for three generations.",
        },
      ],
    },
    {
      type: "contact",
      title: "Contact",
      slug: "contact",
      sections: [
        {
          type: "contact",
          title: "Visit the atelier",
          email: "hello@noor.ae",
          phone: "+971 4 555 0110",
          address: "Al Saqr Business Tower, Sheikh Zayed Road, Dubai",
        },
      ],
    },
  ],
};
