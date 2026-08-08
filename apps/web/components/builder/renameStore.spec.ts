import { describe, expect, it } from "vitest";
import type { StoreDefinition } from "@dukkanify/core";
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
    const { store, count } = renameThroughout(storeNamed("Noor"), "Noor", "Zahra");

    expect(store.products[0]!.name).toBe("Zahra Oud No.1");
    expect(store.products[0]!.description).toBe("A signature Zahra blend.");
    expect(store.pages[1]!.title).toBe("About Zahra");
    expect(store.description).toBe("Zahra sells Arabian perfumery.");
    const hero = store.pages[0]!.sections[0]!;
    expect(hero.type === "hero" && hero.headline).toBe("Welcome to Zahra");
    // 8 names + 8 descriptions + page title + description + headline + body
    expect(count).toBe(20);
  });

  it("leaves contact details alone", () => {
    // A real address that happens to contain the old name still reaches the
    // merchant; silently rewriting it sends customers into a void.
    const { store } = renameThroughout(storeNamed("Noor"), "Noor", "Zahra");
    const contact = store.pages[2]!.sections[0]!;
    expect(contact.type === "contact" && contact.email).toBe("hello@noor.ae");
  });

  it("leaves the slug and image seeds alone", () => {
    // The slug is the public URL, and the seeds are identifiers — changing
    // either is a decision, not a side effect of renaming.
    const { store } = renameThroughout(storeNamed("Noor"), "Noor", "Zahra");
    expect(store.slug).toBe("noor");
    expect(store.products[0]!.imageSeed).toBe("noor-0");
  });

  it("matches whole words only, so it cannot corrupt longer words", () => {
    const base = storeNamed("Oud");
    base.products[0]!.description = "Contains Oudh and Ouds, but also Oud.";

    const { store } = renameThroughout(base, "Oud", "Amber");

    expect(store.products[0]!.description).toBe(
      "Contains Oudh and Ouds, but also Amber.",
    );
  });

  it("is case-insensitive, because generated copy varies", () => {
    const base = storeNamed("Noor");
    base.description = "noor and NOOR and Noor.";

    const { store } = renameThroughout(base, "Noor", "Zahra");

    expect(store.description).toBe("Zahra and Zahra and Zahra.");
  });

  it("treats a name with regex metacharacters as literal text", () => {
    const base = storeNamed("A+B");
    base.description = "A+B is the shop. AB is not.";

    const { store } = renameThroughout(base, "A+B", "C");

    expect(store.description).toBe("C is the shop. AB is not.");
  });

  it("returns the original object when nothing matches", () => {
    const base = storeNamed("Noor");
    const { store, count } = renameThroughout(base, "Absent", "Zahra");

    expect(count).toBe(0);
    expect(store).toBe(base);
  });

  it("ignores an empty or whitespace-only name", () => {
    const base = storeNamed("Noor");
    expect(renameThroughout(base, "   ", "Zahra").count).toBe(0);
  });

  it("counts without mutating", () => {
    const base = storeNamed("Noor");
    expect(countOccurrences(base, "Noor")).toBe(20);
    expect(base.products[0]!.name).toBe("Noor Oud No.1");
  });
});
