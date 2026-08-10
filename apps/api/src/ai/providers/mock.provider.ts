import { Injectable, Logger } from "@nestjs/common";
import {
  slugify,
  SectionSchema,
  CULTURAL_CATEGORIES,
  type LocalizedText,
  type SectionDef,
  type StoreDefinition,
} from "@dukkanify/core";
import type { AiCompletionRequest, AiProvider } from "./ai-provider.interface";

/**
 * Deterministic provider used when AI_PROVIDER=mock (no API key required).
 * It returns a valid StoreDefinition derived from the prompt so that local
 * dev, CI and demos work offline and never spend tokens. Because it emits the
 * SAME contract as the real providers, it exercises the full validation +
 * persistence pipeline identically.
 */
@Injectable()
export class MockProvider implements AiProvider {
  readonly name = "mock";
  private readonly logger = new Logger(MockProvider.name);

  async complete(req: AiCompletionRequest): Promise<string> {
    this.logger.debug("Serving deterministic mock completion");

    // The mock must answer the question it was asked. There are two prompts in
    // this system — a whole store, and one section in place — and returning a
    // store to the section path fails validation on the missing discriminator,
    // which made section regeneration impossible under AI_PROVIDER=mock: the
    // documented default for local dev, CI and demos.
    const current = this.sectionFrom(req.user);
    if (current) return JSON.stringify(reviseSection(current));

    const isArabic = /ar-AE|arabic|عرب/i.test(req.user);
    const store = this.buildStore(this.brandFrom(req.user), isArabic);
    return JSON.stringify(store);
  }

