"use server";

import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import type { StoreDefinition, StoreStatus } from "@dukkanify/core";
import { API_BASE_URL } from "@/lib/env";
import type { SavedStore } from "@/lib/api";

/**
 * Server Actions for the writes that change what the public storefront serves.
 *
 * Reads stay on the client — generation streams SSE, which an action cannot do.
 * The writes moved here for a specific reason: `/store/[slug]` caches on the tag
 * `store:<slug>`, and only server-side code can call `revalidateTag`. Before
 * this, publishing a store left the cached page stale for up to five minutes —
 * the tag was declared and nothing ever invalidated it. A merchant would publish
 * and see nothing change.
 *
 * Running server-side also keeps the session cookie out of the action's return
 * value and lets the API stay same-site with the browser.
 */

/**
 * Actions return a result instead of throwing.
 *
 * A thrown error in a Server Action reaches the client as an opaque "An error
 * occurred in the Server Components render" in production — deliberately, so
 * server internals don't leak. That is useless to a merchant who needs to know
 * their session expired, so failures are modelled as data.
 */
export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: string; code: string };

interface ApiErrorEnvelope {
  error?: { code?: string; message?: string };
}

/**
 * Calls the API with the caller's session cookie attached.
 *
 * A Server Action runs on the Next server, which is not the browser — nothing
 * is forwarded automatically, so the cookie has to be read and re-sent by hand.
 * Only the session cookie is forwarded, not the whole header.
 */
async function callApi<T>(path: string, init: RequestInit): Promise<ActionResult<T>> {
  const session = (await cookies()).get("dukkanify_session");
  if (!session) {
    return { ok: false, code: "unauthenticated", error: "Please sign in again." };
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Cookie: `${session.name}=${session.value}`,
        ...(init.headers ?? {}),
      },
      // These are writes; caching one would be a correctness bug.
      cache: "no-store",
    });
  } catch {
    return {
      ok: false,
      code: "network_error",
      error: "We couldn't reach the server. Check your connection and try again.",
    };
  }

  if (!res.ok) {
    const envelope: ApiErrorEnvelope = await res.json().catch(() => ({}));
    return {
      ok: false,
      code: envelope.error?.code ?? "request_failed",
      error: envelope.error?.message ?? "Something went wrong.",
    };
  }

  return { ok: true, data: (await res.json()) as T };
}

/**
 * Persists a store. Revalidates only when the store is already published —
 * a draft has no cached public page to invalidate.
 */
export async function saveStoreAction(input: {
  storeId?: string;
  label: string;
  store: StoreDefinition;
}): Promise<ActionResult<SavedStore>> {
  const result = await callApi<SavedStore>("/store", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (result.ok && result.data.status === "published") {
    revalidateTag(`store:${result.data.slug}`);
  }
  return result;
}

/**
 * Publishes or unpublishes, then invalidates the storefront cache.
 *
 * Both directions revalidate: unpublishing has to evict the cached page too, or
 * a store the merchant just took down keeps serving to anyone who asks for it.
 *
 * The slug is revalidated as the API reports it, not as the caller assumed —
 * the API de-duplicates slugs on save, so the two can differ.
 */
export async function setStoreStatusAction(
  storeId: string,
  status: StoreStatus,
): Promise<ActionResult<SavedStore>> {
  const result = await callApi<SavedStore>(`/store/${storeId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

  if (result.ok) revalidateTag(`store:${result.data.slug}`);
  return result;
}

/** Restores a version by appending a new one, then invalidates the storefront. */
export async function restoreVersionAction(
  storeId: string,
  version: number,
): Promise<ActionResult<SavedStore>> {
  const result = await callApi<SavedStore>(
    `/store/${storeId}/versions/${version}/restore`,
    { method: "POST" },
  );

  if (result.ok && result.data.status === "published") {
    revalidateTag(`store:${result.data.slug}`);
  }
  return result;
}
