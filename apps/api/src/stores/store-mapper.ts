import { parseStoreDefinition, type StoreDefinition } from "@dukkanify/core";
import { StoreSnapshotInvalidError } from "./stores.errors";

/**
 * Relational rows → `StoreDefinition`.
 *
 * The inverse of what `StoresRepository.save` writes. It exists because a
 * version snapshot is a whole definition: any write that changes only *part* of
 * a store (a single regenerated section, say) still has to record the resulting
 * whole, and the only source for the parts it did not touch is the database.
 *
 * The result is pushed back through `parseStoreDefinition` rather than trusted.
 * `Section.content` is JSONB — validated on the way in, but the rules can move
 * afterwards, and a snapshot that does not satisfy today's contract is one that
 * cannot be restored later. Better to fail the write than to record a version
 * that is already un-restorable.
 */
export interface RelationalStore {
  name: string;
  slug: string;
  description: string;
  locale: string;
  direction: string;
  currency: string;
  theme: unknown;
  products: Array<{
    name: string;
    description: string;
    priceMinor: number;
    category: string;
    imageSeed: string;
    imageUrl: string | null;
  }>;
  pages: Array<{
    type: string;
    title: string;
    slug: string;
    sections: Array<{ content: unknown }>;
  }>;
}

export function toStoreDefinition(
  row: RelationalStore,
  storeId: string,
): StoreDefinition {
  const candidate = {
    name: row.name,
    slug: row.slug,
    description: row.description,
    locale: row.locale,
    direction: row.direction,
    currency: row.currency,
    theme: row.theme,
    products: row.products.map((p) => ({
      name: p.name,
      description: p.description,
      priceMinor: p.priceMinor,
      category: p.category,
      imageSeed: p.imageSeed,
      // Dropped rather than passed through as null: the contract makes it
      // optional, and `undefined` is what "no photograph" means there.
      ...(p.imageUrl ? { imageUrl: p.imageUrl } : {}),
    })),
    pages: row.pages.map((page) => ({
      type: page.type,
      title: page.title,
      slug: page.slug,
      sections: page.sections.map((s) => s.content),
    })),
  };

  const parsed = parseStoreDefinition(candidate);
  if (!parsed.ok) {
    throw new StoreSnapshotInvalidError(
      storeId,
      parsed.issues
        .map((i) => `${i.path.join(".") || "<root>"}: ${i.message}`)
        .join("; "),
    );
  }
  return parsed.store;
}
