import type {
  GenerationEvent,
  GenerationInput,
  LocalizedText,
  StoreDefinition,
  StoreStatus,
} from "@dukkanify/core";
import { API_BASE_URL as API } from "./env";

/**
 * A failed API call, carrying the server's machine-readable code alongside a
 * message that is already safe to show a user — the API guarantees its error
 * envelope never contains a stack trace or an internal identifier.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Correlation id; worth surfacing so a user can quote it in a bug report. */
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Whether trying the same request again could plausibly succeed. */
  get isRetryable(): boolean {
    return this.status === 429 || this.status >= 500 || this.code === "network_error";
  }

  get isUnauthenticated(): boolean {
    return this.status === 401;
  }

  /**
   * A write refused because the resource moved on underneath us. Distinct from
   * a retryable failure: repeating the same request unchanged will fail again,
   * so the UI has to offer the user a choice rather than a retry button.
   */
  get isConflict(): boolean {
    return this.status === 409;
  }
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    requestId?: string;
    /**
     * Per-field causes, present on validation failures.
     *
     * Deliberately typed loosely: this is an untrusted response body, and the
     * shape is whatever the thrower produced. `firstDetailMessage` narrows it.
     */
    details?: unknown;
  };
}

/**
 * The first per-field sentence in a validation envelope, if there is one.
 *
 * The API answers a rejected prompt with `message: "Validation failed"` and the
 * sentence that would actually fix it — "Keep your description under 1000
 * characters" — inside `details`. Showing only the top level told a merchant
 * that something was wrong and nothing about what, which made a click on
 * Generate look like it had done nothing at all.
 *
 * Only the first is taken. A list of field errors is a form's job to render
 * against its inputs; this is the one line shown when there is nowhere better
 * to put it, and three stacked sentences in a toast is not better than one.
 *
 * These strings are safe to display: they come from the schema's own messages,
 * which are written for a merchant to read.
 */
function firstDetailMessage(envelope: ErrorEnvelope): string | undefined {
  const details = envelope.error?.details;
  if (!Array.isArray(details)) return undefined;

  for (const entry of details) {
    if (typeof entry !== "object" || entry === null) continue;
    const message = (entry as { message?: unknown }).message;
    if (typeof message === "string" && message.trim() !== "") return message;
  }
  return undefined;
}

/** Human sentences for the failures a generic message would handle badly. */
const FRIENDLY: Record<string, string> = {
  rate_limited:
    "You're generating stores faster than we allow. Wait a minute and try again.",
  // The vendor's limit, not the merchant's — saying "you're too fast" here
  // sends them away to wait for a limit that was never theirs.
  upstream_rate_limited:
    "The AI service is busy right now. Please try again in a moment.",
  upstream_timeout: "That took too long. Try again — a shorter prompt usually helps.",
  upstream_unavailable:
    "The AI service is temporarily unavailable. Please try again in a moment.",
  network_error: "We couldn't reach the server. Check your connection and try again.",
  unauthenticated: "Your session has expired. Please sign in again.",
};

/**
 * Shared fetch that sends the session cookie to the API and turns every failure
 * into an `ApiError`. Two things this deliberately does not do: throw a raw
 * response body at the UI (it may be HTML from a proxy, and it is not written
 * for a user to read), and let a network failure surface as an unhandled
 * `TypeError: Failed to fetch`.
 */
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    // Offline, DNS failure, CORS rejection, or the API is not running.
    throw new ApiError(0, "network_error", FRIENDLY.network_error!);
  }

  if (!res.ok) {
    const envelope = await res
      .json()
      .then((body) => body as ErrorEnvelope)
      .catch(() => ({}) as ErrorEnvelope);

    const code = envelope.error?.code ?? codeForStatus(res.status);
    throw new ApiError(
      res.status,
      code,
      // Order matters. A known code gets our wording, because the server's is
      // written for a log. Otherwise the per-field sentence wins over the
      // summary, because "Keep your description under 1000 characters" is
      // actionable and "Validation failed" is not.
      FRIENDLY[code] ??
        firstDetailMessage(envelope) ??
        envelope.error?.message ??
        "Something went wrong.",
      envelope.error?.requestId ?? res.headers.get("x-request-id") ?? undefined,
    );
  }

  // 204s and empty bodies are legitimate; don't blow up parsing them.
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

