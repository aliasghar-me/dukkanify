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

/**
 * The same house, in Arabic.
 *
 * The landing page renders one demo storefront, and it used to be this store's
 * English version regardless of the language the visitor had chosen — so an
 * Arabic page carried an English shop as its main image and read as
 * unfinished. A store carries its own language by design, which is exactly why
 * the *choice of store* has to follow the interface.
 *
 * It is also the better argument: a page claiming to build Arabic-first
 * storefronts should be showing one.
 */
export const SHOWCASE_STORE_AR: StoreDefinition = {
  ...SHOWCASE_STORE,
  name: "نور",
  slug: "noor-fragrance-ar",
  description: "عطور مصنوعة يدويًا، من دفء العود وأناقة الورد وروح الجزيرة الحديثة.",
  locale: "ar-AE",
  direction: "rtl",
  theme: {
    ...SHOWCASE_STORE.theme,
    // Playfair has no Arabic glyphs; an Arabic store set in it renders as
    // browser fallback. The same rule the generation pipeline enforces.
    typography: { headingFont: "Cairo", bodyFont: "Tajawal" },
  },
  products: [
    ["عود ملكي", 28900, "العود", "عود كمبودي معتّق مع الزعفران والعنبر الدافئ."],
    ["وردة الصحراء", 24900, "العطور", "ورد طائفي على أرز جاف وفلفل وردي."],
    ["مجلس نوار", 31900, "العود", "عود مدخّن وشاي أسود ولمسة من الجلد."],
    ["ليالي العنبر", 27900, "العطور", "عنبر راتنجي مع حبة الفانيليا والتونكا."],
    ["عود الشمس", 34900, "العود", "افتتاحية حمضية مشرقة على قلب من العود."],
    ["مسك أبيض", 22900, "العطور", "مسك ناعم مع زهر البرتقال ونقاء القطن."],
    ["طقم الهدايا التراثي", 39900, "الهدايا", "ثلاثة عطور مميزة في علبة مصنوعة يدويًا."],
    ["المجموعة الكاملة", 54900, "الهدايا", "كل عطور الدار، مهيأة للإهداء."],
  ].map(([name, priceMinor, category, description], i) => ({
    name: name as string,
    description: description as string,
    priceMinor: priceMinor as number,
    category: category as string,
    imageSeed: `noor-ar-${i}`,
  })),
  pages: [
    {
      type: "home",
      title: "الرئيسية",
      slug: "home",
      sections: [
        {
          type: "hero",
          headline: "اكتشف عبير الخليج",
          subheadline: "عطور مصنوعة يدويًا، من دفء العود وأناقة الورد.",
          ctaLabel: "تصفح المجموعة",
        },
        {
          type: "categories",
          title: "تسوق حسب الفئة",
          categories: ["العود", "العطور", "الهدايا"],
        },
        { type: "products", title: "المجموعة" },
      ],
    },
    {
      type: "about",
      title: "قصتنا",
      slug: "about",
      sections: [
        {
          type: "richText",
          title: "قصتنا",
          body: "بدأت نور في ورشة صغيرة بديرة، تمزج العطور يدويًا لعائلة توارثت هذه الحرفة على مدى ثلاثة أجيال.",
        },
      ],
    },
    {
      type: "contact",
      title: "تواصل معنا",
      slug: "contact",
      sections: [
        {
          type: "contact",
          title: "زر الأتيليه",
          email: "hello@noor.ae",
          phone: "+971 4 555 0110",
          address: "برج الصقر التجاري، شارع الشيخ زايد، دبي",
        },
      ],
    },
  ],
};
