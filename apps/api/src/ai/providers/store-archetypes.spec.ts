import { describe, it, expect } from "vitest";
import { parseStoreDefinition } from "@dukkanify/core";
import { archetypeFor, STORE_ARCHETYPES } from "./store-archetypes";
import { MockProvider } from "./mock.provider";
import { PromptService } from "../prompt/prompt.service";

/**
 * The offline provider has to answer the trade it was asked about.
 *
 * It previously recognised two words and returned an oud house for everything
 * else, so a merchant describing jewellery, abayas or bottled water got perfume
 * with their own brand name attached — which made the default configuration
 * useless for showing that the product responds to a description at all.
 */
async function generate(prompt: string) {
  const raw = await new MockProvider().complete({
    system: "store architect",
    user: new PromptService().buildUserPrompt({
      prompt,
      locale: "en-AE",
      currency: "AED",
    }),
    json: true,
  });
  const parsed = parseStoreDefinition(JSON.parse(raw));
  if (!parsed.ok)
    throw new Error(`mock produced an invalid store: ${parsed.issues[0]?.message}`);
  return parsed.store;
}

describe("archetype selection", () => {
  it.each([
    ["a luxury jewellery house in Dubai", "jewellery"],
    ["an abaya atelier in Abu Dhabi", "clothing"],
    ["a premium bottled water brand for UAE hotels", "water"],
    ["an Arabic botanical skincare brand", "skincare"],
    ["a premium Emirati dates and gifting brand", "dates"],
    ["a specialty coffee roaster in Dubai", "coffee"],
    ["a luxury oud and perfume house", "perfume"],
  ])("routes %j to the %s archetype", (prompt, expected) => {
    expect(archetypeFor(prompt).id).toBe(expected);
  });

  it("falls back to perfume for a description it cannot place", () => {
    // A default, not a guess: something has to be built, and the catch-all is
    // the trade this product was designed around.
    expect(archetypeFor("a shop for miscellaneous curiosities").id).toBe("perfume");
  });

  it("prefers the more specific trade when a prompt mentions several", () => {
    // "gift" appears in nearly every brief; it must not outrank the actual goods.
    expect(archetypeFor("a jewellery brand with corporate gift boxes").id).toBe(
      "jewellery",
    );
  });
});

describe("generated stores match the trade", () => {
  it("builds a jewellery store, not a perfume one", async () => {
    const store = await generate("a luxury jewellery house in Dubai");

    expect(store.pages[0]!.sections[1]).toMatchObject({ type: "categories" });
    const categories = store.products.map((p) => p.category);
    expect(categories).toContain("Rings");
    expect(categories).not.toContain("Oud");
  });

  it("builds a water store with water prices, not jewellery prices", async () => {
    const water = await generate("a premium bottled water brand for UAE hotels");
    const jewellery = await generate("a luxury jewellery house in Dubai");

    // A trade's price band is part of whether the store reads as real: bottled
    // water at nine hundred dirhams is not a plausible shop.
    expect(Math.min(...water.products.map((p) => p.priceMinor))).toBeLessThan(5000);
    expect(Math.min(...jewellery.products.map((p) => p.priceMinor))).toBeGreaterThan(
      50000,
    );
  });

  it("every archetype produces a store that satisfies the contract", async () => {
    // The mock feeds the same validator as a real vendor. An archetype with a
    // too-long headline or an empty category would fail here rather than in a
    // demo.
    for (const archetype of STORE_ARCHETYPES) {
      const store = await generate(`a shop in the ${archetype.id} trade`);
      expect(store.products).toHaveLength(8);
      expect(store.pages.map((p) => p.type).sort()).toEqual(["about", "contact", "home"]);
    }
  });

  it("still honours an explicitly named brand", async () => {
    const store = await generate("a jewellery store called Lamha");
    expect(store.name).toBe("Lamha");
  });
});
