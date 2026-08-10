import type { Metadata } from "next";
import { languageOf, t } from "@dukkanify/core";
import { notFound } from "next/navigation";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { fetchPublishedStore } from "@/lib/publishedStore";

type RouteParams = { slug: string; page: string };

/**
 * An inner storefront page — About, Contact, or any other page the model
 * generated. The store is fetched exactly as the root does (same cache tag), and
 * the page is resolved by its own slug.
 *
 * A page slug that doesn't exist on this store is a 404 rather than a silent
 * fallback to home: a wrong URL should say so, not quietly serve something else.
 */
async function resolve({ slug, page }: RouteParams) {
  const store = await fetchPublishedStore(slug);
  if (!store) return null;
  const target = store.pages.find((p) => p.slug === page);
  if (!target) return null;
  return { store, page: target };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const resolved = await resolve(await params).catch(() => null);
  if (!resolved) return { title: "Page not found · Dukkanify" };

  const { store, page } = resolved;
  // The store's own language, matching the storefront this titles.
  const language = languageOf(store.locale);
  const heading = `${t(page.title, language)} · ${t(store.name, language)}`;
  const description = t(store.description, language);

  return {
    title: heading,
    description,
    openGraph: {
      title: heading,
      description,
      locale: store.locale,
      type: "website",
    },
    robots: { index: true, follow: true },
  };
}

export default async function StorefrontInnerPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { slug, page } = await params;
  const resolved = await resolve({ slug, page });
  if (!resolved) notFound();

  return (
    <StoreRenderer
      store={resolved.store}
      pageSlug={resolved.page.slug}
      linkBase={`/store/${encodeURIComponent(slug)}`}
    />
  );
}
