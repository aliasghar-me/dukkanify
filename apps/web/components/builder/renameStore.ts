import type { SectionDef, StoreDefinition } from "@dukkanify/core";

/**
 * Propagates a store rename into the copy that mentions the old name.
 *
 * The storefront renders `store.name` in exactly two places — the header and
 * the footer — and both update the instant you edit the field. Everywhere else
 * the name is *baked into generated text* at generation time: a product called
 * "Noor Oud No.1", an about paragraph opening "Noor was founded…". Those are
 * their own fields, so renaming the store legitimately cannot touch them, and
 * the storefront ends up half-renamed.
 *
 * Rather than rewrite them silently on every keystroke, this is offered as an
 * explicit action: the editor counts the occurrences, names the number, and
 * applies them as one undo step.
 *
 * ## What is deliberately not rewritten
 *
 * - `slug` — the public URL. Changing it breaks every existing link, and the
 *   API de-duplicates slugs on save, so it is a decision, not a side effect.
 * - `contact.email` and `phone` — a real address that happens to contain the
 *   old name is still the address that reaches the merchant. Silently editing
 *   it would send customers into a void.
 * - `imageSeed` — an identifier, not prose. Changing it reshuffles every
 *   product image for no reason a merchant asked for.
 */

/** Whole-word, case-insensitive, and safe against regex metacharacters. */
function matcher(name: string): RegExp {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "gi");
}

function replaceIn(value: string, pattern: RegExp, to: string): string {
  return value.replace(pattern, to);
}

function countIn(value: string, pattern: RegExp): number {
  return value.match(pattern)?.length ?? 0;
}

/** The prose fields of a section — everything a human reads as copy. */
function proseFields(section: SectionDef): string[] {
  switch (section.type) {
    case "hero":
      return ["headline", "subheadline", "ctaLabel"];
    case "categories":
    case "products":
      return ["title"];
    case "richText":
      return ["title", "body"];
    case "contact":
      // `title` only — email, phone and address are contact details, not copy.
      return ["title"];
    case "testimonials":
      return ["title"];
    default: {
      const exhaustive: never = section;
      return exhaustive;
    }
  }
}

type Result = { store: StoreDefinition; count: number };

/**
 * Returns the store with `from` replaced by `to` throughout its copy, and how
 * many occurrences changed. A count of zero means nothing needs doing, and the
 * original object is returned unchanged so React can skip the re-render.
 */
export function renameThroughout(
  store: StoreDefinition,
  from: string,
  to: string,
): Result {
  const trimmed = from.trim();
  if (trimmed.length === 0) return { store, count: 0 };

  const pattern = matcher(trimmed);
  let count = 0;

  const products = store.products.map((product) => {
    count += countIn(product.name, pattern) + countIn(product.description, pattern);
    return {
      ...product,
      name: replaceIn(product.name, pattern, to),
      description: replaceIn(product.description, pattern, to),
    };
  });

  const pages = store.pages.map((page) => ({
    ...page,
    // Page titles are navigation labels ("About Noor"), so they count as copy.
    title: (() => {
      count += countIn(page.title, pattern);
      return replaceIn(page.title, pattern, to);
    })(),
    sections: page.sections.map((section) => {
      const next = { ...section } as Record<string, unknown>;

      for (const field of proseFields(section)) {
        const value = next[field];
        if (typeof value === "string") {
          count += countIn(value, pattern);
          next[field] = replaceIn(value, pattern, to);
        }
      }

      if (section.type === "testimonials") {
        next.items = section.items.map((item) => {
          count += countIn(item.quote, pattern) + countIn(item.author, pattern);
          return {
            ...item,
            quote: replaceIn(item.quote, pattern, to),
            author: replaceIn(item.author, pattern, to),
          };
        });
      }

      return next as unknown as SectionDef;
    }),
  }));

  count += countIn(store.description, pattern);

  if (count === 0) return { store, count: 0 };

  return {
    store: {
      ...store,
      description: replaceIn(store.description, pattern, to),
      products,
      pages,
    },
    count,
  };
}

/**
 * How many occurrences a rename would change, without performing it.
 * Replacing a name with itself is a no-op, so the count comes for free.
 */
export function countOccurrences(store: StoreDefinition, name: string): number {
  return renameThroughout(store, name, name).count;
}
