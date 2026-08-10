import { describe, it, expect } from "vitest";
import {
  AA_BODY_CONTRAST,
  AA_LARGE_CONTRAST,
  contrastRatio,
  type GenerationInput,
  type StoreDefinition,
} from "@dukkanify/core";
import { AiGenerationService } from "./ai-generation.service";
import { PromptService } from "./prompt/prompt.service";
import { ImageSearchService } from "./images/image-search.service";
import { MetricsService } from "../common/observability/metrics.service";
import type { AiProvider } from "./providers/ai-provider.interface";

/**
 * Colour must not cost a merchant their store.
 *
 * The contract rejects an unreadable palette, and a rejected store spends the
 * single repair pass; a second miss throws the generation away entirely. Two of
 * three real production stores failed that check, so without deterministic
 * correction this is the common path rather than an edge case.
 *
 * These tests assert the expensive thing — that the model is NOT re-prompted —
 * as well as the cheap thing, because a correction that still burned a round
 * trip would pass a contrast assertion and miss the point.
 */

const noImages = {
  async findForProducts(products: ReadonlyArray<unknown>) {
    return products.map(() => null);
  },
} as unknown as ImageSearchService;

const INPUT: GenerationInput = {
  prompt: "Create a luxury perfume store for UAE customers.",
  locale: "en-AE",
  currency: "AED",
};

function storeWithPalette(palette: Record<string, string>): StoreDefinition {
  return {
    name: "Noor",
    slug: "noor",
    description: "Arabian perfumery inspired by the Emirates.",
    locale: "en-AE",
    direction: "ltr",
    currency: "AED",
    theme: {
      palette,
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
          {
            type: "hero",
            headline: "Discover Arabian Perfumery",
            subheadline: "Timeless fragrances.",
            ctaLabel: "Explore",
          },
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
            email: "hi@noor.ae",
            phone: "+9715000000",
            address: "Dubai",
          },
        ],
      },
    ],
  } as unknown as StoreDefinition;
}

function countingProvider(...responses: string[]): AiProvider & { calls: number } {
  let index = 0;
  return {
    name: "counting",
    get calls() {
      return index;
    },
    async complete() {
      const next = responses[index++];
      if (next === undefined) throw new Error("provider called more times than scripted");
      return next;
    },
  } as AiProvider & { calls: number };
}

function makeService(provider: AiProvider) {
  return new AiGenerationService(
    provider,
    new PromptService(),
    new MetricsService(),
    noImages,
  );
}

describe("palette correction in the generation pipeline", () => {
  it("rescues the white-on-near-white palette without a repair round trip", async () => {
    // The exact palette that shipped to production and rendered invisible.
    const provider = countingProvider(
      JSON.stringify(
        storeWithPalette({
          primary: "#C8A24B",
          secondary: "#1B1B1B",
          background: "#EFEDED",
          foreground: "#FFFFFF",
          accent: "#8A6D3B",
        }),
      ),
    );

    const store = await makeService(provider).generate(INPUT);

    expect(
      contrastRatio(store.theme.palette.foreground, store.theme.palette.background),
    ).toBeGreaterThanOrEqual(AA_BODY_CONTRAST);
    // The point of doing this before validation: one call, not two.
    expect(provider.calls).toBe(1);
  });

  it("rescues an accent that misses the large-text floor", async () => {
    const provider = countingProvider(
      JSON.stringify(
        storeWithPalette({
          primary: "#C8A24B",
          secondary: "#1B1B1B",
          background: "#ffffff",
          foreground: "#111111",
          accent: "#d8a47f",
        }),
      ),
    );

    const store = await makeService(provider).generate(INPUT);

    expect(
      contrastRatio(store.theme.palette.accent, store.theme.palette.background),
    ).toBeGreaterThanOrEqual(AA_LARGE_CONTRAST);
    expect(provider.calls).toBe(1);
  });

  it("leaves a palette that already passes exactly as the model wrote it", async () => {
    // Correction must not drift a good palette. A merchant regenerating a
    // section should not watch their colours creep.
    const palette = {
      primary: "#C8A24B",
      secondary: "#1B1B1B",
      background: "#FFFFFF",
      foreground: "#111111",
      accent: "#8A6D3B",
    };
    const provider = countingProvider(JSON.stringify(storeWithPalette(palette)));

    const store = await makeService(provider).generate(INPUT);

    expect(store.theme.palette).toEqual(palette);
    expect(provider.calls).toBe(1);
  });

  it("keeps the brand hue — the peach stays a peach", async () => {
    const provider = countingProvider(
      JSON.stringify(
        storeWithPalette({
          primary: "#C8A24B",
          secondary: "#1B1B1B",
          background: "#ffffff",
          foreground: "#111111",
          accent: "#d8a47f",
        }),
      ),
    );

    const store = await makeService(provider).generate(INPUT);
    const accent = store.theme.palette.accent.replace("#", "");
    const r = parseInt(accent.slice(0, 2), 16);
    const g = parseInt(accent.slice(2, 4), 16);
    const b = parseInt(accent.slice(4, 6), 16);

    // Still a warm colour: red dominant, blue lowest. A corrector that reached
    // for grey or black would break this even while passing the ratio check.
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });

  it("passes a malformed theme through to the validator untouched", async () => {
    // Half-repairing broken input would hide a real defect behind a colour fix.
    // "red" is not a hex colour, so this must fail validation, not be corrected.
    const provider = countingProvider(
      JSON.stringify(
        storeWithPalette({
          primary: "#C8A24B",
          secondary: "#1B1B1B",
          background: "#ffffff",
          foreground: "red",
          accent: "#8A6D3B",
        }),
      ),
      // The repair attempt, which also fails — proving it reached validation.
      "not json either",
    );

    await expect(makeService(provider).generate(INPUT)).rejects.toThrow();
    expect(provider.calls).toBe(2);
  });
});
