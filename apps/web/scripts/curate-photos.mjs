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

async function search(term) {
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(term)}` +
    `&source=stocksnap&license_type=commercial&page_size=${PER_KEYWORD * 2}`;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) return [];
  const body = await res.json();
  return (body.results ?? []).map((r) => r.url).filter(Boolean);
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
  for (const url of candidates) {
    if (kept.length >= PER_KEYWORD) break;
    if (await verify(url)) kept.push(url);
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
