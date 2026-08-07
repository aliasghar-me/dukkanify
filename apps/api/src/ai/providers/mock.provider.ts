import { Injectable, Logger } from "@nestjs/common";
import { slugify, type StoreDefinition, CULTURAL_CATEGORIES } from "@dukkanify/core";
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
    const isArabic = /ar-AE|arabic|عرب/i.test(req.user);
    const brand = this.brandFrom(req.user);
    const store = this.buildStore(brand, isArabic);
    return JSON.stringify(store);
  }

  private brandFrom(prompt: string): string {
    const m = prompt.match(/(?:store|shop|brand)\s+(?:called|named)\s+([A-Za-z]+)/i);
    if (m?.[1]) return m[1];
    if (/perfume|oud|fragrance|عطر/i.test(prompt)) return "Noor";
    if (/coffee|قهوة/i.test(prompt)) return "Qahwa";
    return "Dukkan";
  }

  private buildStore(brand: string, isArabic: boolean): StoreDefinition {
    const categories = ["Oud", "Perfume", "Bukhoor", "Gifts"];
    const products = Array.from({ length: 8 }, (_, i) => {
      const category = CULTURAL_CATEGORIES[i % 4] ?? "Perfume";
      return {
        name: isArabic ? `${category} ${i + 1}` : `${brand} ${category} No.${i + 1}`,
        description: isArabic
          ? "تركيبة فاخرة مستوحاة من التراث الإماراتي."
          : "A refined composition inspired by Emirati heritage.",
        priceMinor: (i + 3) * 5000,
        category,
        imageSeed: `${slugify(brand)}-${i}`,
      };
    });

    return {
      name: brand,
      slug: slugify(brand),
      description: isArabic
        ? "روائح خالدة مستوحاة من تراث الإمارات."
        : "Timeless fragrances inspired by the heritage of the Emirates.",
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
              headline: isArabic
                ? "اكتشف فن العطور العربية"
                : "Discover the Art of Arabian Perfumery",
              subheadline: isArabic
                ? "روائح خالدة مستوحاة من تراث الإمارات."
                : "Timeless fragrances inspired by the heritage of the Emirates.",
              ctaLabel: isArabic ? "تسوّق الآن" : "Explore Collection",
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
