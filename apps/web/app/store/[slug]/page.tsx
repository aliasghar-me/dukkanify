import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { toStoreDefinition } from "@/lib/mapStore";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/**
 * Fetches a published store, or null for anything else.
 *
 * A 404 is a normal outcome here (unpublished, renamed, or never existed), so
 * it must not throw — it returns null and the page calls `notFound()`. Anything
 * *other* than a 404 does throw, because a 500 or a connection failure is a real
 * problem and should surface in the error boundary rather than be laundered
 * into "this store doesn't exist".
 */
async function fetchPublishedStore(slug: string) {
  const res = await fetch(`${API}/store/public/${encodeURIComponent(slug)}`, {
    // Published storefronts are read far more than they are written, so they are
    // cached and explicitly revalidated. `store:<slug>` is the tag the API's
    // publish path invalidates; the 5-minute floor bounds staleness if a
    // revalidation is ever missed.
    next: { revalidate: 300, tags: [`store:${slug}`] },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Storefront fetch failed with status ${res.status}`);
  }
  return toStoreDefinition(await res.json());
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = await fetchPublishedStore(slug).catch(() => null);
  if (!store) return { title: "Store not found · Dukkanify" };

  return {
    title: `${store.name} · Dukkanify`,
    description: store.description,
    openGraph: {
      title: store.name,
      description: store.description,
      locale: store.locale,
      type: "website",
    },
    // A merchant's storefront is theirs to index; the builder is not.
    robots: { index: true, follow: true },
  };
}

/**
 * Public storefront by slug. Server component: fetch the published store, map it
 * back to a StoreDefinition, and render it with the same renderer used in the
 * builder preview — one renderer, two surfaces.
 */
export default async function StorefrontPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await fetchPublishedStore(slug);
  if (!store) notFound();

  return <StoreRenderer store={store} />;
}
