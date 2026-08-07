import type { GenerationEvent, StoreDefinition, StoreStatus } from "@dukkanify/core";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** Shared fetch that sends the session cookie to the API. */
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export const authUrl = `${API}/auth/google`;

export function getMe(): Promise<AuthUser> {
  return api<AuthUser>("/auth/me");
}

export interface StoreSummary {
  id: string;
  name: string;
  slug: string;
  status: StoreStatus;
  updatedAt: string;
}

/** What the API returns for a single store: relational rows plus metadata. */
export interface SavedStore extends StoreSummary {
  description: string;
  locale: StoreDefinition["locale"];
  direction: StoreDefinition["direction"];
  currency: StoreDefinition["currency"];
  theme: StoreDefinition["theme"];
  products: Array<{
    name: string;
    description: string;
    priceMinor: number;
    category: string;
    imageSeed: string;
  }>;
  pages: Array<{
    type: StoreDefinition["pages"][number]["type"];
    title: string;
    slug: string;
    sections: Array<{ content: StoreDefinition["pages"][number]["sections"][number] }>;
  }>;
}

export function listStores(): Promise<StoreSummary[]> {
  return api<StoreSummary[]>("/store");
}

export function getStore(id: string): Promise<SavedStore> {
  return api<SavedStore>(`/store/${id}`);
}

export function saveStore(body: {
  storeId?: string;
  label: string;
  store: StoreDefinition;
}): Promise<SavedStore> {
  return api<SavedStore>("/store", { method: "POST", body: JSON.stringify(body) });
}

/** Publish or unpublish. Deliberately separate from saving content. */
export function setStoreStatus(id: string, status: StoreStatus): Promise<SavedStore> {
  return api<SavedStore>(`/store/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

/**
 * Stream generation events (SSE). We render section-by-section progress in the
 * builder while the model works, then hand the final validated store to the
 * renderer. onEvent is called for each milestone.
 */
export async function generateStoreStream(
  input: { prompt: string; locale: "en-AE" | "ar-AE"; currency: "AED" },
  onEvent: (e: GenerationEvent) => void,
): Promise<void> {
  const res = await fetch(`${API}/generate/stream`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.body) throw new Error("No stream body");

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
