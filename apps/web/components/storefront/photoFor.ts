import { PHOTO_CATALOGUE } from "./photo-catalogue";

/**
 * Picks a real photograph for a product.
 *
 * The catalogue is keyed by plain subject nouns. A generated category is
 * merchant language — "Luxury Gift Sets", "Glass Bottle Collection", "Oud" —
 * so it has to be reduced to a subject before it can be looked up.
 *
 * Returns null when nothing matches, which is a real outcome rather than a
 * failure: the caller falls back to the deterministic gradient, and a store
 * selling something nobody photographed gets a clean placeholder instead of an
 * irrelevant stock image. That is the lesson from the first attempt, where a
 * live keyword search answered "oud" with a cow.
 */

/** Words that describe packaging or prestige, never the subject itself. */
const FILLER = new Set([
  "premium",
  "luxury",
  "signature",
  "collection",
  "corporate",
  "exclusive",
  "classic",
  "set",
  "sets",
  "box",
  "boxes",
  "our",
  "the",
  "and",
  "for",
]);

/** Merchant vocabulary → catalogue subject. */
const SYNONYMS: Record<string, string> = {
  fragrance: "perfume",
  fragrances: "perfume",
  attar: "perfume",
  // Arabic synonyms. Written without the definite article where possible,
  // since subjectFor also tries each word with "ال" stripped.
  عود: "oud",
  عطر: "perfume",
  عطور: "perfume",
  بخور: "bukhoor",
  هدايا: "gift",
  هدية: "gift",
  مجوهرات: "jewellery",
  ذهب: "jewellery",
  خواتم: "ring",
  خاتم: "ring",
  قلادة: "necklace",
  عقد: "necklace",
  أساور: "bracelet",
  ساعات: "watch",
  حقائب: "bag",
  عباية: "dress",
  عبايات: "dress",
  فساتين: "dress",
  ملابس: "clothing",
  أوشحة: "scarf",
  قهوة: "coffee",
  شاي: "tea",
  شوكولاتة: "chocolate",
  عسل: "honey",
  توابل: "spice",
  بشرة: "skincare",
  عناية: "skincare",
  صابون: "soap",
  شموع: "candle",
  زهور: "flower",
  ورود: "flower",
  جلد: "leather",
  فخار: "ceramic",
  cologne: "perfume",
  agarwood: "oud",
  incense: "bukhoor",
  jewelry: "jewellery",
  jewellery: "jewellery",
  gold: "jewellery",
  earring: "necklace",
  earrings: "necklace",
  pendant: "necklace",
  abaya: "dress",
  abayas: "dress",
  kaftan: "dress",
  kaftans: "dress",
  clothes: "clothing",
  apparel: "clothing",
  fashion: "clothing",
  hijab: "scarf",
  shawl: "scarf",
  handbag: "bag",
  purse: "bag",
  bean: "coffee",
  beans: "coffee",
  espresso: "coffee",
  qahwa: "coffee",
  sparkling: "water",
  still: "water",
  mineral: "water",
  alkaline: "water",
  bottle: "water",
  cosmetics: "skincare",
  serum: "skincare",
  cream: "skincare",
  oil: "skincare",
  oils: "skincare",
  cleanser: "skincare",
  mask: "skincare",
  masks: "skincare",
  gifts: "gift",
  gifting: "gift",
  hamper: "gift",
  pottery: "ceramic",
  ceramics: "ceramic",
  candles: "candle",
  flowers: "flower",
  bouquet: "flower",
  watches: "watch",
  rings: "ring",
  necklaces: "necklace",
  bracelets: "bracelet",
  scarves: "scarf",
  bags: "bag",
  soaps: "soap",
  spices: "spice",
  teas: "tea",
};

/** Strip filler, singularise crudely, and resolve to a catalogue subject. */
export function subjectFor(category: string): string | null {
  const words = category
    .toLowerCase()
    // Arabic is kept, not stripped. The class was [^a-z\s], so an Arabic
    // category reduced to an empty string and every product on an Arabic
    // storefront fell through to the gradient.
    .replace(/[^a-z\u0600-\u06FF\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !FILLER.has(w));

  // Last word first, then first word: English puts the head noun at the end
  // ("Luxury Water Gifts" is about gifts), Arabic puts it at the front
  // ("عطور فاخرة" is about perfume). Trying both costs nothing and neither
  // order is right for both languages.
  for (const word of [...[...words].reverse(), ...words]) {
    for (const form of arabicForms(word)) {
      const resolved = SYNONYMS[form] ?? form;
      if (PHOTO_CATALOGUE[resolved]?.length) return resolved;

      const singular = resolved.replace(/s$/, "");
      const viaSingular = SYNONYMS[singular] ?? singular;
      if (PHOTO_CATALOGUE[viaSingular]?.length) return viaSingular;
    }
  }
  return null;
}

/** A word, plus the same word without its Arabic definite article. */
function arabicForms(word: string): string[] {
  return word.startsWith("\u0627\u0644") && word.length > 4
    ? [word, word.slice(2)]
    : [word];
}

/**
 * FNV-1a. The previous hash reduced modulo a prime at every step and then
 * modulo the pool size, which destroyed the distribution: five water products
 * landed on the same photograph four times over. This mixes properly.
 */
function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (const c of seed) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * A stable photo URL for one product, or null.
 *
 * Prefer `assignPhotos` when rendering a whole grid — hashing each product
 * independently cannot guarantee that two products in the same category get
 * different photographs, and a grid of repeats is the thing that reads as
 * broken. This exists for the single-product case.
 */
export function photoFor(category: string, seed: string): string | null {
  const subject = subjectFor(category);
  if (!subject) return null;

  const photos = PHOTO_CATALOGUE[subject];
  if (!photos || photos.length === 0) return null;
  return photos[hash(seed) % photos.length] ?? null;
}

/**
 * Photographs for a whole product grid, one per product.
 *
 * Assigning across the list rather than per product is what makes repeats
 * impossible until a subject's pool is genuinely exhausted: products are
 * grouped by subject and walked through that subject's photos in order. Eight
 * products drawing on a pool of six will repeat twice — unavoidable — but they
 * will never repeat four times because a hash happened to collide.
 *
 * The starting offset comes from the first seed in each group, so two different
 * stores selling the same thing do not open with an identical photograph, and a
 * given store is identical on every render.
 */
export function assignPhotos(
  products: readonly { category: string; imageSeed: string }[],
): (string | null)[] {
  const bySubject = new Map<string, number[]>();

  products.forEach((product, index) => {
    const subject = subjectFor(product.category);
    if (!subject) return;
    const group = bySubject.get(subject) ?? [];
    group.push(index);
    bySubject.set(subject, group);
  });

  const assigned: (string | null)[] = products.map(() => null);

  for (const [subject, indices] of bySubject) {
    // Not asserted non-null: pruning the catalogue is a routine edit, and the
    // assertion turned "this subject has no usable photographs" into a crash
    // on every storefront that sold one. Absent means gradient, which is what
    // the fallback exists for.
    const photos = PHOTO_CATALOGUE[subject];
    if (!photos || photos.length === 0) continue;
    const first = products[indices[0]!]!;
    const offset = hash(first.imageSeed);

    indices.forEach((productIndex, position) => {
      assigned[productIndex] = photos[(offset + position) % photos.length] ?? null;
    });
  }

  return assigned;
}
