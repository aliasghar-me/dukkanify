"use server";

import { revalidateTag } from "next/cache";

/**
 * Cache invalidation for published storefronts.
 *
 * `/store/[slug]` is fetched with `next: { tags: ["store:<slug>"] }`, and only
 * server-side code can call `revalidateTag` — so without something on this side
 * a published change stayed stale for up to five minutes.
 *
 * ## Why this is the *only* thing here
 *
 * The writes themselves deliberately stay in the browser. A Server Action runs
 * on the Next server, which can only read cookies the browser sent *to the Next
 * origin* — and in the deployed topology (see docs/deployment.md) the web app is
 * on Vercel while the API is on its own host, so the API's session cookie is
 * host-only for the API domain and never reaches Vercel at all. Moving the
 * writes here would have made save, publish and restore permanently
 * unauthenticated in production while still working perfectly in local
 * development, where both run on `localhost` and the cookie is shared.
 *
 * So authentication stays where the credential is (the browser, with
 * `credentials: "include"`), and only the part that *must* be server-side lives
 * here.
 *
 * ## On this being unauthenticated
 *
 * It takes a slug and drops a cache entry. The worst an anonymous caller
 * achieves is forcing a cache miss on a public page that is public anyway — no
 * data is read, written, or revealed. The slug is shape-checked so the tag
 * namespace cannot be escaped, and unknown slugs are a no-op.
 */

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function revalidateStorefront(slug: string): Promise<void> {
  if (!SLUG.test(slug) || slug.length > 60) return;
  revalidateTag(`store:${slug}`);
}