  /**
   * The section a revision prompt is asking about, or null for a store prompt.
   *
   * Read from the section embedded in the user prompt rather than from wording
   * in the system prompt: the JSON is the part that has to be there for the
   * request to make sense at all, so keying off it keeps the mock working if
   * the prompt's prose is reworded.
   */
  private sectionFrom(user: string): SectionDef | null {
    const start = user.indexOf("{");
    const end = user.lastIndexOf("}");
    if (start === -1 || end <= start) return null;

    try {
      const parsed = SectionSchema.safeParse(JSON.parse(user.slice(start, end + 1)));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  /**
   * The merchant's brand if they named one, otherwise a neutral placeholder.
   *
   * Deliberately not inferred from the trade. Keyword branching on the prompt
   * is the thing this product exists to replace: a lookup table answering
   * "jewellery" with a jewellery store is a template chooser wearing an AI
   * costume, and it made the keyless path look far more capable than it is.
   * The mock is a fixture for running without a key; the model interprets.
   */
  private brandFrom(prompt: string): string {
    const named = prompt.match(/(?:store|shop|brand)\s+(?:called|named)\s+([A-Za-z]+)/i);
    return named?.[1] ?? "Dukkan";
  }

  private buildStore(brand: string, isArabic: boolean): StoreDefinition {
    const categories = [...CULTURAL_CATEGORIES].slice(0, 4);
    const products = Array.from({ length: 8 }, (_, i) => {
      const category = categories[i % categories.length] ?? categories[0]!;
      const noun = category;
      return {
        // Two passes over the same nouns, so the second half reads as a
        // continuation of a range rather than a duplicate of the first.
        name: isArabic ? `${noun} ${i + 1}` : `${noun} No.${i + 1}`,
        description: isArabic
          ? "تركيبة فاخرة مستوحاة من التراث الإماراتي."
          : `A considered ${category.toLowerCase().replace(/s$/, "")} from ${brand}.`,
        // Priced in the band its trade actually sells in: bottled water and
        // fine jewellery cannot share one formula.
        priceMinor: 5000 + i * 2500,
        category,
        imageSeed: `${slugify(brand)}-${i}`,
      };
    });

    return {
      name: brand,
      slug: slugify(brand),
      description: isArabic
        ? "متجر تجريبي أنشئ بدون مزود ذكاء اصطناعي."
        : "A placeholder store, generated without an AI provider configured.",
      locale: isArabic ? "ar-AE" : "en-AE",
      direction: isArabic ? "rtl" : "ltr",
      currency: "AED",
      theme: {
        palette: {
          primary: "#C8A24B",
          secondary: "#14110F",
          background: "#FBF7F0",
          foreground: "#1A1712",
          accent: "#8A6D3B",
        },
        typography: {
          headingFont: isArabic ? "Tajawal" : "Playfair Display",
          bodyFont: isArabic ? "Cairo" : "Inter",
        },
        radius: "md",
      },
      products,
      pages: [
        {
          type: "home",
          title: isArabic ? "الرئيسية" : "Home",
          slug: "home",
          sections: [
            {
              type: "hero",
              headline: isArabic ? "متجرك التجريبي" : "Your placeholder store",
              subheadline: isArabic
                ? "اضبط مزود ذكاء اصطناعي لتوليد متجر حقيقي."
                : "Configure an AI provider to generate a real store.",
              ctaLabel: isArabic ? "تصفح" : "Browse",
            },
            {
              type: "categories",
              title: isArabic ? "التصنيفات" : "Shop by Category",
              categories,
            },
            {
              type: "products",
              title: isArabic ? "المجموعة المميزة" : "Featured Collection",
            },
          ],
        },
        {
          type: "about",
          title: isArabic ? "من نحن" : "About Us",
          slug: "about",
          sections: [
            {
              type: "richText",
              title: isArabic ? "قصتنا" : "Our Story",
              body: isArabic
                ? "وُلدت علامتنا في قلب الإمارات، حيث يلتقي التراث بالفخامة."
                : "Born in the heart of the Emirates, where heritage meets luxury.",
            },
          ],
        },
        {
          type: "contact",
          title: isArabic ? "اتصل بنا" : "Contact Us",
          slug: "contact",
          sections: [
            {
              type: "contact",
              title: isArabic ? "تواصل معنا" : "Get in Touch",
              email: `hello@${slugify(brand)}.ae`,
              phone: "+971 4 000 0000",
              address: isArabic
                ? "دبي، الإمارات العربية المتحدة"
                : "Dubai, United Arab Emirates",
            },
          ],
        },
      ],
    };
  }
}

/**
 * A deterministically "rewritten" section of the same type.
 *
 * The type is preserved because that is the contract the section path enforces,
 * and every rewritten string stays inside the schema's length bounds — a mock
 * that emits invalid output would make the repair path look broken rather than
 * the mock. The text visibly changes so a caller can tell a revision happened.
 */
function reviseSection(section: SectionDef): SectionDef {
  switch (section.type) {
    case "hero":
      return {
        ...section,
        headline: revise(section.headline, 120),
        subheadline: revise(section.subheadline, 240),
      };
    case "categories":
    case "products":
      return { ...section, title: revise(section.title, 80) };
    case "richText":
      return {
        ...section,
        title: revise(section.title, 80),
        body: revise(section.body, 2000),
      };
    case "contact":
      return { ...section, title: revise(section.title, 80) };
    case "testimonials":
      return {
        ...section,
        title: revise(section.title, 80),
        items: section.items.map((t) => ({ ...t, quote: revise(t.quote, 300) })),
      };
    default: {
      // Exhaustive: a new variant in the contract is a compile error here, so
      // the mock cannot silently stop covering a section type.
      const exhaustive: never = section;
      return exhaustive;
    }
  }
}

/**
 * Prefixes a marker without breaching the field's maximum length.
 *
 * Revises every language a field carries rather than collapsing the pair to
 * one: a mock that quietly dropped the Arabic half would turn a bilingual
 * store into a single-language one on the first section regeneration, which is
 * precisely the bug the offline path is supposed to make visible.
 */
function revise(text: LocalizedText, max: number): LocalizedText {
  if (typeof text === "string") return reviseOne(text, max);
  return { en: reviseOne(text.en, max), ar: reviseOne(text.ar, max) };
}

function reviseOne(text: string, max: number): string {
  const revised = `Refined — ${text}`;
  return revised.length <= max ? revised : revised.slice(0, max);
}
