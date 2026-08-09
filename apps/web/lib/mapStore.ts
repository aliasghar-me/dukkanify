import type { StoreDefinition, SectionDef, PageDef } from "@dukkanify/core";

/**
 * Reconstruct a StoreDefinition from the relational API payload so the same
 * renderer can display a persisted store. Section config was stored verbatim as
 * validated JSON, so it maps straight back onto SectionDef.
 */
interface ApiStore {
  name: string;
  slug: string;
  description: string;
  locale: StoreDefinition["locale"];
  direction: StoreDefinition["direction"];
  currency: StoreDefinition["currency"];
  theme: StoreDefinition["theme"];
  products: Array<{
    name: string;
    description: string;
    priceMinor: number;
    category: string;
    imageSeed: string;
    imageUrl?: string | null;
  }>;
  pages: Array<{
    type: PageDef["type"];
    title: string;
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
