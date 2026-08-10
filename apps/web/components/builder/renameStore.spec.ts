import { describe, expect, it } from "vitest";
import { t, type StoreDefinition } from "@dukkanify/core";
import { countOccurrences, renameThroughout } from "./renameStore";

/** A store shaped like real generator output: the name baked into the copy. */
function storeNamed(name: string): StoreDefinition {
  return {
    name,
    slug: name.toLowerCase(),
    description: `${name} sells Arabian perfumery.`,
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
      name: `${name} Oud No.${i + 1}`,
      description: `A signature ${name} blend.`,
      priceMinor: 7900,
      category: "Oud",
      imageSeed: `${name.toLowerCase()}-${i}`,
    })),
    pages: [
      {
        type: "home",
        title: "Home",
        slug: "home",
        sections: [
          {
            type: "hero",
            headline: `Welcome to ${name}`,
            subheadline: "Timeless fragrances.",
            ctaLabel: "Explore",
          },
          { type: "products", title: "Featured" },
        ],
      },
      {
        type: "about",
        title: `About ${name}`,
        slug: "about",
        sections: [
          { type: "richText", title: "Our story", body: `${name} began in Dubai.` },
        ],
      },
      {
        type: "contact",
        title: "Contact",
        slug: "contact",
        sections: [
          {
            type: "contact",
            title: "Reach us",
            email: "hello@noor.ae",
            phone: "+971 4 000 0000",
            address: "Dubai",
          },
        ],
      },
    ],
  } as StoreDefinition;
}

describe("renameThroughout", () => {
  it("renames the copy the storefront actually shows", () => {
    const { store, count } = renameThroughout(storeNamed("Noor"), "Noor", "Zahra", "en");

    expect(t(store.products[0]!.name, "en")).toBe("Zahra Oud No.1");
    expect(t(store.products[0]!.description, "en")).toBe("A signature Zahra blend.");
    expect(t(store.pages[1]!.title, "en")).toBe("About Zahra");
    expect(t(store.description, "en")).toBe("Zahra sells Arabian perfumery.");
    const hero = store.pages[0]!.sections[0]!;
    expect(hero.type === "hero" && t(hero.headline, "en")).toBe("Welcome to Zahra");
    // 8 names + 8 descriptions + page title + description + headline + body
    expect(count).toBe(20);
  });

  it("leaves contact details alone", () => {
    // A real address that happens to contain the old name still reaches the
    // merchant; silently rewriting it sends customers into a void.
    const { store } = renameThroughout(storeNamed("Noor"), "Noor", "Zahra", "en");
    const contact = store.pages[2]!.sections[0]!;
    expect(contact.type === "contact" && contact.email).toBe("hello@noor.ae");
  });

  it("leaves the slug and image seeds alone", () => {
    // The slug is the public URL, and the seeds are identifiers — changing
    // either is a decision, not a side effect of renaming.
    const { store } = renameThroughout(storeNamed("Noor"), "Noor", "Zahra", "en");
    expect(store.slug).toBe("noor");
    expect(store.products[0]!.imageSeed).toBe("noor-0");
  });

  it("matches whole words only, so it cannot corrupt longer words", () => {
    const base = storeNamed("Oud");
    base.products[0]!.description = "Contains Oudh and Ouds, but also Oud.";

    const { store } = renameThroughout(base, "Oud", "Amber", "en");

    expect(t(store.products[0]!.description, "en")).toBe(
      "Contains Oudh and Ouds, but also Amber.",
    );
  });

  it("is case-insensitive, because generated copy varies", () => {
    const base = storeNamed("Noor");
    base.description = "noor and NOOR and Noor.";

    const { store } = renameThroughout(base, "Noor", "Zahra", "en");

    expect(t(store.description, "en")).toBe("Zahra and Zahra and Zahra.");
  });

  it("treats a name with regex metacharacters as literal text", () => {
    const base = storeNamed("A+B");
    base.description = "A+B is the shop. AB is not.";

    const { store } = renameThroughout(base, "A+B", "C", "en");

    expect(t(store.description, "en")).toBe("C is the shop. AB is not.");
  });

  it("returns the original object when nothing matches", () => {
    const base = storeNamed("Noor");
    const { store, count } = renameThroughout(base, "Absent", "Zahra", "en");

    expect(count).toBe(0);
    expect(store).toBe(base);
  });

  it("ignores an empty or whitespace-only name", () => {
    const base = storeNamed("Noor");
    expect(renameThroughout(base, "   ", "Zahra", "en").count).toBe(0);
  });

  it("counts without mutating", () => {
    const base = storeNamed("Noor");
    expect(countOccurrences(base, "Noor", "en")).toBe(20);
    expect(t(base.products[0]!.name, "en")).toBe("Noor Oud No.1");
  });

  it("renames one language and leaves the other untouched", () => {
    // The whole point of renaming per language. Rewriting both halves from an
    // English search term would replace Arabic copy with English text, which is
    // how a bilingual store quietly becomes a monolingual one.
    const base = storeNamed("Noor");
    base.products[0]!.name = { en: "Noor Oud No.1", ar: "نور عود رقم ١" };

    const { store } = renameThroughout(base, "Noor", "Zahra", "en");

    expect(t(store.products[0]!.name, "en")).toBe("Zahra Oud No.1");
    expect(t(store.products[0]!.name, "ar")).toBe("نور عود رقم ١");
  });

  it("counts only the language being renamed", () => {
    // An Arabic rename must not be inflated by English matches it will not make.
    const base = storeNamed("Noor");
    expect(countOccurrences(base, "Noor", "ar")).toBe(20);

    base.description = { en: "Noor sells perfume.", ar: "متجر عطور." };
    // "Noor" no longer appears in the Arabic half, so that one stops counting.
    expect(countOccurrences(base, "Noor", "ar")).toBe(19);
    expect(countOccurrences(base, "Noor", "en")).toBe(20);
  });
});
