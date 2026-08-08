import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { fetchPublishedStore } from "@/lib/publishedStore";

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
 *
 * `linkBase` turns the nav into real links, so About and Contact resolve to
 * `[slug]/[page]` instead of being decorative text.
 */
export default async function StorefrontPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await fetchPublishedStore(slug);
  if (!store) notFound();

  return <StoreRenderer store={store} linkBase={`/store/${encodeURIComponent(slug)}`} />;
}
