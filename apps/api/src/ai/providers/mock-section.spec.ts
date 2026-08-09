import { describe, it, expect } from "vitest";
import { SectionSchema, type SectionDef } from "@dukkanify/core";
import { MockProvider } from "./mock.provider";
import { AiGenerationService } from "../ai-generation.service";
import { PromptService } from "../prompt/prompt.service";
import { ImageSearchService } from "../images/image-search.service";
import { MetricsService } from "../../common/observability/metrics.service";

/**
 * Regression cover for a defect found by running the app, not by reading it.
 *
 * `MockProvider` returned a whole StoreDefinition for every request, including
 * the section-revision prompt. `parseSection` then rejected it on the missing
 * discriminator, both attempts failed, and section regeneration answered 422 —
 * meaning the feature was completely unusable under `AI_PROVIDER=mock`, which
 * is the documented default for local development, CI and demos.
 *
 * Nothing caught it because every existing test of the section path supplies
 * its own stub provider, and every existing test of MockProvider asks it for a
 * store. The gap was the pairing, so that is what is tested here.
 */
function heroSection(): SectionDef {
  return {
    type: "hero",
    headline: "Discover the Art of Arabian Perfumery",
    subheadline: "Oud, bukhoor and attar, blended in the Emirates.",
    ctaLabel: "Shop now",
  };
}

/** Image search stubbed out: this suite is about section revision, not photos. */
const noImages = {
  async findForProducts(products: ReadonlyArray<{ category: string }>) {
    return products.map(() => null);
  },
} as unknown as ImageSearchService;

function service() {
  return new AiGenerationService(
    new MockProvider(),
    new PromptService(),
    new MetricsService(),
    noImages,
  );
}

describe("MockProvider — section revision", () => {
  it("returns a section, not a store, when asked to revise one", async () => {
    const prompts = new PromptService();
    const raw = await new MockProvider().complete({
      system: prompts.buildSectionSystemPrompt({
        ctx: { locale: "en-AE", direction: "ltr", currency: "AED", market: "UAE" },
        storeName: "Noor",
        storeDescription: "A luxury oud house.",
        sectionType: "hero",
      }),
      user: prompts.buildSectionUserPrompt({ current: heroSection() }),
      json: true,
    });

    // The exact failure: a StoreDefinition has no `type`, so the discriminated
    // union rejects it and the caller sees "Invalid discriminator value".
    const parsed = SectionSchema.safeParse(JSON.parse(raw));
    expect(parsed.success).toBe(true);
  });

  it("still returns a whole store for the store prompt", async () => {
    const prompts = new PromptService();
    const raw = await new MockProvider().complete({
      system: "you are the store architect",
      user: prompts.buildUserPrompt({
        prompt: "A luxury oud and perfume house",
        locale: "en-AE",
        currency: "AED",
      }),
      json: true,
    });

    const store = JSON.parse(raw) as { products?: unknown[] };
    expect(store.products).toHaveLength(8);
  });
});

describe("AiGenerationService.regenerateSection — against the real mock", () => {
  it("produces a valid hero of the same type", async () => {
    const section = await service().regenerateSection({
      current: heroSection(),
      storeName: "Noor",
      storeDescription: "A luxury oud house.",
      locale: "en-AE",
      currency: "AED",
    });

    expect(section.type).toBe("hero");
    expect(SectionSchema.safeParse(section).success).toBe(true);
  });

  it("actually changes the copy, so a caller can tell it ran", async () => {
    const before = heroSection();
    const after = await service().regenerateSection({
      current: before,
      storeName: "Noor",
      storeDescription: "A luxury oud house.",
      locale: "en-AE",
      currency: "AED",
    });

    expect(after).not.toEqual(before);
  });

  it.each(["categories", "products", "richText", "contact", "testimonials"] as const)(
    "handles a %s section without falling back to a store",
    async (type) => {
      const sections: Record<string, SectionDef> = {
        categories: {
          type: "categories",
          title: "Shop by",
          categories: ["Oud", "Perfume", "Gifts"],
        },
        products: { type: "products", title: "Our range" },
        richText: { type: "richText", title: "Our story", body: "Founded in Dubai." },
        contact: {
          type: "contact",
          title: "Talk to us",
          email: "hello@noor.ae",
          phone: "+971 4 000 0000",
          address: "Dubai",
        },
        testimonials: {
          type: "testimonials",
          title: "Kind words",
          items: [{ author: "Layla", quote: "Beautiful scent." }],
        },
      };

      const result = await service().regenerateSection({
        current: sections[type]!,
        storeName: "Noor",
        storeDescription: "A luxury oud house.",
        locale: "en-AE",
        currency: "AED",
      });

      expect(result.type).toBe(type);
    },
  );
});
