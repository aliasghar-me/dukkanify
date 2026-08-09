import { toStoreDefinition } from "./mapStore";
// Server component only, so it uses the *server* base URL — inside a
// container that is the service name, not the public hostname.
import { SERVER_API_BASE_URL as API } from "./env";

/**
 * Fetches a published store, or null for anything else.
 *
 * A 404 is a normal outcome here (unpublished, renamed, or never existed), so
 * it must not throw — it returns null and the caller calls `notFound()`.
 * Anything *other* than a 404 does throw, because a 500 or a connection failure
 * is a real problem and should surface in the error boundary rather than be
 * laundered into "this store doesn't exist".
 *
 * Shared by the storefront root and its inner pages so both cache under the
 * same tag and can never drift in how they treat a missing store.
 */
export async function fetchPublishedStore(slug: string) {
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
