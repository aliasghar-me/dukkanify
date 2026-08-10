import type {
  StoreDefinition,
  SectionDef,
  PageDef,
  LocalizedText,
} from "@dukkanify/core";

/**
 * Reconstruct a StoreDefinition from the relational API payload so the same
 * renderer can display a persisted store. Section config was stored verbatim as
 * validated JSON, so it maps straight back onto SectionDef.
 */
/**
 * These fields are `LocalizedText`, not `string`.
 *
 * They were declared as `string` and that declaration became a lie the moment
 * the columns went bilingual: the values arriving over the wire were `{en, ar}`
 * objects while TypeScript believed they were strings, so nothing failed to
 * compile and React would have rendered "[object Object]" into a storefront.
 * A type that describes the payload wrongly is worse than no type at all — it
 * spends the compiler's trust without earning it.
 */
interface ApiStore {
  name: LocalizedText;
  slug: string;
  description: LocalizedText;
  locale: StoreDefinition["locale"];
  direction: StoreDefinition["direction"];
  currency: StoreDefinition["currency"];
  theme: StoreDefinition["theme"];
  products: Array<{
    name: LocalizedText;
    description: LocalizedText;
    priceMinor: number;
    category: LocalizedText;
    imageSeed: string;
    imageUrl?: string | null;
  }>;
  pages: Array<{
    type: PageDef["type"];
    title: LocalizedText;
    slug: string;
    sections: Array<{ content: SectionDef }>;
  }>;
}

export function toStoreDefinition(api: ApiStore): StoreDefinition {
  return {
    name: api.name,
    slug: api.slug,
    description: api.description,
    locale: api.locale,
    direction: api.direction,
    currency: api.currency,
    theme: api.theme,
    products: api.products.map((p) => ({
      name: p.name,
      description: p.description,
      priceMinor: p.priceMinor,
      category: p.category,
      imageSeed: p.imageSeed,
      ...(p.imageUrl ? { imageUrl: p.imageUrl } : {}),
    })),
    pages: api.pages.map((page) => ({
      type: page.type,
      title: page.title,
      slug: page.slug,
      sections: page.sections.map((s) => s.content),
    })),
  };
}
