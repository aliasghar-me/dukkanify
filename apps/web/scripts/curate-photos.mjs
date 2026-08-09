/**
 * Builds the storefront photo catalogue.
 *
 * Runs at development time, never at runtime: it queries Openverse for curated
 * StockSnap photography, verifies every URL actually returns an image, and
 * writes a typed module into the repo. The app then ships fixed CDN URLs with
 * no API dependency, no key, and no chance of a search returning a cow.
 */
import { writeFileSync } from "node:fs";

const UA = { "User-Agent": "dukkanify-dev/1.0" };
const PER_KEYWORD = 6;
// Wider net, because relevance filtering now rejects most of what comes back.
const FETCH_MULTIPLIER = 8;

// Keys are the nouns a generated category reduces to. Values are the search
// terms — sometimes broader than the key, because the key is what a merchant
// calls it and the search term is what photographers tag it.
const KEYWORDS = {
  perfume: "perfume bottle",
  oud: "incense",
  bukhoor: "smoke incense",
  gift: "gift box",
  jewellery: "jewelry",
  ring: "ring jewelry",
  necklace: "necklace",
  bracelet: "bracelet jewelry",
  watch: "wristwatch",
  clothing: "clothing rack",
  dress: "dress fashion",
  scarf: "scarf textile",
  bag: "handbag",
  coffee: "coffee beans",
  tea: "tea cup",
  date: "dates",
  chocolate: "chocolate",
  honey: "honey",
  spice: "spices",
  skincare: "skincare",
  soap: "soap",
  candle: "candle",
  water: "water bottle",
  ceramic: "pottery",
  leather: "leather",
  flower: "flowers bouquet",
};

/**
 * Subjects a storefront in this market must never show, whatever the query
 * matched. Alcohol and swimwear are not a taste question for an Emirati brand —
 * they are wrong — and seasonal Western imagery dates a store instantly.
 *
 * This exists because verifying that a URL returned *an image* is not the same
 * as verifying it returned *the right image*. A search for "water bottle"
 * matched anything tagged `bottle`, which included champagne, a beach party and
 * a laptop, and all three reached a rendered storefront.
 */
const DENY = new Set([
  "alcohol",
  "alcoholic",
  "beer",
  "wine",
  "champagne",
  "cocktail",
  "whisky",
  "vodka",
  "bar",
  "pub",
  "party",
  "bathingsuit",
  "bikini",
  "swimsuit",
  "beach",
  "lingerie",
  "nude",
  "christmas",
  "xmas",
  "santa",
  "easter",
  "halloween",
  "computer",
  "laptop",
  "keyboard",
  "office",
  "pork",
  "bacon",
  "ham",
]);

/** The image has to be *about* the subject, not merely adjacent to it. */
function isRelevant(result, key, term) {
  // Whole words, not substrings: matching `ham` inside "hamper" or `bar`
  // inside "barista" would reject perfectly good photographs, and a denylist
  // that quietly discards the right images is its own kind of failure.
  const words = new Set(
    [result.title ?? "", ...(result.tags ?? []).map((t) => t.name ?? "")]
      .join(" ")
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter(Boolean),
  );

  if ([...DENY].some((bad) => words.has(bad))) return false;

  const haystack = [...words].join(" ");

  // Any word of the search term appearing in the metadata is enough; requiring
  // all of them rejects good photographs over word order.
  return term
    .toLowerCase()
    .split(/\s+/)
    .concat(key)
    .some((word) => word.length > 2 && haystack.includes(word));
}

async function search(term) {
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(term)}` +
    `&source=stocksnap&license_type=commercial&page_size=${PER_KEYWORD * FETCH_MULTIPLIER}`;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) return [];
  const body = await res.json();
  return body.results ?? [];
}

/** A URL only earns a place if it actually serves an image right now. */
async function verify(url) {
  try {
    const res = await fetch(url, { method: "HEAD", headers: UA });
    return res.ok && (res.headers.get("content-type") ?? "").startsWith("image/");
  } catch {
    return false;
  }
}

const catalogue = {};
for (const [key, term] of Object.entries(KEYWORDS)) {
  const candidates = await search(term);
  const kept = [];
  for (const result of candidates) {
    if (kept.length >= PER_KEYWORD) break;
    if (!result.url || !isRelevant(result, key, term)) continue;
    if (await verify(result.url)) kept.push(result.url);
  }
  catalogue[key] = kept;
  console.log(`${key.padEnd(12)} ${kept.length}/${PER_KEYWORD}`);
}

const missing = Object.entries(catalogue).filter(([, v]) => v.length === 0);
if (missing.length) console.log("EMPTY:", missing.map(([k]) => k).join(", "));

const file = `/**
 * Verified storefront photography, by subject.
 *
 * Generated at development time and committed, never fetched at runtime. The
 * URLs are curated StockSnap photographs found through Openverse under a
 * commercial licence, and every one was confirmed to return an image when this
 * file was written.
 *
 * Why baked in rather than searched live: a keyword search against a general
 * photo index returns whatever amateurs tagged, which put a cow on a luxury
 * fragrance storefront during an earlier attempt. Curating once, verifying, and
 * committing the result makes the storefront deterministic, offline-friendly in
 * tests, free of an API key, and immune to a search engine's bad day.
 *
 * Regenerate with scripts/curate-photos.mjs when subjects are added.
 */
export const PHOTO_CATALOGUE: Record<string, readonly string[]> = ${JSON.stringify(catalogue, null, 2)};
`;

writeFileSync(process.argv[2], file);
console.log("\nwrote", process.argv[2]);