function codeForStatus(status: number): string {
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  return status >= 500 ? "internal_error" : "request_failed";
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

// Re-exported so callers have a single import for "how do I talk to the API".
export { authUrl, logoutUrl } from "./env";

export function getMe(): Promise<AuthUser> {
  return api<AuthUser>("/auth/me");
}

/** Which sign-in methods this deployment can actually complete. */
export interface AuthProviders {
  google: boolean;
  devLogin: boolean;
}

export function getAuthProviders(): Promise<AuthProviders> {
  return api<AuthProviders>("/auth/providers");
}

/**
 * Local-development sign-in as the seeded demo user. Only offered when
 * `getAuthProviders()` reports it available; the route 404s otherwise.
 */
export function devLogin(): Promise<AuthUser> {
  return api<AuthUser>("/auth/dev-login", { method: "POST" });
}

export interface StoreSummary {
  id: string;
  /**
   * Localized. The dashboard resolves it against the *interface* language,
   * unlike a storefront, which resolves against the store's own.
   */
  name: LocalizedText;
  slug: string;
  status: StoreStatus;
  updatedAt: string;
}

/** What the API returns for a single store: relational rows plus metadata. */
export interface SavedStore extends StoreSummary {
  description: LocalizedText;
  locale: StoreDefinition["locale"];
  direction: StoreDefinition["direction"];
  currency: StoreDefinition["currency"];
  theme: StoreDefinition["theme"];
  products: Array<{
    name: LocalizedText;
    description: LocalizedText;
    priceMinor: number;
    category: LocalizedText;
    imageSeed: string;
    imageUrl?: string | null;
  }>;
  pages: Array<{
    type: StoreDefinition["pages"][number]["type"];
    title: LocalizedText;
    slug: string;
    sections: Array<{
      /**
       * Persistence identity, which the StoreDefinition deliberately does not
       * carry. Needed only to address a single section for regeneration — and
       * not stable across saves, since `save` replaces child rows wholesale.
       */
      id: string;
      content: StoreDefinition["pages"][number]["sections"][number];
    }>;
  }>;
}

/** One page of stores. `nextCursor` is null on the last page. */
export interface StorePage {
  items: StoreSummary[];
  nextCursor: string | null;
}

/**
 * Fetch a page of the caller's stores. The cursor is opaque — pass back exactly
 * what the previous page returned; never construct one.
 */
export function listStores(cursor?: string): Promise<StorePage> {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return api<StorePage>(`/store${query}`);
}

export function getStore(id: string): Promise<SavedStore> {
  return api<SavedStore>(`/store/${id}`);
}

/**
 * Persist a store.
 *
 * `expectedUpdatedAt` is the `updatedAt` this client last saw. Sending it makes
 * the write conditional: the API answers 409 rather than overwriting an edit
 * made in another tab since. Omitting it means "overwrite whatever is there",
 * which is the deliberate escape hatch after the user is shown the conflict.
 */
export function saveStore(body: {
  storeId?: string;
  label: string;
  store: StoreDefinition;
  expectedUpdatedAt?: string;
}): Promise<SavedStore> {
  return api<SavedStore>("/store", { method: "POST", body: JSON.stringify(body) });
}

/**
 * Ask the AI to rewrite one section, in place.
 *
 * Operates on the persisted section, not the in-memory definition — the caller
 * must have no unsaved edits, or they will be silently left behind.
 */
export function regenerateSection(
  storeId: string,
  sectionId: string,
  instruction?: string,
): Promise<SavedStore> {
  return api<SavedStore>(`/store/${storeId}/sections/${sectionId}/regenerate`, {
    method: "POST",
    body: JSON.stringify(instruction ? { instruction } : {}),
  });
}

export interface StoreEvent {
  kind: "store_updated" | "store_status_changed";
  storeId: string;
  /**
   * The store's `updatedAt` after the write. A client compares it with the
   * concurrency token it holds to tell someone else's change from the echo of
   * its own save.
   */
  updatedAt: string;
}

/**
 * Subscribe to another client's changes to this store.
 *
 * `EventSource` rather than a `fetch` stream because it reconnects on its own
 * and sends the session cookie with `withCredentials`. Returns a teardown; the
 * caller must invoke it, or the browser will keep the connection — and keep
 * reopening it — after the component is gone.
 *
 * The event carries no store data by design, so `onEvent` should re-fetch.
 */
export function subscribeToStore(
  storeId: string,
  onEvent: (event: StoreEvent) => void,
): () => void {
  const source = new EventSource(`${API}/store/${storeId}/events`, {
    withCredentials: true,
  });

  source.onmessage = (message: MessageEvent<string>) => {
    try {
      onEvent(JSON.parse(message.data) as StoreEvent);
    } catch {
      // A malformed frame is not worth tearing the stream down for; the next
      // real event will still arrive.
    }
  };

  return () => source.close();
}

/** Publish or unpublish. Deliberately separate from saving content. */
export function setStoreStatus(id: string, status: StoreStatus): Promise<SavedStore> {
  return api<SavedStore>(`/store/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

/** Restores a version by appending a new one; returns the updated store. */
export function restoreStoreVersion(id: string, version: number): Promise<SavedStore> {
  return api<SavedStore>(`/store/${id}/versions/${version}/restore`, {
    method: "POST",
  });
}

export interface StoreVersionSummary {
  version: number;
  label: string;
  createdAt: string;
}

/** Version history, newest first. Metadata only — snapshots stay server-side. */
export function listStoreVersions(id: string): Promise<StoreVersionSummary[]> {
  return api<StoreVersionSummary[]>(`/store/${id}/versions`);
}

/**
 * Stream generation events (SSE). We render section-by-section progress in the
 * builder while the model works, then hand the final validated store to the
 * renderer. onEvent is called for each milestone.
 */
export async function generateStoreStream(
  // Typed from the contract rather than re-declared. The literals here were a
  // second copy of the supported markets, and it silently went stale the moment
  // the contract added one.
  input: GenerationInput,
  onEvent: (e: GenerationEvent) => void,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API}/generate/stream`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new ApiError(0, "network_error", FRIENDLY.network_error!);
  }

  // A failure here is JSON, not SSE. Without this check the error envelope is
  // fed through the SSE parser, produces an event with no `stage`, and the
  // builder clears its spinner having shown neither a store nor an error — the
  // rate limiter and an expired session both become silent no-ops.
  if (!res.ok) {
    const envelope = await res
      .json()
      .then((body) => body as ErrorEnvelope)
      .catch(() => ({}) as ErrorEnvelope);

    const code = envelope.error?.code ?? codeForStatus(res.status);
    throw new ApiError(
      res.status,
      code,
      // Order matters. A known code gets our wording, because the server's is
      // written for a log. Otherwise the per-field sentence wins over the
      // summary, because "Keep your description under 1000 characters" is
      // actionable and "Validation failed" is not.
      FRIENDLY[code] ??
        firstDetailMessage(envelope) ??
        envelope.error?.message ??
        "Something went wrong.",
      envelope.error?.requestId ?? res.headers.get("x-request-id") ?? undefined,
    );
  }

  if (!res.body) throw new ApiError(res.status, "internal_error", "No stream body.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      const line = chunk.replace(/^data:\s*/, "").trim();
      if (line) onEvent(JSON.parse(line) as GenerationEvent);
    }
  }
}
