import { notFound } from "next/navigation";
import { StoreRenderer } from "@/components/storefront/StoreRenderer";
import { toStoreDefinition } from "@/lib/mapStore";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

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
  const res = await fetch(`${API}/store/public/${slug}`, { cache: "no-store" });
  if (!res.ok) notFound();

  const store = toStoreDefinition(await res.json());
  return <StoreRenderer store={store} />;
}
